const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const os = require('os')
const UPLOADS_DIR = (process.env.VERCEL || process.env.AMPLIFY_APP_NAME)
  ? path.join(os.tmpdir(), 'uploads/avatars')
  : path.join(__dirname, '../../public/uploads/avatars')

// Asegurar que el directorio de almacenamiento existe
try {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true })
  }
} catch (e) {
  // Ignorado en sistemas de archivos de solo lectura como AWS Lambda / Vercel
}

module.exports = function (app) {
  // Endpoint de subida de avatar/fotos de perfil (requiere autenticación)
  app.post('/uploads/avatar', async (req, res) => {
    try {
      const authHeader = req.headers['authorization']
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Autenticación requerida para subir imágenes.' })
      }
      const token = authHeader.split(' ')[1]
      let authPayload
      try {
        authPayload = await app.service('authentication').verifyAccessToken(token)
      } catch (err) {
        return res.status(401).json({ error: 'Token inválido o expirado.' })
      }

      if (authPayload.session_id) {
        const db = app.get('knexClient')
        const session = await db('school.user_sessions')
          .where({ token: authPayload.session_id, user_id: authPayload.sub, is_active: true })
          .andWhere('expires_at', '>', db.fn.now())
          .first()
        if (!session) {
          return res.status(401).json({ error: 'Sesión caducada o invalidada.' })
        }
      }

      const { image, filename: clientFilename } = req.body

      if (!image) {
        return res.status(400).json({ error: 'No se recibió ninguna imagen para procesar.' })
      }

      // Validar formato Data-URI (base64)
      const matches = image.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/)
      if (!matches || matches.length !== 3) {
        return res.status(400).json({ error: 'Formato de imagen inválido. Debe ser una imagen Base64 válida.' })
      }

      const mimeType = matches[1].toLowerCase()
      const base64Data = matches[2]
      const buffer = Buffer.from(base64Data, 'base64')

      // Validar tipos MIME permitidos
      const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
      if (!allowedMimes.includes(mimeType)) {
        return res.status(400).json({
          error: 'Tipo de archivo no permitido. Solo se aceptan formatos JPEG, PNG y WEBP.'
        })
      }

      // Validar tamaño máximo permitido: 3MB (3 * 1024 * 1024 bytes)
      const MAX_SIZE = 3 * 1024 * 1024
      if (buffer.length > MAX_SIZE) {
        return res.status(400).json({
          error: `El archivo supera el límite máximo permitido de 3MB (tamaño recibido: ${(buffer.length / (1024 * 1024)).toFixed(2)}MB).`
        })
      }

      // Determinar extensión segura
      let ext = 'jpg'
      if (mimeType.includes('png')) ext = 'png'
      else if (mimeType.includes('webp')) ext = 'webp'

      // Generar nombre de archivo único
      const uniqueName = `avatar_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`
      const filePath = path.join(UPLOADS_DIR, uniqueName)

      // En entornos serverless/cloud (AWS Amplify / Vercel) /tmp es efímero:
      // devolvemos el Data-URI validado para persistirlo en PostgreSQL sin perder la foto.
      const isEphemeralFs = Boolean(process.env.VERCEL || process.env.AMPLIFY_APP_NAME || process.env.NODE_ENV === 'production')
      if (isEphemeralFs) {
        return res.status(200).json({
          success: true,
          url: image,
          filename: `avatar_${Date.now()}.${ext}`,
          size: buffer.length,
          mimeType,
          storage: 'inline'
        })
      }

      // Escribir archivo al disco (solo desarrollo local persistente)
      await fs.promises.writeFile(filePath, buffer)

      const relativeUrl = `/uploads/avatars/${uniqueName}`
      return res.status(200).json({
        success: true,
        url: relativeUrl,
        filename: uniqueName,
        size: buffer.length,
        mimeType,
        storage: 'local'
      })
    } catch (err) {
      console.error('[Uploads Error]:', err)
      return res.status(500).json({ error: 'Error interno al guardar la imagen.' })
    }
  })
}
