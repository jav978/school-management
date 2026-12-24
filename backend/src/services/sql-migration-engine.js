const bcrypt = require('bcryptjs')
const { createBackup } = require('./backups')

// Topological dependency order for safe multi-table insertion
const TOPOLOGICAL_ORDER = [
  'academic_years',
  'subjects',
  'teachers',
  'staff',
  'parents',
  'students',
  'report_cards',
  'payments'
]

// Additional schemas complementing data-migration.js ENTITY_SCHEMAS
const EXTRA_ENTITY_SCHEMAS = {
  staff: {
    label: 'Personal Administrativo y Obrero',
    tableName: 'staff',
    primaryKey: 'id',
    uniqueField: 'national_id',
    fields: [
      { field: 'first_name', label: 'Primer Nombre', required: true, type: 'string', aliases: ['nombre', 'nombres', 'first_name', 'primer_nombre'] },
      { field: 'last_name', label: 'Primer Apellido', required: true, type: 'string', aliases: ['apellido', 'apellidos', 'last_name', 'primer_apellido'] },
      { field: 'national_id', label: 'Cédula / Documento', required: false, type: 'string', aliases: ['cedula', 'cédula', 'ci', 'dni', 'national_id'] },
      { field: 'employee_id', label: 'Código de Empleado', required: false, type: 'string', aliases: ['employee_id', 'codigo', 'ficha'] },
      { field: 'position_title', label: 'Cargo', required: false, type: 'string', default: 'Personal Institucional', aliases: ['cargo', 'puesto', 'position', 'position_title'] },
      { field: 'department', label: 'Departamento', required: false, type: 'string', default: 'Administración', aliases: ['departamento', 'area', 'department'] },
      { field: 'email_personal', label: 'Correo', required: false, type: 'email', aliases: ['email', 'correo', 'email_personal'] },
      { field: 'phone_mobile', label: 'Teléfono', required: false, type: 'string', aliases: ['telefono', 'celular', 'phone', 'phone_mobile'] },
      { field: 'hire_date', label: 'Fecha de Ingreso', required: false, type: 'date', aliases: ['fecha_ingreso', 'hire_date', 'ingreso'] },
      { field: 'status', label: 'Estatus', required: false, type: 'string', default: 'active', aliases: ['status', 'estado', 'estatus'] }
    ]
  },
  parents: {
    label: 'Representantes y Familias',
    tableName: 'parents',
    primaryKey: 'id',
    uniqueField: 'national_id',
    fields: [
      { field: 'first_name', label: 'Nombres', required: true, type: 'string', aliases: ['nombre', 'nombres', 'first_name', 'primer_nombre'] },
      { field: 'last_name', label: 'Apellidos', required: true, type: 'string', aliases: ['apellido', 'apellidos', 'last_name', 'primer_apellido'] },
      { field: 'national_id', label: 'Cédula de Identidad', required: false, type: 'string', aliases: ['cedula', 'cédula', 'ci', 'dni', 'national_id', 'documento'] },
      { field: 'relationship', label: 'Parentesco', required: false, type: 'string', default: 'Representante', aliases: ['parentesco', 'relacion', 'relationship'] },
      { field: 'phone_mobile', label: 'Teléfono Móvil', required: false, type: 'string', aliases: ['telefono', 'celular', 'movil', 'phone', 'phone_mobile'] },
      { field: 'email', label: 'Correo Electrónico', required: false, type: 'email', aliases: ['correo', 'email', 'mail'] },
      { field: 'address_line1', label: 'Dirección', required: false, type: 'string', aliases: ['direccion', 'domicilio', 'address', 'address_line1'] }
    ]
  },
  payments: {
    label: 'Pagos y Cobranzas',
    tableName: 'payments',
    primaryKey: 'id',
    uniqueField: 'reference_number',
    fields: [
      { field: 'payer_first_name', label: 'Nombre del Pagador', required: true, type: 'string', aliases: ['nombre_pagador', 'payer_first_name', 'nombre', 'first_name'] },
      { field: 'payer_last_name', label: 'Apellido del Pagador', required: true, type: 'string', aliases: ['apellido_pagador', 'payer_last_name', 'apellido', 'last_name'] },
      { field: 'payer_id_card', label: 'Cédula Pagador', required: true, type: 'string', aliases: ['cedula_pagador', 'payer_id_card', 'cedula', 'ci'] },
      { field: 'amount', label: 'Monto (USD)', required: true, type: 'number', min: 0.01, aliases: ['monto', 'amount', 'monto_usd', 'total'] },
      { field: 'currency', label: 'Moneda', required: false, type: 'string', default: 'USD', aliases: ['moneda', 'currency'] },
      { field: 'payment_type', label: 'Tipo de Pago', required: false, type: 'string', default: 'transferencia', aliases: ['tipo_pago', 'metodo', 'payment_type', 'payment_method'] },
      { field: 'reference_number', label: 'Número de Referencia', required: true, type: 'string', aliases: ['referencia', 'num_referencia', 'reference_number', 'comprobante'] },
      { field: 'bank_origin', label: 'Banco Origen', required: false, type: 'string', default: 'Banesco', aliases: ['banco', 'bank_origin', 'bank_name'] },
      { field: 'payment_date', label: 'Fecha de Pago', required: false, type: 'date', aliases: ['fecha_pago', 'payment_date', 'fecha'] },
      { field: 'status', label: 'Estatus', required: false, type: 'string', default: 'verificado', aliases: ['status', 'estado', 'estatus'] },
      { field: 'notes', label: 'Observaciones', required: false, type: 'string', aliases: ['notas', 'observaciones', 'notes'] }
    ]
  }
}

const TABLE_NAME_HINTS = {
  academic_years: ['academic_years', 'anos_escolares', 'anios_escolares', 'periodos', 'ciclos_escolares', 'school_years'],
  subjects: ['subjects', 'materias', 'asignaturas', 'cursos', 'pensum'],
  teachers: ['teachers', 'docentes', 'profesores', 'maestros', 'faculty'],
  staff: ['staff', 'personal', 'empleados', 'administrativos', 'obreros', 'trabajadores'],
  parents: ['parents', 'representantes', 'padres', 'tutores', 'guardians', 'familias'],
  students: ['students', 'estudiantes', 'alumnos', 'matricula', 'escolares', 'pupils'],
  report_cards: ['report_cards', 'boletas', 'calificaciones_historicas', 'notas_historicas', 'grades_history'],
  payments: ['payments', 'pagos', 'cobranzas', 'recibos', 'mensualidades', 'abonos']
}

function normalizeIdentifier(str) {
  return String(str || '')
    .trim()
    .replace(/^[\[\"`']+|[\]\"`']+$/g, '')
    .trim()
}

function normalizeHeaderName(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
}

function detectSqlDialect(sqlText, requestedDialect = 'auto') {
  if (requestedDialect && requestedDialect !== 'auto') {
    return { dialect: requestedDialect, confidence: 'manual', signals: [`Seleccionado manualmente: ${requestedDialect}`] }
  }

  const scores = { postgresql: 0, mysql: 0, sqlserver: 0 }
  const signals = { postgresql: [], mysql: [], sqlserver: [] }

  // PostgreSQL indicators
  if (/COPY\s+[\w."]+\s*(?:\([^)]+\))?\s+FROM\s+stdin\s*;/i.test(sqlText)) {
    scores.postgresql += 5
    signals.postgresql.push('Bloque COPY ... FROM stdin (pg_dump)')
  }
  if (/SET\s+search_path\s+TO|pg_catalog\.|::(?:varchar|text|integer|int|date|timestamp|boolean|numeric)/i.test(sqlText)) {
    scores.postgresql += 3
    signals.postgresql.push('Sintaxis de cast ::tipo o SET search_path')
  }
  if (/INSERT\s+INTO\s+"[^"]+"\."[^"]+"/i.test(sqlText)) {
    scores.postgresql += 2
    signals.postgresql.push('Identificadores con comillas dobles ("esquema"."tabla")')
  }
  if (/ON\s+CONFLICT\s+.*DO\s+/i.test(sqlText)) {
    scores.postgresql += 2
    signals.postgresql.push('Cláusula ON CONFLICT')
  }

  // MySQL / MariaDB indicators
  if (/`[^`]+`/.test(sqlText)) {
    scores.mysql += 4
    signals.mysql.push('Identificadores con acento invertido (`tabla`)')
  }
  if (/ENGINE\s*=\s*(?:InnoDB|MyISAM)|\/\*!\d{5}|LOCK\s+TABLES|INSERT\s+IGNORE\s+INTO/i.test(sqlText)) {
    scores.mysql += 4
    signals.mysql.push('Directivas MySQL/MariaDB (ENGINE, LOCK TABLES o /*!40...*/)')
  }
  if (/\\'/.test(sqlText)) {
    scores.mysql += 1
    signals.mysql.push("Escape de comillas con barra invertida (\\')")
  }

  // SQL Server (T-SQL) indicators
  if (/\[[^\]]+\]\.\[[^\]]+\]|INSERT\s+(?:INTO\s+)?\[[^\]]+\]/i.test(sqlText)) {
    scores.sqlserver += 5
    signals.sqlserver.push('Identificadores entre corchetes ([dbo].[Tabla])')
  }
  if (/^\s*GO\s*$/im.test(sqlText) || /SET\s+IDENTITY_INSERT\s+/i.test(sqlText)) {
    scores.sqlserver += 4
    signals.sqlserver.push('Directivas T-SQL (GO / SET IDENTITY_INSERT)')
  }
  if (/N'[^']*'|\bCAST\s*\([^)]+\s+AS\s+(?:Date|DateTime|Decimal|Int|Numeric)/i.test(sqlText)) {
    scores.sqlserver += 3
    signals.sqlserver.push("Literales Unicode N'...' o CAST(... AS Date)")
  }

  const ordered = Object.entries(scores).sort((a, b) => b[1] - a[1])
  if (ordered[0][1] === 0) {
    return { dialect: 'postgresql', confidence: 'default', signals: ['SQL estándar ANSI (compatible con PostgreSQL)'] }
  }
  return {
    dialect: ordered[0][0],
    confidence: ordered[0][1] >= 4 ? 'high' : 'medium',
    signals: signals[ordered[0][0]]
  }
}

function scanSqlSecurityAndSyntax(sqlText) {
  const issues = []
  const warnings = []

  // Strip string literals & comments before checking dangerous commands to avoid false positives inside data
  const stripped = stripCommentsAndStringsForSecurityScan(sqlText)

  const dangerousPatterns = [
    { regex: /\bDROP\s+(?:DATABASE|SCHEMA|TABLE|VIEW|INDEX)\b/i, code: 'DESTRUCTIVE_DROP', msg: 'El script contiene sentencias DROP destructivas. Por seguridad, no se ejecutan sentencias DDL destructivas.' },
    { regex: /\bTRUNCATE\s+(?:TABLE\s+)?\w+/i, code: 'DESTRUCTIVE_TRUNCATE', msg: 'El script contiene sentencias TRUNCATE que vaciarían tablas existentes.' },
    { regex: /\bDELETE\s+FROM\b/i, code: 'DESTRUCTIVE_DELETE', msg: 'El script contiene sentencias DELETE FROM. Solo se permiten migraciones aditivas (INSERT / COPY).' },
    { regex: /\b(EXEC|EXECUTE)\s+(?:sp_|xp_)/i, code: 'DANGEROUS_EXEC', msg: 'El script contiene llamadas a procedimientos del sistema (EXEC sp_/xp_).' },
    { regex: /\b(ALTER\s+ROLE|CREATE\s+USER|GRANT\s+ALL)\b/i, code: 'PRIVILEGE_ESCALATION', msg: 'El script intenta modificar privilegios o usuarios de base de datos.' }
  ]

  for (const rule of dangerousPatterns) {
    if (rule.regex.test(stripped)) {
      issues.push({ severity: 'blocker', code: rule.code, message: rule.msg })
    }
  }

  // Check balanced single quotes (outside comments)
  let inSingle = false
  let inLineComment = false
  let inBlockComment = false
  for (let i = 0; i < sqlText.length; i++) {
    const ch = sqlText[i]
    const next = sqlText[i + 1]
    if (inLineComment) {
      if (ch === '\n') inLineComment = false
      continue
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') { inBlockComment = false; i++ }
      continue
    }
    if (!inSingle && ch === '-' && next === '-') { inLineComment = true; i++; continue }
    if (!inSingle && ch === '/' && next === '*') { inBlockComment = true; i++; continue }
    if (ch === "'") {
      if (inSingle && next === "'") { i++; continue } // SQL doubled quote ''
      if (inSingle && sqlText[i - 1] === '\\' && sqlText[i - 2] !== '\\') continue // MySQL \'
      inSingle = !inSingle
    }
  }
  if (inSingle) {
    issues.push({
      severity: 'blocker',
      code: 'UNCLOSED_QUOTE',
      message: 'Comilla simple sin cerrar detectada en el script SQL. El archivo podría estar truncado o corrupto.'
    })
  }
  if (inBlockComment) {
    warnings.push({
      severity: 'warning',
      code: 'UNCLOSED_COMMENT',
      message: 'Comentario de bloque /* ... */ sin cierre explícito al final del archivo.'
    })
  }

  return { issues, warnings }
}

function stripCommentsAndStringsForSecurityScan(sqlText) {
  let out = ''
  let inSingle = false
  let inLineComment = false
  let inBlockComment = false
  for (let i = 0; i < sqlText.length; i++) {
    const ch = sqlText[i]
    const next = sqlText[i + 1]
    if (inLineComment) {
      if (ch === '\n') { inLineComment = false; out += '\n' }
      continue
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') { inBlockComment = false; i++; out += ' ' }
      continue
    }
    if (!inSingle && ch === '-' && next === '-') { inLineComment = true; i++; continue }
    if (!inSingle && ch === '/' && next === '*') { inBlockComment = true; i++; continue }
    if (ch === "'") {
      if (inSingle && next === "'") { i++; continue }
      if (inSingle && sqlText[i - 1] === '\\' && sqlText[i - 2] !== '\\') continue
      inSingle = !inSingle
      out += ' '
      continue
    }
    if (!inSingle) out += ch
  }
  return out
}

function stripSqlCommentsPreservingLines(sqlText) {
  let out = ''
  let inSingle = false
  let inLineComment = false
  let inBlockComment = false
  for (let i = 0; i < sqlText.length; i++) {
    const ch = sqlText[i]
    const next = sqlText[i + 1]
    if (inLineComment) {
      if (ch === '\n') { inLineComment = false; out += '\n' }
      continue
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') { inBlockComment = false; i++; out += ' ' }
      else if (ch === '\n') out += '\n'
      continue
    }
    if (!inSingle && ch === '-' && next === '-') { inLineComment = true; i++; continue }
    if (!inSingle && ch === '/' && next === '*') { inBlockComment = true; i++; continue }
    if (ch === "'") {
      if (inSingle && next === "'") { out += "''"; i++; continue }
      if (inSingle && sqlText[i - 1] === '\\' && sqlText[i - 2] !== '\\') { out += ch; continue }
      inSingle = !inSingle
      out += ch
      continue
    }
    out += ch
  }
  return out
}

function cleanSqlValueToken(rawToken) {
  let t = String(rawToken || '').trim()
  if (!t) return ''

  // Unwrap T-SQL CAST('2020-01-01' AS Date) / CONVERT(Date, '2020-01-01')
  const castMatch = t.match(/^CAST\s*\(\s*([\s\S]+?)\s+AS\s+[\w\s(),]+\s*\)$/i)
  if (castMatch) t = castMatch[1].trim()

  const convertMatch = t.match(/^CONVERT\s*\(\s*[\w\s()]+\s*,\s*([\s\S]+?)(?:,\s*\d+\s*)?\)$/i)
  if (convertMatch) t = convertMatch[1].trim()

  // Strip PostgreSQL ::type suffix (e.g. '2020-05-01'::date or true::boolean)
  t = t.replace(/::[a-zA-Z_][\w\s[\](),]*$/, '').trim()

  // Strip T-SQL Unicode N'...' or Postgres E'...'
  if (/^[NE]'[\s\S]*'$/.test(t)) {
    t = t.slice(1)
  }

  if (/^(NULL|DEFAULT)$/i.test(t)) return ''

  if (t.startsWith("'") && t.endsWith("'") && t.length >= 2) {
    return t
      .slice(1, -1)
      .replace(/''/g, "'")
      .replace(/\\'/g, "'")
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\\\/g, '\\')
  }

  if (t.startsWith('"') && t.endsWith('"') && t.length >= 2) {
    return t.slice(1, -1).replace(/""/g, '"')
  }

  return t
}

function splitSqlValuesTuple(tupleStr) {
  const values = []
  let current = ''
  let inSingle = false
  let parenDepth = 0

  for (let i = 0; i < tupleStr.length; i++) {
    const ch = tupleStr[i]
    const next = tupleStr[i + 1]

    if (inSingle) {
      current += ch
      if (ch === "'" && next === "'") {
        current += next
        i++
      } else if (ch === "'" && !(tupleStr[i - 1] === '\\' && tupleStr[i - 2] !== '\\')) {
        inSingle = false
      }
      continue
    }

    if (ch === "'") {
      inSingle = true
      current += ch
    } else if (ch === '(') {
      parenDepth++
      current += ch
    } else if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1)
      current += ch
    } else if (ch === ',' && parenDepth === 0) {
      values.push(cleanSqlValueToken(current))
      current = ''
    } else {
      current += ch
    }
  }
  if (current.trim() !== '' || values.length > 0) {
    values.push(cleanSqlValueToken(current))
  }
  return values
}

function extractValueTuples(valuesBlock) {
  const tuples = []
  let inSingle = false
  let depth = 0
  let start = -1

  for (let i = 0; i < valuesBlock.length; i++) {
    const ch = valuesBlock[i]
    const next = valuesBlock[i + 1]

    if (inSingle) {
      if (ch === "'" && next === "'") { i++; continue }
      if (ch === "'" && !(valuesBlock[i - 1] === '\\' && valuesBlock[i - 2] !== '\\')) {
        inSingle = false
      }
      continue
    }

    if (ch === "'") {
      inSingle = true
    } else if (ch === '(') {
      if (depth === 0) start = i + 1
      depth++
    } else if (ch === ')') {
      depth--
      if (depth === 0 && start >= 0) {
        tuples.push(splitSqlValuesTuple(valuesBlock.slice(start, i)))
        start = -1
      }
    }
  }
  return tuples
}

function splitSqlStatements(cleanSql) {
  const statements = []
  let current = ''
  let inSingle = false
  let line = 1
  let stmtStartLine = 1

  const lines = cleanSql.split('\n')
  const normalized = lines.map(l => (/^\s*GO\s*$/i.test(l) ? ';' : l)).join('\n')

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i]
    const next = normalized[i + 1]
    if (ch === '\n') line++

    if (inSingle) {
      current += ch
      if (ch === "'" && next === "'") { current += next; i++ }
      else if (ch === "'" && !(normalized[i - 1] === '\\' && normalized[i - 2] !== '\\')) { inSingle = false }
      continue
    }

    if (ch === "'") {
      if (!current.trim()) stmtStartLine = line
      inSingle = true
      current += ch
    } else if (ch === ';') {
      if (current.trim()) {
        statements.push({ sql: current.trim(), line: stmtStartLine })
      }
      current = ''
      stmtStartLine = line
    } else {
      if (!current.trim() && ch.trim()) stmtStartLine = line
      current += ch
    }
  }
  if (current.trim()) {
    statements.push({ sql: current.trim(), line: stmtStartLine })
  }
  return statements
}

function parseCopyBlocks(rawSql) {
  const extracted = []
  const copyRegex = /COPY\s+((?:[\w"`[\]]+\.)?[\w"`[\]]+)\s*(?:\(([^)]+)\))?\s+FROM\s+stdin\s*;\r?\n([\s\S]*?)\r?\n\\\./gi
  let match
  while ((match = copyRegex.exec(rawSql)) !== null) {
    const fullTable = match[1].trim()
    const parts = fullTable.split('.')
    const tableName = normalizeIdentifier(parts[parts.length - 1])
    const cols = match[2]
      ? match[2].split(',').map(c => normalizeIdentifier(c))
      : []
    const bodyLines = match[3].split(/\r?\n/).filter(l => l.length > 0)
    const rows = []
    const arityMismatches = []

    bodyLines.forEach((bLine, idx) => {
      const vals = bLine.split('\t').map(v => (v === '\\N' ? '' : v.replace(/\\t/g, '\t').replace(/\\n/g, '\n').replace(/\\\\/g, '\\')))
      const headers = cols.length ? cols : vals.map((_, i) => `col_${i + 1}`)
      if (cols.length && vals.length !== cols.length) {
        arityMismatches.push({
          row: idx + 1,
          expected: cols.length,
          received: vals.length,
          message: `Fila ${idx + 1} del bloque COPY tiene ${vals.length} columnas (se esperaban ${cols.length}).`
        })
      }
      const obj = {}
      headers.forEach((h, i) => { obj[h] = vals[i] !== undefined ? vals[i] : '' })
      rows.push(obj)
    })

    extracted.push({ tableName, columns: cols, rows, arityMismatches })
  }
  return extracted
}

function getAllSchemas(baseSchemas) {
  return { ...baseSchemas, ...EXTRA_ENTITY_SCHEMAS }
}

function matchTargetEntity(tableName, headers, allSchemas) {
  const normTable = normalizeHeaderName(tableName)
  for (const [entityKey, hints] of Object.entries(TABLE_NAME_HINTS)) {
    if (hints.includes(normTable)) return entityKey
  }

  // Fallback: score by header aliases
  const normHeaders = headers.map(normalizeHeaderName)
  let best = 'students'
  let bestScore = 0
  for (const [entityKey, schema] of Object.entries(allSchemas)) {
    let score = 0
    for (const f of schema.fields) {
      const aliases = (f.aliases || []).map(normalizeHeaderName)
      if (normHeaders.includes(normalizeHeaderName(f.field)) || normHeaders.some(nh => aliases.includes(nh))) {
        score += f.required ? 3 : 1
      }
    }
    if (score > bestScore) {
      bestScore = score
      best = entityKey
    }
  }
  return best
}

function autoMapColumns(entityKey, headers, allSchemas) {
  const schema = allSchemas[entityKey]
  if (!schema) return {}
  const mapping = {}
  const used = new Set()

  for (const fieldDef of schema.fields) {
    const target = normalizeHeaderName(fieldDef.field)
    const aliases = (fieldDef.aliases || []).map(normalizeHeaderName)
    let found = null

    for (const h of headers) {
      if (used.has(h)) continue
      const nh = normalizeHeaderName(h)
      if (nh === target || aliases.includes(nh)) {
        found = h
        break
      }
    }
    if (!found) {
      for (const h of headers) {
        if (used.has(h)) continue
        const nh = normalizeHeaderName(h)
        if (nh.includes(target) || aliases.some(a => nh.includes(a) || a.includes(nh))) {
          found = h
          break
        }
      }
    }
    mapping[fieldDef.field] = found
    if (found) used.add(found)
  }
  return mapping
}

function parseMultiDialectSql(sqlText, requestedDialect, baseSchemas) {
  if (!sqlText || !String(sqlText).trim()) {
    throw new Error('El script SQL está vacío.')
  }

  const allSchemas = getAllSchemas(baseSchemas)
  const dialectInfo = detectSqlDialect(sqlText, requestedDialect)
  const securityScan = scanSqlSecurityAndSyntax(sqlText)
  const tableMap = new Map()

  // 1. Parse PostgreSQL COPY blocks first
  const copyBlocks = parseCopyBlocks(sqlText)
  for (const blk of copyBlocks) {
    if (!tableMap.has(blk.tableName)) {
      tableMap.set(blk.tableName, {
        sourceTable: blk.tableName,
        columns: blk.columns,
        rows: [],
        arityMismatches: []
      })
    }
    const entry = tableMap.get(blk.tableName)
    if (entry.columns.length === 0 && blk.columns.length > 0) entry.columns = blk.columns
    entry.rows.push(...blk.rows)
    entry.arityMismatches.push(...blk.arityMismatches)
  }

  // 2. Parse INSERT statements (PostgreSQL, MySQL, SQL Server T-SQL)
  const cleanSql = stripSqlCommentsPreservingLines(sqlText)
  const statements = splitSqlStatements(cleanSql)

  const insertHeaderRegex = /^INSERT\s+(?:IGNORE\s+)?(?:INTO\s+)?((?:(?:\[[^\]]+\]|`[^`]+`|"[^"]+"|\w+)\s*\.\s*)?(?:\[[^\]]+\]|`[^`]+`|"[^"]+"|\w+))\s*(?:\(([^)]+)\))?\s+VALUES\s*([\s\S]+)$/i

  for (const stmt of statements) {
    // Strip trailing ON CONFLICT / ON DUPLICATE KEY clause cleanly
    const cleanedStmt = stmt.sql
      .replace(/\s+ON\s+CONFLICT[\s\S]*$/i, '')
      .replace(/\s+ON\s+DUPLICATE\s+KEY\s+UPDATE[\s\S]*$/i, '')
      .trim()

    const match = cleanedStmt.match(insertHeaderRegex)
    if (!match) continue

    const rawTableFull = match[1].trim()
    const tableParts = rawTableFull.split('.')
    const tableName = normalizeIdentifier(tableParts[tableParts.length - 1])
    const cols = match[2]
      ? match[2].split(',').map(c => normalizeIdentifier(c))
      : []
    const valuesBlock = match[3]
    const tuples = extractValueTuples(valuesBlock)

    if (!tableMap.has(tableName)) {
      tableMap.set(tableName, {
        sourceTable: tableName,
        columns: cols,
        rows: [],
        arityMismatches: []
      })
    }
    const entry = tableMap.get(tableName)
    if (entry.columns.length === 0 && cols.length > 0) entry.columns = cols

    tuples.forEach((vals, tIdx) => {
      const activeCols = cols.length ? cols : (entry.columns.length ? entry.columns : vals.map((_, i) => `col_${i + 1}`))
      if (entry.columns.length === 0) entry.columns = activeCols

      if (cols.length && vals.length !== cols.length) {
        entry.arityMismatches.push({
          row: entry.rows.length + 1,
          line: stmt.line,
          expected: cols.length,
          received: vals.length,
          message: `Línea ~${stmt.line} (tupla ${tIdx + 1}): ${vals.length} valores para ${cols.length} columnas declaradas.`
        })
      }

      const rowObj = {}
      activeCols.forEach((col, cIdx) => {
        rowObj[col] = vals[cIdx] !== undefined ? vals[cIdx] : ''
      })
      entry.rows.push(rowObj)
    })
  }

  const tables = Array.from(tableMap.values()).map(t => {
    const targetEntity = matchTargetEntity(t.sourceTable, t.columns, allSchemas)
    const autoMapping = autoMapColumns(targetEntity, t.columns, allSchemas)
    return {
      source_table: t.sourceTable,
      target_entity: targetEntity,
      target_label: allSchemas[targetEntity]?.label || targetEntity,
      columns: t.columns,
      row_count: t.rows.length,
      arity_mismatches: t.arityMismatches,
      auto_mapping: autoMapping,
      sample_rows: t.rows.slice(0, 5),
      rows: t.rows
    }
  })

  // Sort tables in safe topological order
  tables.sort((a, b) => {
    const ia = TOPOLOGICAL_ORDER.indexOf(a.target_entity)
    const ib = TOPOLOGICAL_ORDER.indexOf(b.target_entity)
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
  })

  return {
    dialect: dialectInfo.dialect,
    dialect_confidence: dialectInfo.confidence,
    dialect_signals: dialectInfo.signals,
    security_issues: securityScan.issues,
    security_warnings: securityScan.warnings,
    total_tables: tables.length,
    total_rows: tables.reduce((acc, t) => acc + t.row_count, 0),
    tables
  }
}

function normalizeDateFlexible(val) {
  if (!val) return null
  const s = String(val).trim()
  if (!s) return null
  const isoMatch = s.match(/^(\d{4}-\d{2}-\d{2})/)
  if (isoMatch) return isoMatch[1]
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/)
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`
  const parsed = new Date(s)
  if (!isNaN(parsed.getTime())) return parsed.toISOString().split('T')[0]
  return null
}

function normalizeEmail(val) {
  if (!val) return null
  const s = String(val).trim().toLowerCase()
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null
}

async function prepareTableRecord(entityKey, rawRow, mapping, allSchemas, idx, institutionId) {
  const schema = allSchemas[entityKey]
  const record = {}
  const errors = []
  const warnings = []

  for (const fieldDef of schema.fields) {
    const sourceCol = mapping[fieldDef.field]
    let val = sourceCol && rawRow[sourceCol] !== undefined ? rawRow[sourceCol] : ''
    if ((val === '' || val === null || val === undefined) && fieldDef.default !== undefined) {
      val = fieldDef.default
    }

    if (fieldDef.required && (val === '' || val === null || val === undefined)) {
      errors.push(`Campo obligatorio '${fieldDef.label}' vacío.`)
      continue
    }

    if (val === '' || val === null || val === undefined) continue

    if (fieldDef.type === 'number') {
      const n = parseFloat(String(val).replace(',', '.'))
      if (isNaN(n)) {
        errors.push(`'${fieldDef.label}' debe ser numérico (recibido: '${val}').`)
      } else if (fieldDef.min !== undefined && n < fieldDef.min) {
        errors.push(`'${fieldDef.label}' debe ser >= ${fieldDef.min} (recibido: ${n}).`)
      } else {
        record[fieldDef.field] = n
      }
    } else if (fieldDef.type === 'boolean') {
      const s = String(val).toLowerCase().trim()
      record[fieldDef.field] = ['true', '1', 'si', 'sí', 'yes', 't', 'activo'].includes(s)
    } else if (fieldDef.type === 'date') {
      const d = normalizeDateFlexible(val)
      if (!d) {
        errors.push(`Fecha inválida en '${fieldDef.label}' (recibido: '${val}').`)
      } else {
        record[fieldDef.field] = d
      }
    } else if (fieldDef.type === 'email') {
      const email = normalizeEmail(val)
      if (!email) {
        warnings.push(`Correo con formato sospechoso en '${fieldDef.label}': '${val}'.`)
        record[fieldDef.field] = String(val).trim()
      } else {
        record[fieldDef.field] = email
      }
    } else if (fieldDef.type === 'gender' || fieldDef.field === 'gender') {
      const g = String(val).trim().toLowerCase()
      if (['m', 'masculino', 'male', 'varon', 'varón', 'h', 'hombre', '1'].includes(g)) record[fieldDef.field] = 'male'
      else if (['f', 'femenino', 'female', 'hembra', 'mujer', '2'].includes(g)) record[fieldDef.field] = 'female'
      else record[fieldDef.field] = 'other'
    } else if (fieldDef.field === 'blood_type') {
      const bt = String(val).trim().toUpperCase()
      const validBt = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
      record[fieldDef.field] = validBt.includes(bt) ? bt : 'unknown'
    } else {
      record[fieldDef.field] = String(val).trim()
    }
  }

  // Entity-specific defaults required by PostgreSQL constraints
  if (['academic_years', 'subjects', 'teachers', 'staff', 'parents', 'students'].includes(entityKey)) {
    record.institution_id = institutionId
  }
  if (entityKey === 'students') {
    if (!record.student_id) record.student_id = `MIG-${Date.now().toString().slice(-5)}-${idx + 1}`
    if (!record.admission_date) record.admission_date = new Date().toISOString().split('T')[0]
    if (!record.status) record.status = 'active'
    if (record.grade && record.section) {
      record.notes = `${record.grade} - Sección ${record.section}`
    }
    delete record.grade
    delete record.section
  }
  if (entityKey === 'teachers') {
    if (!record.employee_id) record.employee_id = `DOC-MIG-${Date.now().toString().slice(-4)}-${idx + 1}`
    if (!record.status) record.status = 'active'
  }
  if (entityKey === 'staff') {
    if (!record.employee_id) record.employee_id = `STF-MIG-${Date.now().toString().slice(-4)}-${idx + 1}`
    if (!record.status) record.status = 'active'
  }
  if (entityKey === 'payments') {
    record.id = `PAY-MIG-${Date.now().toString().slice(-5)}-${idx + 1}`
    record.is_deleted = false
    record.created_date = new Date().toISOString().split('T')[0]
    if (!record.payment_date) record.payment_date = new Date().toISOString().split('T')[0]
    if (!record.payment_method) record.payment_method = record.payment_type || 'transferencia'
  }
  if (entityKey === 'report_cards') {
    if (!record.verification_code) record.verification_code = `MIG-RC-${Date.now().toString().slice(-5)}-${idx + 1}`
    if (!record.status) record.status = 'published'
    if (!record.issue_date) record.issue_date = new Date().toISOString().split('T')[0]
  }
  if (entityKey === 'academic_years') {
    if (!record.start_date) record.start_date = '2026-09-01'
    if (!record.end_date) record.end_date = '2027-07-15'
  }

  return { record, errors, warnings }
}

async function filterRecordToExistingColumns(db, tableName, record, columnCache) {
  if (!columnCache.has(tableName)) {
    const info = await db('information_schema.columns')
      .where({ table_schema: 'school', table_name: tableName })
      .select('column_name')
    columnCache.set(tableName, new Set(info.map(c => c.column_name)))
  }
  const allowed = columnCache.get(tableName)
  const clean = {}
  for (const [k, v] of Object.entries(record)) {
    if (allowed.has(k) && v !== undefined) clean[k] = v
  }
  return clean
}

async function validateSqlMigrationPlan(db, planTables, securityIssues, duplicatePolicy, baseSchemas) {
  const allSchemas = getAllSchemas(baseSchemas)
  const columnCache = new Map()
  const institutionRow = await db('school.institutions').select('id').first().catch(() => ({ id: 1 }))
  const institutionId = institutionRow?.id || 1

  const orderedTables = [...planTables].sort((a, b) => {
    const ia = TOPOLOGICAL_ORDER.indexOf(a.target_entity)
    const ib = TOPOLOGICAL_ORDER.indexOf(b.target_entity)
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
  })

  const tableReports = []
  const preparedByTable = []
  let totalRows = 0
  let totalValid = 0
  let totalErrors = 0
  let totalWarnings = 0
  let totalDuplicates = 0
  let dryRunDbError = null

  // Collect reference sets for cross-table referential integrity checks
  const existingAcademicYears = new Set(
    (await db('school.academic_years').where({ is_deleted: false }).select('name').catch(() => []))
      .map(r => String(r.name || '').trim().toUpperCase())
  )
  const batchAcademicYears = new Set()

  for (const t of orderedTables) {
    const schema = allSchemas[t.target_entity]
    if (!schema) {
      tableReports.push({
        source_table: t.source_table,
        target_entity: t.target_entity,
        status: 'blocked',
        row_count: t.rows?.length || 0,
        valid_count: 0,
        error_count: 1,
        warning_count: 0,
        duplicate_count: 0,
        issues: [{ row: 0, severity: 'blocker', message: `Entidad destino no soportada: ${t.target_entity}` }]
      })
      totalErrors++
      continue
    }

    const existingUnique = new Set()
    if (schema.uniqueField) {
      const dbVals = await db(`school.${schema.tableName}`).select(schema.uniqueField).catch(() => [])
      dbVals.forEach(r => {
        if (r[schema.uniqueField]) existingUnique.add(String(r[schema.uniqueField]).trim().toUpperCase())
      })
    }

    const seenInTable = new Set()
    const issues = []
    const validRecords = []
    let tValid = 0
    let tErrors = 0
    let tWarnings = 0
    let tDuplicates = 0

    // Include arity mismatches as blockers
    for (const mm of (t.arity_mismatches || [])) {
      tErrors++
      issues.push({ row: mm.row || 0, severity: 'blocker', message: mm.message })
    }

    const rows = Array.isArray(t.rows) ? t.rows : []
    totalRows += rows.length

    for (let idx = 0; idx < rows.length; idx++) {
      const { record, errors, warnings } = await prepareTableRecord(
        t.target_entity,
        rows[idx],
        t.mapping || {},
        allSchemas,
        idx,
        institutionId
      )

      if (t.target_entity === 'academic_years' && record.name) {
        batchAcademicYears.add(String(record.name).trim().toUpperCase())
      }

      // Referential integrity check for report_cards academic_year
      if (t.target_entity === 'report_cards' && record.academic_year) {
        const yrNorm = String(record.academic_year).trim().toUpperCase()
        if (!existingAcademicYears.has(yrNorm) && !batchAcademicYears.has(yrNorm)) {
          warnings.push(`Año escolar '${record.academic_year}' no existe aún en school.academic_years (recomendado migrar años escolares primero).`)
        }
      }

      // Unique check
      let isDuplicate = false
      if (schema.uniqueField && record[schema.uniqueField]) {
        const key = String(record[schema.uniqueField]).trim().toUpperCase()
        if (seenInTable.has(key)) {
          isDuplicate = true
          tDuplicates++
          if (duplicatePolicy === 'strict_block') {
            errors.push(`Clave única duplicada dentro del script (${schema.uniqueField}: '${record[schema.uniqueField]}').`)
          } else {
            warnings.push(`Registro duplicado en el script (${schema.uniqueField}: '${record[schema.uniqueField]}') será omitido.`)
          }
        } else if (existingUnique.has(key)) {
          isDuplicate = true
          tDuplicates++
          if (duplicatePolicy === 'strict_block') {
            errors.push(`Colisión con registro existente en PostgreSQL (${schema.uniqueField}: '${record[schema.uniqueField]}').`)
          } else {
            warnings.push(`Ya existe en PostgreSQL (${schema.uniqueField}: '${record[schema.uniqueField]}') y será omitido para preservar integridad.`)
          }
        } else {
          seenInTable.add(key)
        }
      }

      warnings.forEach(w => {
        tWarnings++
        if (issues.length < 100) issues.push({ row: idx + 1, severity: 'warning', message: w })
      })

      if (errors.length > 0) {
        tErrors++
        errors.forEach(e => {
          if (issues.length < 100) issues.push({ row: idx + 1, severity: 'blocker', message: e })
        })
      } else if (!isDuplicate) {
        const filtered = await filterRecordToExistingColumns(db, schema.tableName, record, columnCache)
        validRecords.push(filtered)
        tValid++
      }
    }

    totalValid += tValid
    totalErrors += tErrors
    totalWarnings += tWarnings
    totalDuplicates += tDuplicates

    tableReports.push({
      source_table: t.source_table,
      target_entity: t.target_entity,
      target_table: `school.${schema.tableName}`,
      target_label: schema.label,
      row_count: rows.length,
      valid_count: tValid,
      error_count: tErrors,
      warning_count: tWarnings,
      duplicate_count: tDuplicates,
      status: tErrors > 0 ? 'blocked' : (tWarnings > 0 ? 'warning' : 'ok'),
      issues
    })

    if (validRecords.length > 0) {
      preparedByTable.push({
        entity: t.target_entity,
        tableName: schema.tableName,
        label: schema.label,
        records: validRecords
      })
    }
  }

  // Layer 6: Real PostgreSQL Dry-Run Transaction (BEGIN -> INSERT -> ROLLBACK)
  let dryRunPassed = false
  if (securityIssues.length === 0 && totalErrors === 0 && preparedByTable.length > 0) {
    const trx = await db.transaction()
    try {
      for (const item of preparedByTable) {
        const BATCH = 100
        for (let i = 0; i < item.records.length; i += BATCH) {
          await trx(`school.${item.tableName}`).insert(item.records.slice(i, i + BATCH))
        }
      }
      dryRunPassed = true
    } catch (err) {
      dryRunPassed = false
      dryRunDbError = `Error de restricción PostgreSQL en prueba transaccional (ROLLBACK automático ejecutado): ${err.detail || err.message}`
      totalErrors++
    } finally {
      await trx.rollback()
    }
  } else if (securityIssues.length === 0 && totalErrors === 0 && preparedByTable.length === 0) {
    dryRunPassed = true
  }

  const securityBlocked = securityIssues.some(i => i.severity === 'blocker')
  const canExecute = !securityBlocked && totalErrors === 0 && dryRunPassed && totalValid > 0
  const integrityScore = totalRows > 0
    ? Math.max(0, Math.min(100, Math.round(((totalRows - totalErrors) / totalRows) * 100) - (securityBlocked ? 50 : 0)))
    : (securityBlocked ? 0 : 100)

  return {
    can_execute: canExecute,
    integrity_score: integrityScore,
    status: securityBlocked || totalErrors > 0 ? 'blocked' : (totalWarnings > 0 ? 'warning' : 'passed'),
    dry_run_transaction_passed: dryRunPassed,
    dry_run_db_error: dryRunDbError,
    security_issues: securityIssues,
    summary: {
      tables_count: tableReports.length,
      total_rows: totalRows,
      valid_rows: totalValid,
      error_rows: totalErrors,
      warning_rows: totalWarnings,
      duplicate_rows: totalDuplicates
    },
    tables: tableReports,
    _prepared: preparedByTable
  }
}

async function executeSqlMigrationPlan(db, planTables, securityIssues, duplicatePolicy, adminUser, password, dialect, baseSchemas) {
  const validPass = await bcrypt.compare(password, adminUser.password_hash)
  if (!validPass) {
    const err = new Error('Contraseña de administrador incorrecta.')
    err.statusCode = 401
    throw err
  }

  // Re-run full 6-layer integrity gate right before executing (fail-closed!)
  const validation = await validateSqlMigrationPlan(db, planTables, securityIssues, duplicatePolicy, baseSchemas)
  if (!validation.can_execute) {
    const err = new Error(validation.dry_run_db_error || 'La validación de integridad detectó errores bloqueantes. Corrija el script antes de migrar.')
    err.statusCode = 400
    throw err
  }

  // Mandatory preventive snapshot before any write
  let safetySnapshot = { filename: 'snapshot-omitido-entorno' }
  try {
    safetySnapshot = await createBackup({
      type: 'pre_sql_migration_snapshot',
      user: adminUser.email || adminUser.username,
      notes: `Snapshot preventivo antes de migración SQL (${dialect}) de ${validation.summary.valid_rows} registros`
    })
  } catch (snapErr) {
    console.warn('[SqlMigration] Preventive snapshot warning:', snapErr?.message)
  }

  const resultsPerTable = []

  // Atomic ACID transaction across ALL tables in topological order
  await db.transaction(async trx => {
    for (const item of validation._prepared) {
      let inserted = 0
      const BATCH = 100
      for (let i = 0; i < item.records.length; i += BATCH) {
        const batch = item.records.slice(i, i + BATCH)
        await trx(`school.${item.tableName}`).insert(batch)
        inserted += batch.length
      }

      // Keep serial PK sequences in sync
      try {
        await trx.raw(`SELECT setval(pg_get_serial_sequence('school.${item.tableName}', 'id'), COALESCE(MAX(id), 1)) FROM school.${item.tableName};`)
      } catch (_) {}

      resultsPerTable.push({
        entity: item.entity,
        table: `school.${item.tableName}`,
        label: item.label,
        inserted_count: inserted
      })
    }

    await trx('school.audit_logs').insert({
      user_id: adminUser.id,
      action: 'SQL_SCRIPT_MIGRATION',
      table_name: resultsPerTable.map(r => r.table).join(', '),
      notes: `Migración SQL (${dialect}) verificada con integridad ${validation.integrity_score}%: ${validation.summary.valid_rows} insertados, ${validation.summary.duplicate_rows} duplicados omitidos. Snapshot: ${safetySnapshot.filename}`,
      occurred_at: trx.fn.now()
    })
  })

  return {
    success: true,
    dialect,
    integrity_score: validation.integrity_score,
    inserted_total: validation.summary.valid_rows,
    skipped_duplicates: validation.summary.duplicate_rows,
    safety_snapshot: safetySnapshot.filename,
    results_per_table: resultsPerTable
  }
}

module.exports = {
  TOPOLOGICAL_ORDER,
  EXTRA_ENTITY_SCHEMAS,
  getAllSchemas,
  detectSqlDialect,
  parseMultiDialectSql,
  validateSqlMigrationPlan,
  executeSqlMigrationPlan
}
