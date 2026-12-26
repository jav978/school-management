const { BadRequest, Forbidden, NotAuthenticated, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToAdmin } = require('../hooks/auth')
const cache = require('../cache')

const RESTORABLE_TABLES = {
  students: { statusCol: 'status', activeVal: 'active', labelCols: ['first_name', 'last_name', 'student_id'] },
  parents: { statusCol: 'status', activeVal: 'active', labelCols: ['first_name', 'last_name', 'email_primary'] },
  teachers: { statusCol: 'status', activeVal: 'active', labelCols: ['first_name', 'last_name', 'email_personal'] },
  staff: { statusCol: 'status', activeVal: 'active', labelCols: ['first_name', 'last_name', 'position'] },
  users: { statusCol: 'status', activeVal: 'active', activeFlag: 'is_active', labelCols: ['email', 'username', 'role'] },
  subjects: { activeFlag: 'is_active', labelCols: ['code', 'name'] },
  classes: { activeFlag: 'is_active', labelCols: ['name', 'section'] },
  schedules: { activeFlag: 'is_active', labelCols: ['day_of_week', 'start_time', 'grade'] },
  supply_lists: { activeFlag: 'is_published', labelCols: ['title', 'grade_name'] },
  help_videos: { activeFlag: 'is_active', labelCols: ['title', 'module_key'] },
  announcements: { activeFlag: 'is_published', labelCols: ['title'] },
  events: { labelCols: ['title'] },
  payments: { statusCol: 'status', activeVal: 'pendiente', labelCols: ['id', 'reference_number', 'payer_first_name'] },
  disciplinary_incidents: { labelCols: ['title', 'incident_type'] },
  academic_plannings: { labelCols: ['period', 'grade'] }
}

async function verifyAdminBearer(app, req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
  if (!token) throw new NotAuthenticated('Autenticación requerida')
  const payload = await app.service('authentication').verifyAccessToken(token)
  if (!payload?.sub) throw new NotAuthenticated('Token inválido')
  const db = app.get('knexClient')
  const user = await db('school.users').where({ id: payload.sub, is_active: true, is_deleted: false }).first()
  if (!user || user.role !== 'admin') {
    throw new Forbidden('Solo el Superusuario (Administrador) puede consultar o reactivar registros deshabilitados.')
  }
  return user
}

class AuditLogsService {
  constructor(app) {
    this.app = app
  }

  async find(params) {
    const db = this.app.get('knexClient')
    const query = { ...params?.query }
    const limit = Math.min(Math.max(parseInt(query.$limit || '25', 10) || 25, 1), 100)
    const skip = Math.max(parseInt(query.$skip || '0', 10) || 0, 0)

    let q = db('school.audit_logs as al')
      .leftJoin('school.users as u', 'u.id', 'al.user_id')
      .select(
        'al.*',
        'u.username as user_username',
        'u.email as user_email',
        'u.role as user_role'
      )

    if (query.table_name) q = q.where('al.table_name', query.table_name)
    if (query.action) q = q.where('al.action', query.action)
    if (query.user_id) q = q.where('al.user_id', query.user_id)
    if (query.search) {
      const term = `%${String(query.search).trim()}%`
      q = q.where(function () {
        this.whereILike('al.notes', term)
          .orWhereILike('al.table_name', term)
          .orWhereILike('al.action', term)
          .orWhereILike('u.email', term)
      })
    }

    const totalRow = await q.clone().clearSelect().count('al.id as cnt').first()
    const total = parseInt(totalRow?.cnt || '0', 10)
    const data = await q.orderBy('al.occurred_at', 'desc').limit(limit).offset(skip)

    return { total, limit, skip, data }
  }
}

module.exports = function (app) {
  // Admin-only inspection of logically disabled records (never hard-deleted)
  app.get('/disabled-records', async (req, res) => {
    try {
      await verifyAdminBearer(app, req)
      const table = String(req.query.table || 'students').trim().toLowerCase()
      const spec = RESTORABLE_TABLES[table]
      if (!spec) {
        return res.status(400).json({ error: `Tabla no auditable: ${table}`, allowed_tables: Object.keys(RESTORABLE_TABLES) })
      }
      const db = app.get('knexClient')
      const rows = await db(`school.${table}`)
        .where({ is_deleted: true })
        .orderBy('deleted_at', 'desc')
        .limit(100)
      return res.json({ table, total: rows.length, data: rows })
    } catch (err) {
      const code = Number(err.code) >= 400 && Number(err.code) < 600 ? Number(err.code) : 500
      return res.status(code).json({ error: err.message || 'Error consultando registros deshabilitados' })
    }
  })

  // Admin-only reactivation of a previously disabled record with immutable audit record
  app.post('/disabled-records/restore', async (req, res) => {
    try {
      const adminUser = await verifyAdminBearer(app, req)
      const table = String(req.body?.table || '').trim().toLowerCase()
      const recordId = req.body?.id
      const spec = RESTORABLE_TABLES[table]
      if (!spec || recordId === undefined || recordId === null || recordId === '') {
        throw new BadRequest('Debe indicar una tabla válida y el identificador (id) del registro a reactivar.')
      }

      const db = app.get('knexClient')
      const existing = await db(`school.${table}`).where({ id: recordId, is_deleted: true }).first()
      if (!existing) {
        throw new NotFound(`Registro deshabilitado #${recordId} no encontrado en ${table}.`)
      }

      const updatePayload = {
        is_deleted: false,
        deleted_at: null,
        updated_at: db.fn.now()
      }
      if (spec.statusCol) updatePayload[spec.statusCol] = spec.activeVal
      if (spec.activeFlag) updatePayload[spec.activeFlag] = true

      const [restored] = await db(`school.${table}`)
        .where({ id: recordId })
        .update(updatePayload)
        .returning('*')

      await db('school.audit_logs').insert({
        user_id: adminUser.id,
        action: 'RESTORE',
        table_name: table,
        record_id: Number.isInteger(Number(recordId)) ? Number(recordId) : null,
        old_values: JSON.stringify({ is_deleted: true, status: existing.status }),
        new_values: JSON.stringify({ is_deleted: false, status: restored?.status || spec.activeVal }),
        notes: `Superusuario ${adminUser.email} reactivó registro deshabilitado en ${table} (#${recordId})`,
        occurred_at: db.fn.now()
      })

      await cache.invalidateAll()

      return res.json({
        success: true,
        table,
        record: restored,
        message: `Registro #${recordId} reactivado correctamente.`
      })
    } catch (err) {
      const code = Number(err.code) >= 400 && Number(err.code) < 600 ? Number(err.code) : 500
      return res.status(code).json({ error: err.message || 'No se pudo reactivar el registro' })
    }
  })

  app.use('audit-logs', new AuditLogsService(app))
  app.service('audit-logs').hooks({
    before: {
      all: [authenticateHook, restrictToAdmin]
    }
  })
}
