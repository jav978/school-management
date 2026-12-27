const fs = require('fs')
const path = require('path')
const zlib = require('zlib')
const bcrypt = require('bcryptjs')
const XLSX = require('xlsx')

const os = require('os')
const BACKUPS_DIR = (process.env.VERCEL || process.env.AMPLIFY_APP_NAME)
  ? path.join(os.tmpdir(), 'backups')
  : path.resolve(__dirname, '../../storage/backups')
const CONFIG_FILE = path.join(BACKUPS_DIR, 'config.json')

function ensureBackupDir() {
  try {
    if (!fs.existsSync(BACKUPS_DIR)) {
      fs.mkdirSync(BACKUPS_DIR, { recursive: true })
    }
  } catch (e) {
    // Ignorado en sistemas de archivos de solo lectura
  }
}

function getConfig() {
  ensureBackupDir()
  if (fs.existsSync(CONFIG_FILE)) {
    try {
      const content = fs.readFileSync(CONFIG_FILE, 'utf8')
      return JSON.parse(content)
    } catch (err) {
      console.error('[Backups] Error reading config.json, returning default:', err.message)
    }
  }
  return {
    enabled: true,
    hour: '18:00',
    retention_days: 30,
    last_run: null,
    last_status: 'never_run'
  }
}

function updateConfig(newConfig) {
  ensureBackupDir()
  const current = getConfig()
  const updated = {
    ...current,
    ...newConfig,
    updated_at: new Date().toISOString()
  }
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(updated, null, 2), 'utf8')
  return updated
}

// Ordered table list to optimize parent-first restore order
const PREFERRED_TABLE_ORDER = [
  'institutions', 'countries', 'states', 'cities',
  'users', 'fee_types', 'grade_scales', 'subject_categories', 'rooms',
  'academic_years', 'grades', 'classrooms',
  'terms', 'subjects',
  'teachers', 'staff', 'parents',
  'classes',
  'students',
  'class_subjects', 'teacher_qualifications', 'student_parents', 'student_class_history', 'student_fees',
  'exams', 'lesson_plans', 'lessons', 'timetable_slots', 'schedules',
  'exam_questions', 'exam_results', 'assignments', 'assignment_submissions', 'attendance', 'attendance_summary',
  'term_report_cards', 'report_cards', 'report_card_subjects',
  'certificates', 'id_cards', 'payments', 'academic_plannings', 'supply_lists', 'supply_items', 'supply_suggestions',
  'events', 'event_targets', 'event_attendees', 'announcements', 'announcement_targets', 'announcement_reads',
  'conversations', 'conversation_participants', 'messages', 'message_receipts', 'notifications', 'system_feedback', 'settings'
]

async function listBackups() {
  ensureBackupDir()
  const files = await fs.promises.readdir(BACKUPS_DIR)
  const metaFiles = files.filter(f => f.endsWith('.meta.json'))
  
  const backups = []
  let totalBytes = 0
  let snapshotsCount = 0

  for (const mf of metaFiles) {
    try {
      const content = await fs.promises.readFile(path.join(BACKUPS_DIR, mf), 'utf8')
      const meta = JSON.parse(content)
      
      // Verify archive file exists
      const archivePath = path.join(BACKUPS_DIR, meta.filename)
      if (fs.existsSync(archivePath)) {
        const stats = await fs.promises.stat(archivePath)
        meta.size_bytes = stats.size
        totalBytes += stats.size
        if (meta.type && meta.type.includes('snapshot')) {
          snapshotsCount++
        }
        backups.push(meta)
      }
    } catch (err) {
      console.warn('[Backups] Could not read metadata file:', mf, err.message)
    }
  }

  // Sort descending by timestamp
  backups.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

  const lastBackup = backups.length > 0 ? backups[0].timestamp : null

  return {
    backups,
    stats: {
      total_backups: backups.length,
      total_size_bytes: totalBytes,
      total_size_mb: parseFloat((totalBytes / (1024 * 1024)).toFixed(2)),
      snapshots_count: snapshotsCount,
      last_backup_date: lastBackup
    }
  }
}

async function createBackup(db, type = 'manual', user = null, notes = '') {
  ensureBackupDir()

  // 1. Discover all tables in schema 'school'
  const tableRows = await db.raw(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'school' 
      AND table_type = 'BASE TABLE'
      AND table_name NOT IN ('knex_migrations', 'knex_migrations_lock', 'user_sessions')
    ORDER BY table_name;
  `)

  const availableTables = new Set(tableRows.rows.map(r => r.table_name))
  
  // Arrange in topological order followed by any remaining tables
  const tablesToDump = []
  for (const t of PREFERRED_TABLE_ORDER) {
    if (availableTables.has(t)) {
      tablesToDump.push(t)
      availableTables.delete(t)
    }
  }
  for (const remaining of availableTables) {
    tablesToDump.push(remaining)
  }

  const dumpData = {}
  const tableCounts = {}
  let totalRecords = 0

  for (const tableName of tablesToDump) {
    try {
      const rows = await db(`school.${tableName}`).select('*')
      dumpData[tableName] = rows
      tableCounts[tableName] = rows.length
      totalRecords += rows.length
    } catch (err) {
      console.error(`[Backups] Error reading table school.${tableName}:`, err.message)
      dumpData[tableName] = []
      tableCounts[tableName] = 0
    }
  }

  const now = new Date()
  const timestampStr = now.toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const baseFilename = `backup_${timestampStr}_${type}`
  const gzFilename = `${baseFilename}.json.gz`
  const metaFilename = `${baseFilename}.meta.json`

  const payload = {
    version: '1.0',
    generator: 'Colegio Santa Luisa Backup Engine',
    schema: 'school',
    timestamp: now.toISOString(),
    type, // 'automatico', 'manual', 'snapshot_pre_migracion', 'snapshot_pre_restauracion'
    notes: notes || `Respaldo ${type} generado el ${now.toLocaleString('es-VE')}`,
    created_by: user ? {
      id: user.id,
      email: user.email,
      name: user.name || user.full_name || user.first_name || 'Administrador'
    } : { name: 'Sistema Automático' },
    table_counts: tableCounts,
    total_records: totalRecords,
    data: dumpData
  }

  // Compress JSON
  const jsonBuffer = Buffer.from(JSON.stringify(payload), 'utf8')
  const compressedBuffer = zlib.gzipSync(jsonBuffer)

  const archivePath = path.join(BACKUPS_DIR, gzFilename)
  const metaPath = path.join(BACKUPS_DIR, metaFilename)

  await fs.promises.writeFile(archivePath, compressedBuffer)

  const metadata = {
    filename: gzFilename,
    base_name: baseFilename,
    type,
    timestamp: now.toISOString(),
    formatted_date: now.toLocaleString('es-VE'),
    size_bytes: compressedBuffer.length,
    size_mb: parseFloat((compressedBuffer.length / (1024 * 1024)).toFixed(2)),
    total_records: totalRecords,
    table_counts: tableCounts,
    created_by: payload.created_by,
    notes: payload.notes
  }

  await fs.promises.writeFile(metaPath, JSON.stringify(metadata, null, 2), 'utf8')

  // Log in school.audit_logs if user present
  try {
    if (user && user.id) {
      await db('school.audit_logs').insert({
        user_id: user.id,
        action: 'BACKUP_CREATED',
        table_name: 'ALL',
        notes: `Respaldo creado: ${gzFilename} (${type}) con ${totalRecords} registros.`,
        occurred_at: db.fn.now()
      })
    }
  } catch (auditErr) {
    console.warn('[Backups] Could not write audit log:', auditErr.message)
  }

  return metadata
}

async function restoreBackup(db, filename, adminUser, password) {
  ensureBackupDir()

  // 1. Validate inputs & prevent path traversal
  const safeFilename = path.basename(filename)
  const archivePath = path.join(BACKUPS_DIR, safeFilename)

  if (!fs.existsSync(archivePath)) {
    throw new Error(`El archivo de respaldo '${safeFilename}' no existe en el almacenamiento.`)
  }

  // 2. Validate admin password
  if (!adminUser || adminUser.role !== 'admin') {
    throw new Error('Solo un usuario con rol de Administrador puede realizar restauraciones.')
  }
  if (!password) {
    throw new Error('Debe proporcionar su contraseña de administrador para autorizar la restauración.')
  }

  const dbUser = await db('school.users').where({ id: adminUser.id }).first()
  if (!dbUser) {
    throw new Error('Usuario administrador no encontrado en el sistema.')
  }

  const isPasswordValid = await bcrypt.compare(password, dbUser.password_hash)
  if (!isPasswordValid) {
    const error = new Error('Contraseña de administrador incorrecta. Restauración denegada.')
    error.statusCode = 401
    throw error
  }

  // 3. Decompress and parse backup
  const compressed = await fs.promises.readFile(archivePath)
  let rawJson
  try {
    rawJson = zlib.gunzipSync(compressed).toString('utf8')
  } catch (zlibErr) {
    throw new Error('No se pudo descomprimir el archivo de respaldo: archivo corrupto o formato no válido.')
  }

  let backupPayload
  try {
    backupPayload = JSON.parse(rawJson)
  } catch (jsonErr) {
    throw new Error('El archivo de respaldo no contiene una estructura JSON válida.')
  }

  if (!backupPayload.data || typeof backupPayload.data !== 'object') {
    throw new Error('Estructura de respaldo inválida: no se encontró el conjunto de datos por tablas.')
  }

  // 4. Create an automatic safety snapshot before restoring
  console.log(`[Backups] Creando snapshot de seguridad antes de restaurar ${safeFilename}...`)
  const safetySnapshot = await createBackup(
    db, 
    'snapshot_pre_restauracion', 
    adminUser, 
    `Snapshot de emergencia previo a la restauración de ${safeFilename}`
  )

  // 5. Execute restore inside a Knex transaction with foreign key check suppression
  console.log(`[Backups] Ejecutando restauración transaccional de ${safeFilename}...`)
  
  let restoredTablesCount = 0
  let totalRestoredRecords = 0

  // Inspect writable columns (skip PostgreSQL GENERATED ALWAYS columns) & serial PKs
  const colRows = await db('information_schema.columns')
    .where({ table_schema: 'school' })
    .select('table_name', 'column_name', 'data_type', 'is_generated', 'column_default')

  const writableCols = {}
  const jsonCols = {}
  const serialTables = new Set()
  for (const r of colRows) {
    if (r.is_generated === 'ALWAYS') continue
    if (!writableCols[r.table_name]) writableCols[r.table_name] = new Set()
    writableCols[r.table_name].add(r.column_name)
    if (r.data_type === 'jsonb' || r.data_type === 'json') {
      if (!jsonCols[r.table_name]) jsonCols[r.table_name] = new Set()
      jsonCols[r.table_name].add(r.column_name)
    }
    if (r.column_name === 'id' && r.column_default && r.column_default.includes('nextval')) {
      serialTables.add(r.table_name)
    }
  }

  await db.transaction(async trx => {
    // Suppress triggers and FK constraints during restore
    await trx.raw("SET session_replication_role = 'replica';")

    try {
      const dumpData = backupPayload.data
      const tableNames = Object.keys(dumpData).filter(t => writableCols[t])

      // A. Truncate tables present in dump
      for (const t of tableNames) {
        await trx.raw(`TRUNCATE TABLE school."${t}" CASCADE;`)
      }

      // B. Insert rows table by table
      for (const t of tableNames) {
        const rows = dumpData[t]
        if (Array.isArray(rows) && rows.length > 0) {
          const valid = writableCols[t]
          const jCols = jsonCols[t] || new Set()
          const sanitized = rows.map(row => {
            const clean = {}
            for (const [k, v] of Object.entries(row)) {
              if (!valid.has(k)) continue
              clean[k] = (jCols.has(k) && v !== null && typeof v === 'object') ? JSON.stringify(v) : v
            }
            return clean
          })
          const CHUNK_SIZE = 200
          for (let i = 0; i < sanitized.length; i += CHUNK_SIZE) {
            await trx(`school.${t}`).insert(sanitized.slice(i, i + CHUNK_SIZE))
          }
          restoredTablesCount++
          totalRestoredRecords += sanitized.length
        }

        if (serialTables.has(t)) {
          await trx.raw(`
            SELECT setval(pg_get_serial_sequence('school.${t}', 'id'), COALESCE(MAX(id), 1))
            FROM school."${t}";
          `)
        }
      }

      // Re-enable triggers and FK constraints
      await trx.raw("SET session_replication_role = 'origin';")

      // Record in audit log
      await trx('school.audit_logs').insert({
        user_id: adminUser.id,
        action: 'DATABASE_RESTORED',
        table_name: 'ALL',
        notes: `Base de datos restaurada desde '${safeFilename}' (${totalRestoredRecords} registros, ${restoredTablesCount} tablas). Snapshot previo: ${safetySnapshot.filename}`,
        occurred_at: trx.fn.now()
      })
    } catch (innerErr) {
      // Re-enable before throwing so session state remains clean
      try { await trx.raw("SET session_replication_role = 'origin';") } catch (_) {}
      throw innerErr
    }
  })

  return {
    success: true,
    message: `Restauración completada con éxito. Se restauraron ${totalRestoredRecords} registros en ${restoredTablesCount} tablas.`,
    safety_snapshot: safetySnapshot.filename,
    restored_records: totalRestoredRecords,
    restored_tables: restoredTablesCount
  }
}

async function deleteBackup(filename) {
  ensureBackupDir()
  const safeFilename = path.basename(filename)
  const archivePath = path.join(BACKUPS_DIR, safeFilename)
  const metaPath = path.join(BACKUPS_DIR, safeFilename.replace('.json.gz', '.meta.json'))

  if (fs.existsSync(archivePath)) {
    await fs.promises.unlink(archivePath)
  }
  if (fs.existsSync(metaPath)) {
    await fs.promises.unlink(metaPath)
  }
  return { success: true, deleted: safeFilename }
}

async function purgeOldBackups(retentionDays = 30) {
  ensureBackupDir()
  const cutoffTime = Date.now() - (retentionDays * 24 * 60 * 60 * 1000)
  const list = await listBackups()
  
  let deletedCount = 0
  // Always keep at least 1 newest backup regardless of retention
  const candidates = list.backups.slice(1)

  for (const b of candidates) {
    const backupTime = new Date(b.timestamp).getTime()
    if (backupTime < cutoffTime) {
      // Do not auto-purge snapshots marked as pre-migration unless older than double retention
      if (b.type && b.type.includes('snapshot') && backupTime > (Date.now() - (retentionDays * 2 * 24 * 60 * 60 * 1000))) {
        continue
      }
      try {
        await deleteBackup(b.filename)
        deletedCount++
      } catch (e) {
        console.warn('[Backups] Could not purge old backup:', b.filename, e.message)
      }
    }
  }

  return { deleted_count: deletedCount }
}

// Express helper to verify Admin Bearer Token
async function verifyAdminAuth(req, app) {
  const authHeader = req.headers['authorization']
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    const err = new Error('Autenticación requerida')
    err.statusCode = 401
    throw err
  }
  const token = authHeader.split(' ')[1]
  const authPayload = await app.service('authentication').verifyAccessToken(token)
  
  const db = app.get('knexClient')
  const user = await db('school.users').where({ id: authPayload.sub, is_active: true, is_deleted: false }).first()
  if (!user) {
    const err = new Error('Usuario no válido o inactivo')
    err.statusCode = 401
    throw err
  }
  if (user.role !== 'admin') {
    const err = new Error('Acceso restringido: requiere privilegios de Administrador')
    err.statusCode = 403
    throw err
  }
  return user
}

module.exports = function (app) {
  ensureBackupDir()

  // 1. GET /backups or /api/backups - List backups and stats (read-only for admin & control_estudio)
  app.get(['/backups', '/api/backups'], async (req, res) => {
    try {
      await verifyBackupOperator(req, ['admin', 'control_estudio'])
      const data = await listBackups()
      const config = getConfig()
      return res.json({ ...data, config })
    } catch (err) {
      return res.status(err.statusCode || 500).json({ error: err.message })
    }
  })

  // 2. POST /backups or /api/backups - Create manual backup now
  app.post(['/backups', '/api/backups'], async (req, res) => {
    try {
      const user = await verifyAdminAuth(req, app)
      const db = app.get('knexClient')
      const notes = req.body?.notes || 'Copia de seguridad manual creada desde el panel de control'
      const meta = await createBackup(db, 'manual', user, notes)
      return res.json({ success: true, backup: meta })
    } catch (err) {
      console.error('[Backups] Create error:', err)
      return res.status(err.statusCode || 500).json({ error: err.message })
    }
  })

  // 3. GET /backups/config or /api/backups/config - Get scheduler config (read-only for admin & control_estudio)
  app.get(['/backups/config', '/api/backups/config'], async (req, res) => {
    try {
      await verifyBackupOperator(req, ['admin', 'control_estudio'])
      return res.json(getConfig())
    } catch (err) {
      return res.status(err.statusCode || 500).json({ error: err.message })
    }
  })

  // 4. PUT /backups/config or /api/backups/config - Update scheduler config
  app.put(['/backups/config', '/api/backups/config'], async (req, res) => {
    try {
      await verifyAdminAuth(req, app)
      const updated = updateConfig(req.body)
      return res.json({ success: true, config: updated })
    } catch (err) {
      return res.status(err.statusCode || 500).json({ error: err.message })
    }
  })

  // 5. GET /backups/:filename/download or /api/backups/:filename/download - Secure download
  app.get(['/backups/:filename/download', '/api/backups/:filename/download'], async (req, res) => {
    try {
      // Allow download with query token or header
      const token = req.query.token || (req.headers['authorization']?.startsWith('Bearer ') ? req.headers['authorization'].split(' ')[1] : null)
      if (!token) {
        return res.status(401).json({ error: 'Token de descarga requerido' })
      }
      const authPayload = await app.service('authentication').verifyAccessToken(token)
      const db = app.get('knexClient')
      const user = await db('school.users').where({ id: authPayload.sub, is_active: true }).first()
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ error: 'No autorizado para descargar respaldos' })
      }

      const safeFilename = path.basename(req.params.filename)
      const filePath = path.join(BACKUPS_DIR, safeFilename)
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'Archivo de respaldo no encontrado' })
      }

      res.setHeader('Content-Type', 'application/gzip')
      res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`)
      const fileStream = fs.createReadStream(filePath)
      fileStream.pipe(res)
    } catch (err) {
      return res.status(err.statusCode || 500).json({ error: err.message })
    }
  })

  // 6. POST /backups/restore or /api/backups/restore - Restore with admin password confirmation
  app.post(['/backups/restore', '/api/backups/restore'], async (req, res) => {
    try {
      const user = await verifyAdminAuth(req, app)
      const { filename, password } = req.body
      if (!filename) {
        return res.status(400).json({ error: 'Debe especificar el archivo de respaldo a restaurar.' })
      }
      if (!password) {
        return res.status(400).json({ error: 'Debe ingresar su contraseña de administrador para autorizar la restauración.' })
      }

      const db = app.get('knexClient')
      const result = await restoreBackup(db, filename, user, password)
      return res.json(result)
    } catch (err) {
      console.error('[Backups] Restore error:', err)
      return res.status(err.statusCode || 500).json({ error: err.message })
    }
  })

  // 7. DELETE /backups/:filename or /api/backups/:filename - Delete backup
  app.delete(['/backups/:filename', '/api/backups/:filename'], async (req, res) => {
    try {
      await verifyAdminAuth(req, app)
      const result = await deleteBackup(req.params.filename)
      return res.json(result)
    } catch (err) {
      return res.status(err.statusCode || 500).json({ error: err.message })
    }
  })

  // =========================================================================
  // 8. EXPORT & IMPORT ENGINE: SQL (.sql) · EXCEL (.xlsx) · CSV (.csv)
  // =========================================================================
  const EXPORTABLE_TABLES = [
    'students', 'parents', 'teachers', 'subjects', 'classes', 'class_subjects',
    'schedules', 'evaluation_plan_items', 'evaluation_instruments', 'pedagogical_plans',
    'pedagogical_plan_weeks', 'linear_gradebook_entries', 'linear_gradebook_summaries',
    'emg_grade_certifications', 'attendance', 'payments', 'certificates'
  ]

  async function verifyBackupOperator(req, allowedRoles = ['admin', 'control_estudio']) {
    const token = req.query.token || (req.headers['authorization']?.startsWith('Bearer ') ? req.headers['authorization'].split(' ')[1] : null)
    if (!token) {
      const e = new Error('Token de autorización requerido.')
      e.statusCode = 401
      throw e
    }
    const payload = await app.service('authentication').verifyAccessToken(token)
    const db = app.get('knexClient')
    const user = await db('school.users').where({ id: payload.sub, is_active: true }).first()
    if (!user || !allowedRoles.includes(user.role)) {
      const e = new Error('No autorizado para esta operación de datos.')
      e.statusCode = 403
      throw e
    }
    return user
  }

  function sqlEscapeLiteral(val) {
    if (val === null || val === undefined) return 'NULL'
    if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE'
    if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL'
    if (val instanceof Date) return `'${val.toISOString().replace(/'/g, "''")}'`
    if (typeof val === 'object') return `'${JSON.stringify(val).replace(/'/g, "''")}'::jsonb`
    return `'${String(val).replace(/'/g, "''")}'`
  }

  // 8a. Export SQL (.sql)
  app.get(['/backups/export/sql', '/api/backups/export/sql'], async (req, res) => {
    try {
      await verifyBackupOperator(req, ['admin', 'control_estudio'])
      const db = app.get('knexClient')
      const requested = req.query.table ? [String(req.query.table)] : EXPORTABLE_TABLES
      const tables = requested.filter(t => EXPORTABLE_TABLES.includes(t))
      if (!tables.length) return res.status(400).json({ error: 'Tabla no válida para exportación SQL.' })

      const lines = [
        `-- Respaldo SQL Generado por Plataforma Escolar`,
        `-- Fecha: ${new Date().toISOString()}`,
        `-- Tablas: ${tables.join(', ')}`,
        ``
      ]

      for (const tbl of tables) {
        const exists = await db.raw(`SELECT to_regclass(?) as reg`, [`school.${tbl}`])
        if (!exists.rows?.[0]?.reg) continue
        const rows = await db(`school.${tbl}`).select('*')
        lines.push(`-- === school.${tbl} (${rows.length} registros) ===`)
        for (const r of rows) {
          const cols = Object.keys(r)
          const vals = cols.map(c => sqlEscapeLiteral(r[c]))
          lines.push(`INSERT INTO school.${tbl} (${cols.map(c => `"${c}"`).join(', ')}) VALUES (${vals.join(', ')}) ON CONFLICT DO NOTHING;`)
        }
        lines.push('')
      }

      const stamp = new Date().toISOString().slice(0, 10)
      const filename = req.query.table ? `export_${tables[0]}_${stamp}.sql` : `respaldo_escolar_${stamp}.sql`
      res.setHeader('Content-Type', 'application/sql; charset=utf-8')
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
      return res.send(lines.join('\n'))
    } catch (err) {
      return res.status(err.statusCode || 500).json({ error: err.message })
    }
  })

  // 8b. Export Excel (.xlsx) — single table or multi-sheet workbook
  app.get(['/backups/export/excel', '/api/backups/export/excel'], async (req, res) => {
    try {
      await verifyBackupOperator(req, ['admin', 'control_estudio'])
      const db = app.get('knexClient')
      const requested = req.query.table ? [String(req.query.table)] : ['students', 'parents', 'teachers', 'subjects', 'emg_grade_certifications', 'evaluation_plan_items', 'payments']
      const tables = requested.filter(t => EXPORTABLE_TABLES.includes(t))
      if (!tables.length) return res.status(400).json({ error: 'Tabla no válida para exportación Excel.' })

      const wb = XLSX.utils.book_new()
      for (const tbl of tables) {
        const exists = await db.raw(`SELECT to_regclass(?) as reg`, [`school.${tbl}`])
        if (!exists.rows?.[0]?.reg) continue
        const rows = await db(`school.${tbl}`).select('*').limit(5000)
        const flat = rows.map(r => {
          const out = {}
          for (const [k, v] of Object.entries(r)) {
            out[k] = v instanceof Date ? v.toISOString() : (v && typeof v === 'object' ? JSON.stringify(v) : v)
          }
          return out
        })
        const ws = XLSX.utils.json_to_sheet(flat.length ? flat : [{ info: 'Sin registros' }])
        XLSX.utils.book_append_sheet(wb, ws, tbl.slice(0, 31))
      }

      const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })
      const stamp = new Date().toISOString().slice(0, 10)
      const filename = req.query.table ? `export_${tables[0]}_${stamp}.xlsx` : `respaldo_escolar_${stamp}.xlsx`
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
      return res.send(buf)
    } catch (err) {
      return res.status(err.statusCode || 500).json({ error: err.message })
    }
  })

  // 8c. Export CSV (.csv UTF-8 BOM)
  app.get(['/backups/export/csv', '/api/backups/export/csv'], async (req, res) => {
    try {
      await verifyBackupOperator(req, ['admin', 'control_estudio'])
      const db = app.get('knexClient')
      const tbl = String(req.query.table || 'students')
      if (!EXPORTABLE_TABLES.includes(tbl)) return res.status(400).json({ error: 'Tabla no permitida para CSV.' })

      const rows = await db(`school.${tbl}`).select('*').limit(10000)
      const flat = rows.map(r => {
        const out = {}
        for (const [k, v] of Object.entries(r)) {
          out[k] = v instanceof Date ? v.toISOString() : (v && typeof v === 'object' ? JSON.stringify(v) : v)
        }
        return out
      })
      const ws = XLSX.utils.json_to_sheet(flat.length ? flat : [{ info: 'Sin registros' }])
      const csv = '\uFEFF' + XLSX.utils.sheet_to_csv(ws)
      const stamp = new Date().toISOString().slice(0, 10)
      res.setHeader('Content-Type', 'text/csv; charset=utf-8')
      res.setHeader('Content-Disposition', `attachment; filename="export_${tbl}_${stamp}.csv"`)
      return res.send(csv)
    } catch (err) {
      return res.status(err.statusCode || 500).json({ error: err.message })
    }
  })

  // 8d. Analyze & Complement Import from External Excel / CSV (Non-destructive merge!)
  app.post(['/backups/import-external', '/api/backups/import-external'], async (req, res) => {
    try {
      const user = await verifyBackupOperator(req, ['admin', 'control_estudio'])
      const db = app.get('knexClient')
      const { content_base64, filename, target_table = 'students', dry_run = true } = req.body || {}
      if (!content_base64) return res.status(400).json({ error: 'Debe subir un archivo Excel (.xlsx) o CSV.' })
      if (!['students', 'parents', 'teachers'].includes(target_table)) {
        return res.status(400).json({ error: 'Tabla destino no soportada para ingesta complementaria (use students, parents o teachers).' })
      }

      const rawB64 = String(content_base64).includes('base64,') ? String(content_base64).split('base64,')[1] : String(content_base64)
      const wb = XLSX.read(Buffer.from(rawB64, 'base64'), { type: 'buffer' })
      const ws = wb.Sheets[wb.SheetNames[0]]
      const rows = XLSX.utils.sheet_to_json(ws, { defval: '' })
      if (!rows.length) return res.status(400).json({ error: 'El archivo no contiene filas de datos.' })

      const pick = (obj, patterns) => {
        for (const [k, v] of Object.entries(obj)) {
          const ck = k.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
          if (patterns.some(p => p.test(ck)) && String(v).trim() !== '') return String(v).trim()
        }
        return ''
      }

      let matched = 0
      let newCount = 0
      let complementedFields = 0
      const preview = []

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i]
        const ci = pick(r, [/cedula|national_id|dni|ci/])
        const firstName = pick(r, [/first_name|nombres?$/])
        const lastName = pick(r, [/last_name|apellidos?$/])
        const phone = pick(r, [/phone|telefono|celular|movil/])
        const email = pick(r, [/email|correo/])
        const address = pick(r, [/address|direccion/])
        const dob = pick(r, [/birth|nacimiento/])
        const gender = pick(r, [/gender|sexo/])
        if (!firstName && !lastName && !ci) continue

        let existing = null
        if (ci) {
          existing = await db(`school.${target_table}`).where({ is_deleted: false }).whereILike('national_id', `%${ci.replace(/[^0-9]/g, '')}%`).first()
        }
        if (!existing && firstName && lastName) {
          existing = await db(`school.${target_table}`).where({ is_deleted: false }).whereILike('last_name', `%${lastName}%`).whereILike('first_name', `%${firstName}%`).first()
        }

        if (existing) {
          matched++
          const patch = {}
          if (!existing.phone && phone) patch.phone = phone
          if (!existing.email && email) patch.email = email
          if (!existing.address && address && 'address' in existing) patch.address = address
          if (!existing.date_of_birth && dob && /^\d{4}-\d{2}-\d{2}/.test(dob)) patch.date_of_birth = dob.slice(0, 10)
          if (!existing.gender && gender && 'gender' in existing) patch.gender = gender
          const changedKeys = Object.keys(patch)
          complementedFields += changedKeys.length

          if (!dry_run && changedKeys.length > 0) {
            patch.updated_at = new Date()
            await db(`school.${target_table}`).where({ id: existing.id }).update(patch)
          }
          if (preview.length < 15) {
            preview.push({ action: changedKeys.length ? 'complementar' : 'sin_cambios', name: `${existing.last_name} ${existing.first_name}`, ci: existing.national_id || ci, fields: changedKeys })
          }
        } else {
          newCount++
          if (!dry_run && target_table === 'students' && firstName && lastName) {
            const countRow = await db('school.students').count('id as c').first()
            const seq = Number(countRow?.c || 0) + 1
            await db('school.students').insert({
              student_id: `EXT-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`,
              national_id: ci || null,
              first_name: firstName,
              last_name: lastName,
              phone: phone || null,
              email: email || null,
              gender: gender || null,
              date_of_birth: dob && /^\d{4}-\d{2}-\d{2}/.test(dob) ? dob.slice(0, 10) : null,
              status: 'active',
              is_deleted: false,
              notes: `Importado desde ${filename || 'archivo externo'} por ${user.username}`
            })
          }
          if (preview.length < 15) {
            preview.push({ action: 'nuevo', name: `${lastName} ${firstName}`.trim(), ci: ci || '—', fields: ['registro_nuevo'] })
          }
        }
      }

      return res.json({
        success: true,
        dry_run: Boolean(dry_run),
        target_table,
        total_rows_read: rows.length,
        matched_existing: matched,
        new_records: newCount,
        complemented_fields: complementedFields,
        preview
      })
    } catch (err) {
      console.error('[Backups] import-external error:', err)
      return res.status(err.statusCode || 500).json({ error: err.message })
    }
  })

  // 8e. Safe SQL Import — STRICT ADMIN ONLY + Auto Pre-Import Snapshot + Anti-Destructive Guard!
  app.post(['/backups/import-sql', '/api/backups/import-sql'], async (req, res) => {
    try {
      const user = await verifyBackupOperator(req, ['admin'])
      const db = app.get('knexClient')
      const { sql_text, content_base64, dry_run = true } = req.body || {}
      let rawSql = String(sql_text || '')
      if (!rawSql && content_base64) {
        const b64 = String(content_base64).includes('base64,') ? String(content_base64).split('base64,')[1] : String(content_base64)
        rawSql = Buffer.from(b64, 'base64').toString('utf8')
      }
      if (!rawSql.trim()) return res.status(400).json({ error: 'Debe proporcionar un archivo .sql válido.' })

      // Strip SQL line comments and split statements safely
      const cleaned = rawSql
        .split(/\r?\n/)
        .filter(line => !line.trim().startsWith('--'))
        .join('\n')
      const statements = cleaned
        .split(/;\s*(?:\r?\n|$)/)
        .map(s => s.trim())
        .filter(Boolean)

      if (!statements.length) return res.status(400).json({ error: 'No se detectaron sentencias SQL ejecutables.' })
      if (statements.length > 5000) return res.status(400).json({ error: 'Máximo 5000 sentencias por lote de importación SQL.' })

      const FORBIDDEN_SQL = /\b(DROP|TRUNCATE|DELETE|ALTER|CREATE|GRANT|REVOKE|COPY|EXECUTE|PERFORM|PG_SLEEP|LO_IMPORT)\b|\\!/i
      const ALLOWED_PREFIX = /^(INSERT\s+INTO\s+school\.|UPDATE\s+school\.)/i

      for (let i = 0; i < statements.length; i++) {
        const st = statements[i]
        if (FORBIDDEN_SQL.test(st)) {
          return res.status(400).json({
            error: `Sentencia #${i + 1} bloqueada por política de seguridad: no se permiten comandos destructivos (DROP, TRUNCATE, DELETE, ALTER, CREATE, GRANT, COPY).`
          })
        }
        if (!ALLOWED_PREFIX.test(st)) {
          return res.status(400).json({
            error: `Sentencia #${i + 1} rechazada: solo se permiten INSERT INTO school.* o UPDATE school.*.`
          })
        }
      }

      if (dry_run) {
        return res.json({
          success: true,
          dry_run: true,
          statements_validated: statements.length,
          message: `Análisis aprobado: ${statements.length} sentencia(s) INSERT/UPDATE seguras sobre el esquema school.* listas para ejecutar con snapshot previo.`
        })
      }

      // Mandatory automatic pre-import safety snapshot!
      const preSnapshot = await createBackup(db, 'pre_sql_import_snapshot', user, `Snapshot automático previo a importación SQL (${statements.length} sentencias)`)

      let executed = 0
      await db.transaction(async (trx) => {
        for (const st of statements) {
          await trx.raw(st)
          executed++
        }
      })

      return res.json({
        success: true,
        dry_run: false,
        executed_statements: executed,
        safety_snapshot: preSnapshot?.filename || null,
        message: `Importación SQL completada exitosamente (${executed} sentencias). Snapshot de respaldo creado.`
      })
    } catch (err) {
      console.error('[Backups] import-sql error:', err)
      return res.status(err.statusCode || 500).json({ error: err.message })
    }
  })
}

module.exports.createBackup = createBackup
module.exports.listBackups = listBackups
module.exports.getConfig = getConfig
module.exports.updateConfig = updateConfig
module.exports.purgeOldBackups = purgeOldBackups
module.exports.restoreBackup = restoreBackup
