const { KnexService } = require('@feathersjs/knex')
const { BadRequest, Forbidden } = require('@feathersjs/errors')
const { authenticateHook, restrictToAdmin, restrictToRoles } = require('../hooks/auth')
const { capturePreviousState, recordAuditLog } = require('../hooks/audit')
const { scopeToOwnedStudents, verifyOwnedStudentResult } = require('../hooks/ownership')
const { getTeacherCapabilities } = require('../lib/teacher-scope')

const VALID_BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown']
const VALID_GENDERS = ['male', 'female', 'other']
const VALID_EMERGENCY_RELS = ['Madre', 'Padre', 'Representante', 'Abuelo/a', 'Tío/a', 'Tutor Legal', 'Otro']
const NAME_REGEX = /^[A-Za-zÁÉÍÓÚáéíóúÜüÑñ\s'.-]+$/
const STUDENT_ID_REGEX = /^[A-Z0-9-]{3,32}$/
const NATIONAL_ID_REGEX = /^([VEP]-?)?[0-9]{5,15}$/i
const PHONE_DIGITS_REGEX = /^[0-9]{10,15}$/
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function normalizePhoneDigits(val) {
  if (val === undefined || val === null) return null
  const digits = String(val).replace(/\D/g, '')
  return digits.length > 0 ? digits : null
}

function normalizeDateIso(val) {
  if (!val) return null
  const str = String(val).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/)
  if (match) return match[1]
  const parsed = new Date(str)
  if (isNaN(parsed.getTime())) return null
  return parsed.toISOString().slice(0, 10)
}

function validateDobRange(isoDate) {
  if (!isoDate) return 'La fecha de nacimiento es obligatoria.'
  const parts = isoDate.split('-').map(Number)
  if (parts.length !== 3 || parts.some(isNaN)) return 'Formato de fecha de nacimiento inválido.'
  const dob = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]))
  const now = new Date()
  if (dob.getTime() > now.getTime()) return 'La fecha de nacimiento no puede ser futura.'
  const ageYears = now.getUTCFullYear() - parts[0] - (
    (now.getUTCMonth() + 1 < parts[1] || (now.getUTCMonth() + 1 === parts[1] && now.getUTCDate() < parts[2])) ? 1 : 0
  )
  if (ageYears < 2 || ageYears > 25) {
    return 'La edad del estudiante debe estar comprendida entre 2 y 25 años.'
  }
  return null
}

const ALLOWED_STUDENT_COLUMNS = new Set([
  'id', 'uuid', 'user_id', 'institution_id', 'student_id',
  'first_name', 'middle_name', 'last_name', 'date_of_birth',
  'gender', 'blood_type', 'nationality', 'national_id',
  'photo_url', 'email_personal', 'phone_mobile',
  'address_line1', 'address_line2', 'city_id', 'state_id', 'country_id',
  'postal_code', 'admission_date', 'graduation_date', 'expected_graduation',
  'current_class_id', 'current_grade_id', 'medical_conditions',
  'allergies', 'medications', 'special_needs', 'disability_info',
  'doctor_name', 'doctor_phone', 'insurance_provider', 'insurance_policy_no',
  'emergency_contact_name', 'emergency_contact_phone', 'emergency_contact_rel',
  'religion', 'ethnicity', 'first_language', 'transport_route',
  'scholarship', 'scholarship_details', 'notes', 'status',
  'created_at', 'created_by', 'updated_at', 'updated_by',
  'deleted_at', 'deleted_by', 'is_deleted', 'version',
  'ip_address', 'user_agent', 'photo_history', 'socioeconomic_data',
  'authorized_pickup', 'medical_data'
])

class StudentsService extends KnexService {
  async find(params) {
    const query = { ...params?.query }
    if (query.is_deleted === undefined) {
      query.is_deleted = false
    }
    if (query.$limit !== undefined) {
      const parsedLimit = parseInt(query.$limit, 10)
      if (!isNaN(parsedLimit) && parsedLimit > 0) query.$limit = Math.min(parsedLimit, 500)
    }
    if (query.$skip !== undefined) {
      const parsedSkip = parseInt(query.$skip, 10)
      if (!isNaN(parsedSkip) && parsedSkip >= 0) query.$skip = parsedSkip
    }
    const user = params?.user
    if (user?.role === 'teacher') {
      const db = this.getModel(params)
      const caps = await getTeacherCapabilities(db, user)
      const allowedClasses = (caps.assigned_class_ids || []).map(Number).filter(n => !isNaN(n))
      if (allowedClasses.length === 0) {
        return { total: 0, limit: 100, skip: 0, data: [] }
      }
      if (query.current_class_id !== undefined) {
        if (typeof query.current_class_id === 'object' && query.current_class_id !== null) {
          // Prevent operator bypass ($ne, $nin, $gt, arbitrary $in) by intersecting with allowedClasses
          const reqArr = Array.isArray(query.current_class_id.$in)
            ? query.current_class_id.$in.map(Number).filter(id => allowedClasses.includes(id))
            : allowedClasses
          if (reqArr.length === 0) return { total: 0, limit: 100, skip: 0, data: [] }
          query.current_class_id = { $in: reqArr }
        } else {
          const reqClass = Number(query.current_class_id)
          if (!allowedClasses.includes(reqClass)) {
            return { total: 0, limit: 100, skip: 0, data: [] }
          }
          query.current_class_id = reqClass
        }
      } else {
        query.current_class_id = { $in: allowedClasses }
      }
    }
    return super.find({ ...params, query })
  }

  async _resolveClassAndGradeIds(db, gradeName, section = 'U') {
    if (!db || !gradeName) return {}
    const normalizedGrade = String(gradeName).trim()
    const normalizedSection = String(section || 'U').trim().toUpperCase()
    const gradeRow = await db('school.grades')
      .whereRaw('LOWER(name) = ?', [normalizedGrade.toLowerCase()])
      .andWhere('is_deleted', false)
      .first()
    if (!gradeRow) return {}
    let classRow = await db('school.classes')
      .where({ grade_id: gradeRow.id, section: normalizedSection, is_deleted: false })
      .first()
    if (!classRow) {
      classRow = await db('school.classes')
        .where({ grade_id: gradeRow.id, is_deleted: false })
        .orderBy('id', 'asc')
        .first()
    }
    return {
      current_grade_id: Number(gradeRow.id),
      current_class_id: classRow ? Number(classRow.id) : null
    }
  }

  async get(id, params) {
    const student = await super.get(id, params)
    const user = params?.user
    if (user?.role === 'teacher' && student) {
      const db = this.getModel(params)
      const caps = await getTeacherCapabilities(db, user)
      if (!caps.assigned_class_ids.includes(Number(student.current_class_id))) {
        throw new Forbidden('Solo puede consultar estudiantes de sus secciones asignadas.')
      }
    }
    return student
  }

  _sanitizeStudentData(data, isCreate = false) {
    const clean = { ...data }

    // Detect lightweight status-only patch (soft-disable / reactivate)
    const dataKeys = Object.keys(clean).filter(k => clean[k] !== undefined)
    const isStatusOnlyPatch = !isCreate && dataKeys.length > 0 && dataKeys.every(k => ['status', 'is_deleted', 'deleted_at', 'deleted_by', 'updated_at', 'updated_by'].includes(k))

    // Remove client-generated temporary ID on create
    if (isCreate) {
      delete clean.id
    }

    if (clean.first_name !== undefined) {
      clean.first_name = String(clean.first_name || '').trim()
      if (!clean.first_name || clean.first_name.length < 2) {
        throw new BadRequest('El primer nombre del estudiante es obligatorio (mínimo 2 caracteres).')
      }
      if (!NAME_REGEX.test(clean.first_name)) {
        throw new BadRequest('El primer nombre solo puede contener letras y espacios (no números ni símbolos).')
      }
    }
    if (clean.middle_name !== undefined && clean.middle_name !== null && String(clean.middle_name).trim() !== '') {
      clean.middle_name = String(clean.middle_name).trim()
      if (!NAME_REGEX.test(clean.middle_name)) {
        throw new BadRequest('El segundo nombre solo puede contener letras y espacios.')
      }
    }
    if (clean.last_name !== undefined) {
      clean.last_name = String(clean.last_name || '').trim()
      if (!clean.last_name || clean.last_name.length < 2) {
        throw new BadRequest('El apellido del estudiante es obligatorio (mínimo 2 caracteres).')
      }
      if (!NAME_REGEX.test(clean.last_name)) {
        throw new BadRequest('Los apellidos solo pueden contener letras y espacios (no números ni símbolos).')
      }
    }

    if (isCreate) {
      if (!clean.first_name) throw new BadRequest('El primer nombre del estudiante es obligatorio.')
      if (!clean.last_name) throw new BadRequest('Los apellidos del estudiante son obligatorios.')
      clean.institution_id = clean.institution_id || 1
      if (!clean.student_id) {
        clean.student_id = `SL-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
      } else {
        clean.student_id = String(clean.student_id).trim().toUpperCase()
      }
    } else if (clean.student_id !== undefined) {
      clean.student_id = String(clean.student_id).trim().toUpperCase()
    }

    if (clean.student_id !== undefined && !isStatusOnlyPatch) {
      if (!clean.student_id || !STUDENT_ID_REGEX.test(clean.student_id)) {
        throw new BadRequest('La Matrícula ID solo acepta letras, números y guiones (3 a 32 caracteres).')
      }
    }

    // Validate national_id (numeric digits or V-/E-/P- prefix + digits)
    if (clean.national_id !== undefined && clean.national_id !== null && String(clean.national_id).trim() !== '') {
      const normalizedCid = String(clean.national_id).trim().replace(/[.\s]/g, '').toUpperCase()
      if (!NATIONAL_ID_REGEX.test(normalizedCid)) {
        throw new BadRequest('La Cédula / Cédula Escolar debe contener solo dígitos (opcionalmente prefijo V-, E- o P-).')
      }
      clean.national_id = normalizedCid
    }

    // Validate Date of Birth (required on create or when provided in dossier edit)
    if (clean.date_of_birth !== undefined || isCreate) {
      if (clean.date_of_birth === '' || clean.date_of_birth === null || clean.date_of_birth === undefined) {
        if (!isStatusOnlyPatch && (isCreate || clean.date_of_birth !== undefined)) {
          throw new BadRequest('La fecha de nacimiento es obligatoria.')
        }
      } else {
        const dobIso = normalizeDateIso(clean.date_of_birth)
        const dobErr = validateDobRange(dobIso)
        if (dobErr) throw new BadRequest(dobErr)
        clean.date_of_birth = dobIso
      }
    }

    // Normalize admission_date
    if (clean.admission_date !== undefined && clean.admission_date !== null && clean.admission_date !== '') {
      const admIso = normalizeDateIso(clean.admission_date)
      if (!admIso) throw new BadRequest('Formato de fecha de inscripción inválido.')
      clean.admission_date = admIso
    }

    // Validate Gender (required on full form)
    if (clean.gender !== undefined || isCreate) {
      const g = String(clean.gender || '').trim().toLowerCase()
      if (!isStatusOnlyPatch) {
        if (!g || !VALID_GENDERS.includes(g)) {
          throw new BadRequest('Debe seleccionar el sexo del estudiante (Masculino o Femenino).')
        }
        clean.gender = g
      }
    }

    // Validate numeric phone fields
    const phoneFields = [
      { key: 'phone_mobile', label: 'Teléfono móvil', required: false },
      { key: 'doctor_phone', label: 'Teléfono del médico', required: false },
      { key: 'emergency_contact_phone', label: 'Teléfono de emergencia', required: !isStatusOnlyPatch && (isCreate || clean.emergency_contact_phone !== undefined) }
    ]
    for (const pf of phoneFields) {
      if (clean[pf.key] !== undefined) {
        const raw = clean[pf.key]
        if (raw === null || String(raw).trim() === '') {
          if (pf.required) {
            throw new BadRequest(`El ${pf.label} es obligatorio.`)
          }
          clean[pf.key] = null
        } else {
          // Reject alphabetical letters explicitly
          if (/[A-Za-z]/.test(String(raw))) {
            throw new BadRequest(`El ${pf.label} solo admite datos numéricos.`)
          }
          const digits = normalizePhoneDigits(raw)
          if (!digits || !PHONE_DIGITS_REGEX.test(digits)) {
            throw new BadRequest(`El ${pf.label} debe contener entre 10 y 15 dígitos numéricos (ej: 04141234567).`)
          }
          clean[pf.key] = digits
        }
      } else if (pf.required) {
        throw new BadRequest(`El ${pf.label} es obligatorio.`)
      }
    }

    // Validate email_personal if provided
    if (clean.email_personal !== undefined && clean.email_personal !== null && String(clean.email_personal).trim() !== '') {
      const em = String(clean.email_personal).trim().toLowerCase()
      if (!EMAIL_REGEX.test(em)) {
        throw new BadRequest('El correo electrónico personal no tiene un formato válido.')
      }
      clean.email_personal = em
    }

    // Validate Emergency Contact Name & Relationship (required on full create/edit)
    if (!isStatusOnlyPatch && (isCreate || clean.emergency_contact_name !== undefined)) {
      const eName = String(clean.emergency_contact_name || '').trim()
      if (!eName || eName.length < 3) {
        throw new BadRequest('El nombre del contacto de emergencia (Padre, Madre o Representante) es obligatorio.')
      }
      if (!NAME_REGEX.test(eName)) {
        throw new BadRequest('El nombre del contacto de emergencia solo admite letras y espacios.')
      }
      clean.emergency_contact_name = eName
    }
    if (!isStatusOnlyPatch && (isCreate || clean.emergency_contact_rel !== undefined)) {
      const eRel = String(clean.emergency_contact_rel || '').trim()
      if (!eRel || !VALID_EMERGENCY_RELS.includes(eRel)) {
        throw new BadRequest('Debe seleccionar el parentesco del contacto de emergencia (Madre, Padre, Representante, etc.).')
      }
      clean.emergency_contact_rel = eRel
    }

    // Blood type sanitization
    if (clean.blood_type !== undefined) {
      const bt = String(clean.blood_type).trim().toUpperCase()
      if (VALID_BLOOD_TYPES.includes(bt)) {
        clean.blood_type = bt
      } else if (!bt || bt === 'DESCONOCIDO' || bt === 'UNKNOWN') {
        clean.blood_type = 'unknown'
      } else {
        clean.blood_type = 'unknown'
      }
    }

    // Convert empty string numeric IDs and dates to null
    const nullableFields = [
      'user_id', 'city_id', 'state_id', 'country_id',
      'current_class_id', 'current_grade_id',
      'date_of_birth', 'admission_date', 'graduation_date', 'expected_graduation'
    ]
    for (const field of nullableFields) {
      if (clean[field] === '' || clean[field] === undefined) {
        if (isCreate) clean[field] = null
        else if (clean[field] === '') clean[field] = null
      } else if (['user_id', 'city_id', 'state_id', 'country_id', 'current_class_id', 'current_grade_id'].includes(field)) {
        const parsed = parseInt(clean[field], 10)
        clean[field] = isNaN(parsed) ? null : parsed
      }
    }

    // String fields - convert empty to null or trim
    const stringFields = [
      'middle_name', 'nationality', 'national_id', 'photo_url', 'email_personal',
      'phone_mobile', 'address_line1', 'address_line2', 'postal_code',
      'medical_conditions', 'allergies', 'medications', 'special_needs',
      'disability_info', 'doctor_name', 'doctor_phone', 'insurance_provider',
      'insurance_policy_no', 'emergency_contact_name', 'emergency_contact_phone',
      'emergency_contact_rel', 'religion', 'ethnicity', 'first_language',
      'transport_route', 'scholarship_details', 'notes'
    ]
    for (const field of stringFields) {
      if (clean[field] !== undefined) {
        clean[field] = clean[field] ? String(clean[field]).trim() : null
      }
    }

    // JSON fields
    const jsonFields = ['photo_history', 'socioeconomic_data', 'authorized_pickup', 'medical_data']
    for (const field of jsonFields) {
      if (clean[field] !== undefined && clean[field] !== null) {
        if (typeof clean[field] === 'string') {
          try {
            clean[field] = JSON.parse(clean[field])
          } catch (e) {
            clean[field] = field === 'photo_history' ? [] : {}
          }
        }
        clean[field] = JSON.stringify(clean[field])
      }
    }

    // Preserve virtual grade and section cleanly in notes if passed (avoid duplicating grade prefix)
    if (clean.grade || clean.section) {
      const gradeStr = [clean.grade, clean.section ? `Sección ${String(clean.section).toUpperCase()}` : ''].filter(Boolean).join(' - ')
      if (gradeStr) {
        const existingNotes = clean.notes || ''
        const stripped = existingNotes.replace(/^[^|]+(?:grado|año|inicial|preescolar)\s*-\s*Sección\s*[A-Za-z]\s*\|\s*/i, '')
          .replace(/^[^|]+(?:grado|año|inicial|preescolar)\s*-\s*Sección\s*[A-Za-z]$/i, '')
          .trim()
        clean.notes = stripped ? `${gradeStr} | ${stripped}` : gradeStr
      }
    }

    // Retain only valid database columns
    const safeData = {}
    for (const key of Object.keys(clean)) {
      if (ALLOWED_STUDENT_COLUMNS.has(key)) {
        safeData[key] = clean[key]
      }
    }

    return safeData
  }

  async create(data, params) {
    const sanitized = this._sanitizeStudentData(data, true)
    if (data?.grade) {
      const db = this.getModel(params)
      const resolved = await this._resolveClassAndGradeIds(db, data.grade, data.section || 'U')
      if (resolved.current_grade_id) sanitized.current_grade_id = resolved.current_grade_id
      if (resolved.current_class_id) sanitized.current_class_id = resolved.current_class_id
    }
    return super.create(sanitized, params)
  }

  async patch(id, data, params) {
    const sanitized = this._sanitizeStudentData(data, false)
    if (data?.grade) {
      const db = this.getModel(params)
      const resolved = await this._resolveClassAndGradeIds(db, data.grade, data.section || 'U')
      if (resolved.current_grade_id) sanitized.current_grade_id = resolved.current_grade_id
      if (resolved.current_class_id) sanitized.current_class_id = resolved.current_class_id
    }
    sanitized.updated_at = new Date()
    return super.patch(id, sanitized, params)
  }

  async remove(id, params) {
    return super.patch(id, {
      is_deleted: true,
      status: 'disabled',
      deleted_at: new Date(),
      deleted_by: params?.user?.id || null,
      updated_at: new Date()
    }, params)
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.students',
    paginate: {
      default: 100,
      max: 500
    }
  }

  app.use('students', new StudentsService(options))

  const service = app.service('students')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent', 'staff'), scopeToOwnedStudents('id')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent', 'staff'), scopeToOwnedStudents('id')],
      create: [restrictToRoles('admin', 'control_estudio')],
      update: [restrictToRoles('admin', 'control_estudio'), capturePreviousState('students')],
      patch: [restrictToRoles('admin', 'control_estudio'), capturePreviousState('students')],
      remove: [restrictToRoles('admin', 'control_estudio'), capturePreviousState('students')]
    },
    after: {
      get: [verifyOwnedStudentResult('id')],
      create: [recordAuditLog('students')],
      update: [recordAuditLog('students')],
      patch: [recordAuditLog('students')],
      remove: [recordAuditLog('students')],
      all: [
        context => {
          const enrich = s => {
            if (!s || typeof s !== 'object') return s
            s.full_name = `${s.first_name || ''} ${s.last_name || ''}`.trim()
            if (!s.grade && s.notes) {
              const match = s.notes.match(/([^|]+(?:grado|año|inicial|preescolar))\s*-\s*Sección\s*([A-Za-z])/i)
              if (match) {
                s.grade = match[1].trim()
                s.section = match[2].trim().toUpperCase()
              }
            }
            return s
          }
          if (Array.isArray(context.result?.data)) {
            context.result.data = context.result.data.map(enrich)
          } else if (Array.isArray(context.result)) {
            context.result = context.result.map(enrich)
          } else if (context.result) {
            context.result = enrich(context.result)
          }
          return context
        }
      ]
    }
  })
}
