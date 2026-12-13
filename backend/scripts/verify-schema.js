/**
 * Verificador de paridad entre el esquema real de la base de datos y el
 * esquema canónico del proyecto (docs/school_db.sql).
 *
 * Detecta:
 *   - Tablas o vistas que existen en la BD pero no en el dump canónico.
 *   - Tablas o vistas del dump canónico que no existen en la BD.
 *   - Tablas que los servicios del backend consultan y no existen en la BD.
 *
 * Uso:
 *   node backend/scripts/verify-schema.js
 *   DATABASE_URL=... node backend/scripts/verify-schema.js
 *
 * Sale con código 1 si hay discrepancias (apto como gate de CI).
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') })
const fs = require('fs')
const path = require('path')
const { Client } = require('pg')

const DUMP_PATH = path.resolve(__dirname, '../../docs/school_db.sql')

/** Tablas que los servicios del backend consultan directamente. */
const REQUIRED_BY_SERVICES = [
  'users',
  'user_sessions',
  'students',
  'student_parents',
  'parents',
  'teachers',
  'staff',
  'subjects',
  'classes',
  'class_subjects',
  'grades',
  'terms',
  'academic_years',
  'attendance',
  'grades',
  'exam_results',
  'exams',
  'exam_questions',
  'assignments',
  'academic_plannings',
  'schedules',
  'report_cards',
  'certificates',
  'id_cards',
  'payments',
  'messages',
  'message_receipts',
  'conversations',
  'conversation_participants',
  'notifications',
  'announcements',
  'announcement_targets',
  'announcement_reads',
  'events',
  'institutions',
  'settings',
  'audit_logs'
]

const parseDumpObjects = () => {
  const dump = fs.readFileSync(DUMP_PATH, 'utf8')
  const tables = new Set()
  const views = new Set()

  for (const match of dump.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(?:school\.)?([a-z_0-9]+)/gi)) {
    tables.add(match[1])
  }
  for (const match of dump.matchAll(/CREATE (?:OR REPLACE )?(?:MATERIALIZED )?VIEW (?:IF NOT EXISTS )?(?:school\.)?([a-z_0-9]+)/gi)) {
    views.add(match[1])
  }
  return { tables, views }
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('✗ DATABASE_URL no está configurado.')
    process.exit(2)
  }

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL.includes('sslmode=require')
      ? { rejectUnauthorized: false }
      : undefined
  })

  await client.connect()

  const { rows } = await client.query(
    `SELECT table_name, table_type
       FROM information_schema.tables
      WHERE table_schema = 'school'
      ORDER BY table_name`
  )

  const liveTables = new Set(rows.filter((r) => r.table_type === 'BASE TABLE').map((r) => r.table_name))
  const liveViews = new Set(rows.filter((r) => r.table_type === 'VIEW').map((r) => r.table_name))

  const { tables: dumpTables, views: dumpViews } = parseDumpObjects()

  const soloEnBd = [...liveTables].filter((t) => !dumpTables.has(t))
  const soloEnDump = [...dumpTables].filter((t) => !liveTables.has(t))
  const vistasSoloEnBd = [...liveViews].filter((v) => !dumpViews.has(v))
  const requeridasAusentes = REQUIRED_BY_SERVICES.filter((t) => !liveTables.has(t))

  console.log('── Paridad de esquema ──')
  console.log(`Base de datos: ${liveTables.size} tablas, ${liveViews.size} vistas`)
  console.log(`Dump canónico: ${dumpTables.size} tablas, ${dumpViews.size} vistas`)

  let ok = true

  if (soloEnBd.length) {
    ok = false
    console.log(`\n✗ Objetos en la BD que no están en docs/school_db.sql:`)
    soloEnBd.forEach((t) => console.log(`    · ${t}`))
  }
  if (soloEnDump.length) {
    ok = false
    console.log(`\n✗ Objetos en docs/school_db.sql que no están en la BD:`)
    soloEnDump.forEach((t) => console.log(`    · ${t}`))
  }
  if (vistasSoloEnBd.length) {
    ok = false
    console.log(`\n✗ Vistas en la BD que no están en el dump canónico:`)
    vistasSoloEnBd.forEach((v) => console.log(`    · ${v}`))
  }
  if (requeridasAusentes.length) {
    ok = false
    console.log(`\n✗ Tablas requeridas por los servicios que faltan en la BD:`)
    requeridasAusentes.forEach((t) => console.log(`    · ${t}`))
  }

  if (ok) {
    console.log('\n✓ Esquema en paridad: la BD y el dump canónico coinciden.')
  } else {
    console.log('\n→ Regenera el dump canónico con: ./scripts/dump-schema.sh')
  }

  await client.end()
  process.exit(ok ? 0 : 1)
}

main().catch((err) => {
  console.error('✗ Error verificando el esquema:', err.message)
  process.exit(2)
})
