const { KnexService } = require('@feathersjs/knex')
const { BadRequest, Forbidden } = require('@feathersjs/errors')
const { authenticateHook, restrictToAdmin, restrictToRoles } = require('../hooks/auth')
const { capturePreviousState, recordAuditLog } = require('../hooks/audit')
const { scopeToOwnedStudents, verifyOwnedStudentResult } = require('../hooks/ownership')
const { getTeacherCapabilities } = require('../lib/teacher-scope')

const VALID_BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown']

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
      const allowedClasses = caps.assigned_class_ids || []
      if (allowedClasses.length === 0) {
        return { total: 0, limit: 100, skip: 0, data: [] }
      }
      if (query.current_class_id !== undefined) {
        const reqClass = Number(query.current_class_id)
        if (!allowedClasses.includes(reqClass)) {
          return { total: 0, limit: 100, skip: 0, data: [] }
        }
      } else {
        query.current_class_id = { $in: allowedClasses }
      }
    }
    return super.find({ ...params, query })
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

    // Remove client-generated temporary ID on create
    if (isCreate) {
      delete clean.id
    }

    if (clean.first_name !== undefined) {
      clean.first_name = String(clean.first_name).trim()
    }
    if (clean.last_name !== undefined) {
      clean.last_name = String(clean.last_name).trim()
    }

    if (isCreate) {
      if (!clean.first_name) throw new BadRequest('El nombre del estudiante es requerido')
      if (!clean.last_name) throw new BadRequest('El apellido del estudiante es requerido')
      clean.institution_id = clean.institution_id || 1
      if (!clean.student_id) {
        clean.student_id = `EST-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
      } else {
        clean.student_id = String(clean.student_id).trim().toUpperCase()
      }
    } else if (clean.student_id !== undefined) {
      clean.student_id = String(clean.student_id).trim().toUpperCase()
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

    // Preserve virtual grade and section in notes if passed
    if (clean.grade || clean.section) {
      const gradeStr = [clean.grade, clean.section ? `Sección ${clean.section}` : ''].filter(Boolean).join(' - ')
      if (gradeStr && (!clean.notes || !clean.notes.includes(gradeStr))) {
        clean.notes = clean.notes ? `${gradeStr} | ${clean.notes}` : gradeStr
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
    return super.create(sanitized, params)
  }

  async patch(id, data, params) {
    const sanitized = this._sanitizeStudentData(data, false)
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
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'), scopeToOwnedStudents('id')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'), scopeToOwnedStudents('id')],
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
