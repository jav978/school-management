const { authenticateHook, restrictToRoles } = require('../hooks/auth')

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
  app.use('audit-logs', new AuditLogsService(app))
  app.service('audit-logs').hooks({
    before: {
      all: [authenticateHook, restrictToRoles('admin', 'control_estudio', 'coordinator')]
    }
  })
}
