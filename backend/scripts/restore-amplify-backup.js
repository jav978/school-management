#!/usr/bin/env node
/**
 * Restore a .json.gz school backup into AWS Amplify Gen 3 Managed PostgreSQL
 * using parent-first FK topological ordering (no superuser privileges required).
 *
 * Usage:
 *   node scripts/restore-amplify-backup.js [--env preview] [--app school-management-api] [--file backup.json.gz]
 */
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')
const { execFileSync } = require('child_process')
const { Client } = require('pg')

const BACKUPS_DIR = path.resolve(__dirname, '../storage/backups')

function parseArgs(argv) {
  const opts = { env: 'preview', app: 'school-management-api', file: null }
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--env' && argv[i + 1]) opts.env = argv[++i]
    else if (argv[i] === '--app' && argv[i + 1]) opts.app = argv[++i]
    else if (argv[i] === '--file' && argv[i + 1]) opts.file = argv[++i]
  }
  return opts
}

function getAmplifyDbToken(app, env) {
  const awsPath = process.env.AWS_CLI || 'aws'
  const raw = execFileSync(
    awsPath,
    ['amplifygen3', 'db', 'token', '--app', app, '--env', env, '--output', 'json'],
    { encoding: 'utf8', env: { ...process.env, PATH: `${process.env.HOME}/.local/bin:${process.env.PATH}` } }
  )
  const parsed = JSON.parse(raw)
  const data = parsed.data || parsed
  if (!data.host || !data.token) {
    throw new Error(`Token response missing host/token: ${raw.slice(0, 300)}`)
  }
  return {
    host: data.host,
    port: Number(data.port || 5432),
    user: data.user || 'amplify_admin',
    password: data.token,
    database: data.database || 'postgres',
    ssl: true
  }
}

function topoSortTables(tables, edges) {
  // edges: array of { child, parent } meaning parent must be inserted before child
  const tableSet = new Set(tables)
  const inDegree = new Map()
  const childrenMap = new Map()
  for (const t of tables) {
    inDegree.set(t, 0)
    childrenMap.set(t, new Set())
  }
  for (const { child, parent } of edges) {
    if (child === parent) continue
    if (!tableSet.has(child) || !tableSet.has(parent)) continue
    if (!childrenMap.get(parent).has(child)) {
      childrenMap.get(parent).add(child)
      inDegree.set(child, inDegree.get(child) + 1)
    }
  }
  const queue = []
  for (const [t, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(t)
  }
  queue.sort()
  const ordered = []
  while (queue.length > 0) {
    const curr = queue.shift()
    ordered.push(curr)
    for (const child of childrenMap.get(curr)) {
      const nextDeg = inDegree.get(child) - 1
      inDegree.set(child, nextDeg)
      if (nextDeg === 0) queue.push(child)
    }
  }
  // Append any remaining (cyclic) tables deterministically
  for (const t of tables) {
    if (!ordered.includes(t)) ordered.push(t)
  }
  return ordered
}

async function main() {
  const opts = parseArgs(process.argv)

  let filename = opts.file
  if (!filename) {
    const files = fs.readdirSync(BACKUPS_DIR).filter(f => f.endsWith('.json.gz')).sort()
    if (files.length === 0) {
      throw new Error(`No .json.gz backup files found in ${BACKUPS_DIR}`)
    }
    filename = files[files.length - 1]
  }
  const archivePath = path.isAbsolute(filename) ? filename : path.join(BACKUPS_DIR, path.basename(filename))
  console.log(`📦 Backup: ${archivePath}`)
  console.log(`☁️  Target: Amplify Gen 3 app=${opts.app} env=${opts.env}`)

  const payload = JSON.parse(zlib.gunzipSync(fs.readFileSync(archivePath)).toString('utf8'))
  if (!payload.data || typeof payload.data !== 'object') {
    throw new Error('Invalid backup format (missing payload.data)')
  }

  const connConfig = getAmplifyDbToken(opts.app, opts.env)
  const client = new Client(connConfig)
  await client.connect()

  try {
    await client.query("SET search_path TO school, public, extensions;")

    // 1. Inspect columns (skip generated columns, detect json/jsonb & serial PKs)
    const { rows: colRows } = await client.query(`
      SELECT table_name, column_name, data_type, is_generated, column_default
      FROM information_schema.columns
      WHERE table_schema = 'school'
      ORDER BY table_name, ordinal_position
    `)

    const tableCols = {}
    const jsonCols = {}
    const serialTables = new Set()
    for (const r of colRows) {
      if (r.is_generated === 'ALWAYS') continue
      if (!tableCols[r.table_name]) tableCols[r.table_name] = new Set()
      tableCols[r.table_name].add(r.column_name)
      if (r.data_type === 'jsonb' || r.data_type === 'json') {
        if (!jsonCols[r.table_name]) jsonCols[r.table_name] = new Set()
        jsonCols[r.table_name].add(r.column_name)
      }
      if (r.column_name === 'id' && r.column_default && r.column_default.includes('nextval')) {
        serialTables.add(r.table_name)
      }
    }

    // 2. Fetch FK edges in school schema for topological sort
    const { rows: fkRows } = await client.query(`
      SELECT
        c.relname AS child,
        p.relname AS parent
      FROM pg_constraint con
      JOIN pg_class c ON c.oid = con.conrelid
      JOIN pg_class p ON p.oid = con.confrelid
      WHERE con.contype = 'f'
        AND con.connamespace = 'school'::regnamespace
    `)

    const candidateTables = Object.keys(payload.data).filter(t => tableCols[t])
    const orderedTables = topoSortTables(candidateTables, fkRows)

    let totalRecords = 0
    let totalTables = 0

    await client.query('BEGIN')
    try {
      // Truncate all school tables present in backup in one statement with CASCADE
      if (orderedTables.length > 0) {
        const quoted = orderedTables.map(t => `school."${t}"`).join(', ')
        await client.query(`TRUNCATE TABLE ${quoted} RESTART IDENTITY CASCADE`)
      }

      for (const table of orderedTables) {
        const rows = payload.data[table]
        if (!Array.isArray(rows) || rows.length === 0) continue

        const validCols = tableCols[table]
        const jCols = jsonCols[table] || new Set()

        // Sort self-referencing rows (if any parent_id / reply_to_id column exists) so nulls go first
        const sortedRows = [...rows].sort((a, b) => {
          const aParent = a.parent_id ?? a.reply_to_id ?? a.parent_event_id ?? null
          const bParent = b.parent_id ?? b.reply_to_id ?? b.parent_event_id ?? null
          if (aParent === null && bParent !== null) return -1
          if (aParent !== null && bParent === null) return 1
          return 0
        })

        // Union of valid columns present across rows in this table
        const colsSet = new Set()
        for (const row of sortedRows) {
          for (const k of Object.keys(row)) {
            if (validCols.has(k)) colsSet.add(k)
          }
        }
        const cols = Array.from(colsSet)
        if (cols.length === 0) continue

        const colList = cols.map(c => `"${c}"`).join(', ')
        const CHUNK = 100
        for (let i = 0; i < sortedRows.length; i += CHUNK) {
          const batch = sortedRows.slice(i, i + CHUNK)
          const values = []
          const placeholders = []
          let paramIdx = 1

          for (const row of batch) {
            const rowPh = []
            for (const c of cols) {
              let v = row[c]
              if (v === undefined) v = null
              if (jCols.has(c) && v !== null && typeof v === 'object') {
                v = JSON.stringify(v)
              }
              values.push(v)
              rowPh.push(`$${paramIdx++}`)
            }
            placeholders.push(`(${rowPh.join(', ')})`)
          }

          const sql = `INSERT INTO school."${table}" (${colList}) VALUES ${placeholders.join(', ')}`
          await client.query(sql, values)
        }

        if (serialTables.has(table)) {
          await client.query(`
            SELECT setval(pg_get_serial_sequence('school.${table}', 'id'), COALESCE(MAX(id), 1))
            FROM school."${table}"
          `)
        }

        totalTables++
        totalRecords += sortedRows.length
        console.log(`  ✓ school.${table}: ${sortedRows.length} rows`)
      }

      await client.query('COMMIT')
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    }

    console.log(`\n✅ Amplify Cloud Restore complete: ${totalRecords} records in ${totalTables} tables.`)
  } finally {
    await client.end()
  }
}

main().catch(err => {
  console.error('❌ Cloud restore failed:', err.message || err)
  process.exit(1)
})
