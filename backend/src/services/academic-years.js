const { KnexService } = require('@feathersjs/knex')
const { BadRequest, NotFound } = require('@feathersjs/errors')
const { z } = require('zod')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { validateZod } = require('../hooks/validation')
const { capturePreviousState, recordAuditLog } = require('../hooks/audit')

const academicYearSchema = z.object({
  name: z.string().trim().min(4, 'El nombre del año escolar es obligatorio (ej. 2026-2027)').max(60),
  start_date: z.string().trim().min(4, 'Fecha de inicio requerida'),
  end_date: z.string().trim().min(4, 'Fecha de fin requerida'),
  is_current: z.boolean().optional().default(false),
  is_active: z.boolean().optional().default(true)
})

class AcademicYearsService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const years = await db('school.academic_years')
      .where({ is_deleted: false })
      .orderBy('start_date', 'desc')

    const terms = await db('school.terms')
      .where({ is_deleted: false })
      .orderBy('order_num', 'asc')

    const termsByYear = {}
    for (const t of terms) {
      if (!termsByYear[t.academic_year_id]) termsByYear[t.academic_year_id] = []
      termsByYear[t.academic_year_id].push(t)
    }

    const enriched = years.map(y => ({
      ...y,
      terms: termsByYear[y.id] || []
    }))

    return { total: enriched.length, data: enriched }
  }

  async create(data, params) {
    const db = this.getModel(params)
    if (data.action === 'promote_students') {
      const { from_class_id, to_class_id, academic_year_id, student_ids } = data
      if (!to_class_id || !academic_year_id) {
        throw new BadRequest('Debe indicar el aula destino y el año escolar para la promoción.')
      }
      const targetClass = await db('school.classes').where({ id: to_class_id, is_deleted: false }).first()
      if (!targetClass) throw new NotFound('Sección destino no encontrada')

      let studentsQuery = db('school.students').where({ is_deleted: false, status: 'active' })
      if (Array.isArray(student_ids) && student_ids.length > 0) {
        studentsQuery = studentsQuery.whereIn('id', student_ids)
      } else if (from_class_id) {
        studentsQuery = studentsQuery.where({ current_class_id: from_class_id })
      } else {
        throw new BadRequest('Indique los estudiantes o la sección origen a promover.')
      }

      const students = await studentsQuery.select('id', 'current_class_id')
      if (students.length === 0) throw new BadRequest('No se encontraron estudiantes para promover.')

      await db.transaction(async trx => {
        for (const st of students) {
          await trx('school.student_class_history').insert({
            student_id: st.id,
            class_id: to_class_id,
            academic_year_id,
            enrolled_date: trx.fn.now(),
            status: 'active',
            created_by: params?.user?.id || null
          })
          await trx('school.students').where({ id: st.id }).update({
            current_class_id: to_class_id,
            current_grade_id: targetClass.grade_id || null,
            updated_at: trx.fn.now(),
            updated_by: params?.user?.id || null
          })
        }
      })

      return { success: true, promoted_count: students.length, target_class: targetClass.name }
    }

    const institutionId = params?.user?.institution_id || 1
    return await db.transaction(async trx => {
      if (data.is_current) {
        await trx('school.academic_years').where({ institution_id: institutionId }).update({ is_current: false })
      }
      const [created] = await trx('school.academic_years')
        .insert({
          institution_id: institutionId,
          name: data.name,
          start_date: data.start_date,
          end_date: data.end_date,
          is_current: Boolean(data.is_current),
          is_active: data.is_active !== false,
          created_by: params?.user?.id || null
        })
        .returning('*')
      return created
    })
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const existing = await db('school.academic_years').where({ id, is_deleted: false }).first()
    if (!existing) throw new NotFound('Año escolar no encontrado')

    return await db.transaction(async trx => {
      if (data.is_current === true) {
        await trx('school.academic_years').where({ institution_id: existing.institution_id }).update({ is_current: false })
      }
      const [updated] = await trx('school.academic_years')
        .where({ id })
        .update({
          ...data,
          updated_at: trx.fn.now(),
          updated_by: params?.user?.id || null
        })
        .returning('*')
      return updated
    })
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const [removed] = await db('school.academic_years')
      .where({ id })
      .update({ is_deleted: true, is_current: false, deleted_at: db.fn.now(), deleted_by: params?.user?.id || null })
      .returning('*')
    return removed
  }
}

module.exports = function (app) {
  app.use('academic-years', new AcademicYearsService({
    Model: app.get('knexClient'),
    name: 'school.academic_years',
    paginate: { default: 20, max: 50 }
  }))

  app.service('academic-years').hooks({
    before: {
      all: [authenticateHook],
      create: [
        restrictToRoles('admin', 'coordinator', 'control_estudio'),
        async (ctx) => ctx.data?.action === 'promote_students' ? ctx : validateZod(academicYearSchema)(ctx)
      ],
      patch: [restrictToRoles('admin', 'coordinator', 'control_estudio'), validateZod(academicYearSchema.partial()), capturePreviousState('academic_years')],
      remove: [restrictToRoles('admin'), capturePreviousState('academic_years')]
    },
    after: {
      create: [recordAuditLog('academic_years')],
      patch: [recordAuditLog('academic_years')],
      remove: [recordAuditLog('academic_years')]
    }
  })
}
