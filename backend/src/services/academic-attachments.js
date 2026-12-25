const { BadRequest, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

const MAX_BYTES = 5 * 1024 * 1024 // 5 MB persistent Postgres cap
const ALLOWED_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/png',
  'image/jpeg',
  'image/webp',
  'video/webm',
  'video/mp4'
])

class AcademicAttachmentsService {
  constructor(db) {
    this.db = db
  }

  async find(params) {
    const query = params?.query || {}
    let q = this.db('school.academic_attachments')
      .where({ is_deleted: false })
      .select('id', 'entity_type', 'entity_id', 'file_name', 'mime_type', 'file_size', 'external_url', 'uploaded_by', 'created_at')

    if (query.entity_type) q = q.where('entity_type', query.entity_type)
    if (query.entity_id) q = q.where('entity_id', Number(query.entity_id))

    const data = await q.orderBy('created_at', 'desc')
    return { total: data.length, data }
  }

  async get(id) {
    const row = await this.db('school.academic_attachments')
      .where({ id: Number(id), is_deleted: false })
      .select('id', 'entity_type', 'entity_id', 'file_name', 'mime_type', 'file_size', 'external_url', 'uploaded_by', 'created_at')
      .first()
    if (!row) throw new NotFound('Archivo adjunto no encontrado')
    return row
  }

  async create(data, params) {
    const entityType = String(data.entity_type || '').trim()
    const fileName = String(data.file_name || 'documento').trim().slice(0, 250)
    const mimeType = String(data.mime_type || 'application/octet-stream').trim().toLowerCase()
    const externalUrl = String(data.external_url || '').trim() || null
    let rawBase64 = String(data.content_base64 || '').trim()

    if (!entityType) throw new BadRequest('entity_type es obligatorio')
    if (!rawBase64 && !externalUrl) {
      throw new BadRequest('Debe adjuntar un archivo o proporcionar un enlace externo.')
    }

    let fileSize = 0
    if (rawBase64) {
      const commaIdx = rawBase64.indexOf(',')
      if (commaIdx !== -1 && rawBase64.startsWith('data:')) {
        rawBase64 = rawBase64.slice(commaIdx + 1)
      }
      if (!ALLOWED_MIMES.has(mimeType)) {
        throw new BadRequest(`Tipo de archivo no permitido (${mimeType}). Use PDF, Word, Excel, imagen o video MP4/WebM.`)
      }
      fileSize = Buffer.byteLength(rawBase64, 'base64')
      if (fileSize > MAX_BYTES) {
        throw new BadRequest('El archivo supera el límite de 5 MB. Para videos largos usa un enlace de YouTube o Google Drive.')
      }
    }

    const [created] = await this.db('school.academic_attachments')
      .insert({
        entity_type: entityType,
        entity_id: data.entity_id ? Number(data.entity_id) : null,
        file_name: fileName,
        mime_type: mimeType,
        file_size: fileSize,
        content_base64: rawBase64 || null,
        external_url: externalUrl,
        uploaded_by: params?.user?.id || null
      })
      .returning(['id', 'entity_type', 'entity_id', 'file_name', 'mime_type', 'file_size', 'external_url', 'uploaded_by', 'created_at'])

    return created
  }

  async remove(id) {
    const [removed] = await this.db('school.academic_attachments')
      .where({ id: Number(id) })
      .update({ is_deleted: true })
      .returning(['id', 'file_name'])
    if (!removed) throw new NotFound('Archivo adjunto no encontrado')
    return removed
  }
}

module.exports = function (app) {
  const db = app.get('knexClient')
  app.use('academic-attachments', new AcademicAttachmentsService(db))

  app.service('academic-attachments').hooks({
    before: {
      all: [authenticateHook],
      create: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher', 'student')],
      remove: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')]
    }
  })

  // Direct binary download route with Bearer or query token verification
  app.get('/academic-attachments/:id/download', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || ''
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : (req.query.token || '')
      if (!token) return res.status(401).json({ message: 'Autenticación requerida' })
      await app.service('authentication').verifyAccessToken(String(token))

      const row = await db('school.academic_attachments')
        .where({ id: Number(req.params.id), is_deleted: false })
        .first()
      if (!row) return res.status(404).json({ message: 'Archivo no encontrado' })

      if (row.external_url && !row.content_base64) {
        return res.redirect(row.external_url)
      }
      if (!row.content_base64) {
        return res.status(404).json({ message: 'Contenido de archivo vacío' })
      }

      const buf = Buffer.from(row.content_base64, 'base64')
      res.setHeader('Content-Type', row.mime_type || 'application/octet-stream')
      res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(row.file_name || 'archivo')}"`)
      res.setHeader('Content-Length', String(buf.length))
      return res.send(buf)
    } catch (err) {
      return res.status(401).json({ message: 'Token inválido o error al descargar archivo' })
    }
  })
}
