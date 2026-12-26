/**
 * PostgreSQL & Runtime Exception Translator + Global Sanitized Error Handler.
 * Translates PostgreSQL error codes (unique, FK, not-null, check, syntax, timeout)
 * into clean, user-friendly Spanish messages without leaking SQL or stack traces.
 */
function translateError(err) {
  if (!err) {
    return { status: 500, name: 'GeneralError', className: 'general-error', message: 'Error interno inesperado.' }
  }

  const pgCode = String(err.code || err.original?.code || err.data?.code || '')
  const rawMsg = String(err.message || '')
  const detail = String(err.detail || err.original?.detail || '')

  // 1. PostgreSQL integrity & validation errors
  if (pgCode === '23505') {
    let fieldHint = ''
    if (/email/i.test(detail) || /email/i.test(rawMsg)) fieldHint = ' (correo electrónico duplicado)'
    else if (/national_id|cedula/i.test(detail) || /national_id/i.test(rawMsg)) fieldHint = ' (cédula o documento duplicado)'
    else if (/student_id/i.test(detail)) fieldHint = ' (código de matrícula duplicado)'
    else if (/reference_number/i.test(detail)) fieldHint = ' (número de referencia de pago duplicado)'
    else if (/code/i.test(detail)) fieldHint = ' (código institucional duplicado)'
    return {
      status: 409,
      name: 'Conflict',
      className: 'conflict',
      message: `Ya existe un registro con ese dato único${fieldHint}. Verifique la información antes de guardar.`
    }
  }

  if (pgCode === '23503') {
    return {
      status: 409,
      name: 'Conflict',
      className: 'conflict',
      message: 'No se pudo completar la operación porque el registro hace referencia a otro dato vinculado o inexistente.'
    }
  }

  if (pgCode === '23502') {
    const col = err.column || err.original?.column || ''
    return {
      status: 400,
      name: 'BadRequest',
      className: 'bad-request',
      message: col
        ? `Falta completar un campo obligatorio (${col}).`
        : 'Faltan campos obligatorios para guardar el registro.'
    }
  }

  if (pgCode === '22P02') {
    return {
      status: 400,
      name: 'BadRequest',
      className: 'bad-request',
      message: 'Formato de dato inválido (verifique números, fechas o identificadores seleccionados).'
    }
  }

  if (pgCode === '22001') {
    return {
      status: 400,
      name: 'BadRequest',
      className: 'bad-request',
      message: 'Uno de los textos ingresados supera la longitud máxima permitida.'
    }
  }

  if (pgCode === '23514') {
    return {
      status: 400,
      name: 'BadRequest',
      className: 'bad-request',
      message: 'Uno de los valores ingresados no cumple con las reglas permitidas del sistema.'
    }
  }

  if (pgCode === '40P01' || pgCode === '40001') {
    return {
      status: 503,
      name: 'Unavailable',
      className: 'unavailable',
      message: 'Conflicto temporal de concurrencia en la base de datos. Intente guardar nuevamente.'
    }
  }

  if (['57P01', '57P02', '57P03', '08006', '08001', 'ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET'].includes(pgCode)) {
    return {
      status: 503,
      name: 'Unavailable',
      className: 'unavailable',
      message: 'Servicio de base de datos temporalmente ocupado. Su sesión sigue activa; reintente en unos segundos.'
    }
  }

  // 2. Feathers / HTTP errors (400..499)
  const numericStatus = Number(err.status || err.statusCode || (Number.isInteger(err.code) ? err.code : 500))
  const validStatus = numericStatus >= 400 && numericStatus < 600 ? numericStatus : 500

  let safeMessage = rawMsg || 'Ocurrió un error inesperado al procesar la solicitud.'

  // Mask raw SQL / Knex internals regardless of status code (including 400/404 from Knex adapters)
  if (/invalid input syntax for type/i.test(safeMessage)) {
    return {
      status: 400,
      name: 'BadRequest',
      className: 'bad-request',
      message: 'Identificador o formato de dato inválido. Verifique los valores enviados.'
    }
  }
  if (/knex|select\s+["'`\w.*]+\s+from\s+|insert\s+into\s+|update\s+["']?school|delete\s+from\s+|relation\s+"|syntax error at or near|column\s+"[^"]+"\s+does not exist|violates\s+/i.test(safeMessage)) {
    safeMessage = 'Error de validación o integridad en los datos. La operación fue cancelada de forma segura sin afectar el sistema.'
  }

  return {
    status: validStatus,
    name: err.name || (validStatus >= 500 ? 'GeneralError' : 'BadRequest'),
    className: err.className || 'general-error',
    message: safeMessage,
    errors: err.errors || undefined,
    data: err.data && typeof err.data === 'object' && !err.data.sql ? err.data : undefined
  }
}

function expressErrorHandler(app) {
  return function (err, req, res, next) {
    if (res.headersSent) return next(err)

    const isProduction = process.env.NODE_ENV === 'production'
    const translated = translateError(err)
    const errorId = `ERR-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 1000)}`

    console.error(`[${new Date().toISOString()}] [${errorId}] ${req.method} ${req.url} -> ${translated.status}:`, {
      pgCode: err.code || err.original?.code,
      message: err.message,
      stack: isProduction ? undefined : err.stack
    })

    return res.status(translated.status).json({
      name: translated.name,
      message: translated.message,
      code: translated.status,
      className: translated.className,
      error_id: errorId,
      ...(translated.errors ? { errors: translated.errors } : {}),
      ...(translated.data ? { data: translated.data } : {}),
      timestamp: new Date().toISOString()
    })
  }
}

expressErrorHandler.translateError = translateError
module.exports = expressErrorHandler
