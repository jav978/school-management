#!/usr/bin/env node
/**
 * Restore a .json.gz backup archive directly into the configured PostgreSQL database.
 * Usage: node scripts/restore-local-backup.js [filename.json.gz]
 */
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')
const db = require('../src/database')

const BACKUPS_DIR = path.resolve(__dirname, '../storage/backups')

async function main() {
  let filename = process.argv[2]
  if (!filename) {
    const files = fs.readdirSync(BACKUPS_DIR).filter(f => f.endsWith('.json.gz')).sort()
    if (files.length === 0) {
      throw new Error(`No se encontraron archivos .json.gz en ${BACKUPS_DIR}`)
    }
    filename = files[files.length - 1]
  }

  const archivePath = path.join(BACKUPS_DIR, path.basename(filename))
  console.log(`Restaurando respaldo local: ${archivePath}`)

  const rawJson = zlib.gunzipSync(fs.readFileSync(archivePath)).toString('utf8')
  const payload = JSON.parse(rawJson)
  if (!payload.data || typeof payload.data !== 'object') {
    throw new Error('Formato de respaldo inválido (falta payload.data)')
  }

  // Fetch actual writable columns in school schema (excluding generated columns)
  const colRows = await db('information_schema.columns')
    .where({ table_schema: 'school' })
    .select('table_name', 'column_name', 'data_type', 'udt_name', 'is_generated', 'column_default')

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

  let totalRecords = 0
  let totalTables = 0

  await db.transaction(async trx => {
    await trx.raw("SET session_replication_role = 'replica';")
    try {
      const tableNames = Object.keys(payload.data).filter(t => tableCols[t])

      for (const t of tableNames) {
        await trx.raw(`TRUNCATE TABLE school."${t}" CASCADE;`)
      }

      for (const t of tableNames) {
        const rows = payload.data[t]
        if (!Array.isArray(rows) || rows.length === 0) continue

        const validCols = tableCols[t]
        const jCols = jsonCols[t] || new Set()
        const sanitizedRows = rows.map(row => {
          const clean = {}
          for (const [k, v] of Object.entries(row)) {
            if (!validCols.has(k)) continue
            if (jCols.has(k) && v !== null && typeof v === 'object') {
              clean[k] = JSON.stringify(v)
            } else {
              clean[k] = v
            }
          }
          return clean
        })

        const CHUNK = 200
        for (let i = 0; i < sanitizedRows.length; i += CHUNK) {
          await trx(`school.${t}`).insert(sanitizedRows.slice(i, i + CHUNK))
        }

        totalTables++
        totalRecords += sanitizedRows.length

        if (serialTables.has(t)) {
          await trx.raw(`
            SELECT setval(pg_get_serial_sequence('school.${t}', 'id'), COALESCE(MAX(id), 1))
            FROM school."${t}";
          `)
        }
      }

      await trx.raw("SET session_replication_role = 'origin';")
    } catch (err) {
      try { await trx.raw("SET session_replication_role = 'origin';") } catch (_) {}
      throw err
    }
  })

  console.log(`✅ Restauración completada: ${totalRecords} registros en ${totalTables} tablas.`)
  await db.destroy()
}

main().catch(async err => {
  console.error('❌ Error restaurando respaldo:', err)
  try { await db.destroy() } catch (_) {}
  process.exit(1)
})
