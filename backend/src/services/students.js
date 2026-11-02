const { KnexService } = require('@feathersjs/knex')
const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToAdmin, restrictToRoles } = require('../hooks/auth')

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

    // Aislamiento de datos para student y parent
    if (params?.provider && params?.user) {
      const user = params.user
      const db = this.getModel(params)

      if (user.role === 'student') {
        // Un estudiante solo puede consultarse a sí mismo
        query.user_id = user.id
      } else if (user.role === 'parent') {
        // Un representante solo puede consultar a sus estudiantes asociados en student_parents
        const parentRecord = await db('school.parents')
          .where(function() {
            this.where({ user_id: user.id }).orWhere({ email_primary: user.email })
          })
          .first()
        
        if (!parentRecord) {
          query.id = -1 // Sin registros si no tiene perfil de padre
        } else {
          const linkedStudents = await db('school.student_parents')
            .where({ parent_id: parentRecord.id, is_deleted: false })
            .select('student_id')
          const ids = linkedStudents.map(ls => ls.student_id)
          if (ids.length === 0) {
            query.id = -1
          } else {
            query.id = { $in: ids }
          }
        }
      }
    }

    return super.find({ ...params, query })
  }

  async get(id, params) {
    if (params?.provider && params?.user) {
      const user = params.user
      const db = this.getModel(params)
      const targetId = Number(id)

      if (user.role === 'student') {
        const myStudent = await db('school.students').where({ user_id: user.id, is_deleted: false }).first()
        if (!myStudent || myStudent.id !== targetId) {
          throw new Forbidden('No tienes autorización para consultar el expediente de este estudiante.')
        }
      } else if (user.role === 'parent') {
        const parentRecord = await db('school.parents')
          .where(function() {
            this.where({ user_id: user.id }).orWhere({ email_primary: user.email })
          })
          .first()
        if (!parentRecord) {
          throw new Forbidden('Perfil de representante no localizado.')
        }
        const hasAccess = await db('school.student_parents')
          .where({ parent_id: parentRecord.id, student_id: targetId, is_deleted: false })
          .first()
        if (!hasAccess) {
          throw new Forbidden('No tienes autorización para consultar la información de este estudiante.')
        }
      }
    }

    return super.get(id, params)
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
    return super.patch(id, { is_deleted: true, deleted_at: new Date() }, params)
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.students',
    paginate: {
      default: 50,
      max: 200
    }
  }

  app.use('students', new StudentsService(options))

  const service = app.service('students')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent')],
      create: [restrictToRoles('admin', 'control_estudio')],
      update: [restrictToRoles('admin', 'control_estudio')],
      patch: [
        restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher'),
        context => {
          if (!context.params.provider) return context
          const user = context.params.user
          // Si el rol es docente o coordinador, restringir campos editables
          if (user && ['teacher', 'coordinator'].includes(user.role)) {
            const allowed = new Set([
              'notes', 'medical_conditions', 'allergies', 'medications',
              'special_needs', 'disability_info', 'emergency_contact_name',
              'emergency_contact_phone', 'emergency_contact_rel', 'doctor_name',
              'doctor_phone', 'phone_mobile', 'email_personal', 'address_line1'
            ])
            const sanitized = {}
            for (const key of Object.keys(context.data || {})) {
              if (allowed.has(key)) {
                sanitized[key] = context.data[key]
              }
            }
            context.data = sanitized
          }
          return context
        }
      ],
      remove: [restrictToRoles('admin', 'control_estudio')]
    },
    after: {
      all: [
        context => {
          const enrich = s => {
            if (!s || typeof s !== 'object') return s
            s.full_name = `${s.first_name || ''} ${s.last_name || ''}`.trim()
            if (!s.grade && s.notes) {
              const match = s.notes.match(/([^|]+(?:grado|año))\s*-\s*Sección\s*([A-Za-z])/i)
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
