#!/usr/bin/env node
/**
 * Importador idempotente de la Nómina Estadística 2026-2027 (U.E. Colegio "Santa Luisa")
 * hacia PostgreSQL (school_db en Docker local).
 */
const path = require('path')
const bcrypt = require('bcryptjs')
require('dotenv').config({ path: path.resolve(__dirname, '../.env') })
const knexConfig = require('../knexfile')
const env = process.env.NODE_ENV || 'development'
const db = require('knex')(knexConfig[env])

const nomina = require('./nomina-2026-2027.json')

const GRADE_CATALOG = [
  { order_num: 0, name: 'Tercer Nivel Inicial', section_label: 'Tercer Nivel Inicial U' },
  { order_num: 1, name: 'Primer Grado', section_label: '1er Grado U' },
  { order_num: 2, name: 'Segundo Grado', section_label: '2do Grado U' },
  { order_num: 3, name: 'Tercer Grado', section_label: '3er Grado U' },
  { order_num: 4, name: 'Cuarto Grado', section_label: '4to Grado U' },
  { order_num: 5, name: 'Quinto Grado', section_label: '5to Grado U' },
  { order_num: 6, name: 'Sexto Grado', section_label: '6to Grado U' },
  { order_num: 7, name: '1er Año', section_label: '1er Año U' },
  { order_num: 8, name: '2do Año', section_label: '2do Año U' },
  { order_num: 9, name: '3er Año', section_label: '3er Año U' },
  { order_num: 10, name: '4to Año', section_label: '4to Año U' },
  { order_num: 11, name: '5to Año', section_label: '5to Año U' }
]

function normalizeKey(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim()
}

function splitRepName(fullName) {
  const cleaned = String(fullName || '').replace(/\s+/g, ' ').trim()
  if (!cleaned) return { first_name: 'Representante', last_name: 'Santa Luisa' }
  const parts = cleaned.split(' ')
  if (parts.length === 1) return { first_name: parts[0].slice(0, 80), last_name: 'Representante' }
  if (parts.length === 2) return { first_name: parts[0].slice(0, 80), last_name: parts[1].slice(0, 80) }
  return {
    first_name: parts.slice(0, parts.length - 1).join(' ').slice(0, 80),
    last_name: parts[parts.length - 1].slice(0, 80)
  }
}

function extractParentIdFromInfo(parentsInfo) {
  const match = String(parentsInfo || '').toUpperCase().match(/([VE])[-.\s]*(\d{6,9})/)
  if (!match) return null
  return { id_type: match[1], id_number: match[2], national_id: `${match[1]}-${match[2]}` }
}

async function run() {
  console.log('🚀 Iniciando importación de Nómina 2026-2027 en school_db...')

  await db.transaction(async (trx) => {
    // 1. Institución
    const inst = await trx('school.institutions').where({ id: 1 }).first()
    if (inst) {
      await trx('school.institutions').where({ id: 1 }).update({
        name: nomina.institution.name,
        accreditation_no: nomina.institution.code,
        principal_name: 'Dra. Yolanda Zambrano',
        address_line1: nomina.institution.address,
        academic_year_start: nomina.academic_year.start_date,
        academic_year_end: nomina.academic_year.end_date,
        updated_at: new Date()
      })
    }
    const institutionId = inst ? inst.id : 1

    // 2. Año escolar 2026-2027
    await trx('school.academic_years').where({ institution_id: institutionId }).update({ is_current: false })
    let academicYear = await trx('school.academic_years')
      .where({ institution_id: institutionId, name: nomina.academic_year.name })
      .first()
    if (!academicYear) {
      ;[academicYear] = await trx('school.academic_years')
        .insert({
          institution_id: institutionId,
          name: nomina.academic_year.name,
          start_date: nomina.academic_year.start_date,
          end_date: nomina.academic_year.end_date,
          is_current: true,
          is_active: true
        })
        .returning('*')
    } else {
      await trx('school.academic_years').where({ id: academicYear.id }).update({
        is_current: true,
        is_active: true,
        updated_at: new Date()
      })
    }

    // 3. Grados y Clases (Secciones)
    const gradeByOrder = {}
    const classByOrder = {}

    for (const g of GRADE_CATALOG) {
      let gradeRow = await trx('school.grades')
        .where({ institution_id: institutionId, order_num: g.order_num })
        .first()
      if (!gradeRow) {
        ;[gradeRow] = await trx('school.grades')
          .insert({
            institution_id: institutionId,
            name: g.name,
            order_num: g.order_num,
            description: `${g.name} - Gestión ${nomina.academic_year.name}`,
            is_active: true
          })
          .returning('*')
      } else {
        await trx('school.grades').where({ id: gradeRow.id }).update({
          name: g.name,
          is_active: true,
          is_deleted: false
        })
      }
      gradeByOrder[g.order_num] = gradeRow

      let classRow = await trx('school.classes')
        .where({
          institution_id: institutionId,
          academic_year_id: academicYear.id,
          grade_id: gradeRow.id,
          section: 'U'
        })
        .first()
      if (!classRow) {
        ;[classRow] = await trx('school.classes')
          .insert({
            institution_id: institutionId,
            academic_year_id: academicYear.id,
            grade_id: gradeRow.id,
            name: g.section_label,
            section: 'U',
            capacity: 55,
            is_active: true
          })
          .returning('*')
      }
      classByOrder[g.order_num] = classRow
    }

    // 3.5. Materias Oficiales (Currículo Colegio Santa Luisa)
    const SUBJECTS_CATALOG = [
      { code: 'CAST', name: 'Castellano y Literatura', short_name: 'Castellano', hours_per_week: 4, grade_level: 'Media General', color_hex: '#6366f1' },
      { code: 'MAT', name: 'Matemática', short_name: 'Matemática', hours_per_week: 4, grade_level: 'Media General', color_hex: '#0ea5e9' },
      { code: 'ING', name: 'Inglés y Otras Lenguas Extranjeras', short_name: 'Inglés', hours_per_week: 3, grade_level: 'Todos', color_hex: '#10b981' },
      { code: 'FIS', name: 'Física', short_name: 'Física', hours_per_week: 4, grade_level: 'Media General', color_hex: '#f59e0b' },
      { code: 'QUIM', name: 'Química', short_name: 'Química', hours_per_week: 4, grade_level: 'Media General', color_hex: '#ec4899' },
      { code: 'BIO', name: 'Biología', short_name: 'Biología', hours_per_week: 4, grade_level: 'Media General', color_hex: '#22c55e' },
      { code: 'CSNAT', name: 'Ciencias Naturales', short_name: 'Cs. Naturales', hours_per_week: 4, grade_level: 'Media General', color_hex: '#14b8a6' },
      { code: 'GHC', name: 'Geografía, Historia y Ciudadanía (G.H.C.)', short_name: 'G.H.C.', hours_per_week: 4, grade_level: 'Media General', color_hex: '#f97316' },
      { code: 'ARTE', name: 'Arte y Patrimonio', short_name: 'Arte', hours_per_week: 2, grade_level: 'Media General', color_hex: '#a855f7' },
      { code: 'EDFIS', name: 'Educación Física', short_name: 'Ed. Física', hours_per_week: 2, grade_level: 'Todos', color_hex: '#ef4444' },
      { code: 'COMP', name: 'Computación e Informática', short_name: 'Computación', hours_per_week: 2, grade_level: 'Todos', color_hex: '#3b82f6' },
      { code: 'ORI', name: 'Orientación y Convivencia', short_name: 'Orientación', hours_per_week: 2, grade_level: 'Media General', color_hex: '#8b5cf6' },
      { code: 'MUS', name: 'Música', short_name: 'Música', hours_per_week: 2, grade_level: 'Primaria', color_hex: '#eab308' },
      { code: 'DANZ', name: 'Danza', short_name: 'Danza', hours_per_week: 2, grade_level: 'Primaria', color_hex: '#d946ef' }
    ]

    for (const sub of SUBJECTS_CATALOG) {
      const existingSub = await trx('school.subjects')
        .where({ institution_id: institutionId, code: sub.code })
        .first()
      if (!existingSub) {
        await trx('school.subjects').insert({
          institution_id: institutionId,
          ...sub,
          is_active: true,
          is_deleted: false
        })
      }
    }

    // 4. Docentes y Directivos
    let teachersInserted = 0
    let teachersUpdated = 0
    const defaultPasswordHash = await bcrypt.hash('SantaLuisa2026!', 10)

    for (const t of nomina.teachers) {
      const existing = await trx('school.teachers').where({ employee_id: t.employee_id }).first()
      let userId = existing ? existing.user_id : null

      if (!userId) {
        const cleanCedula = t.employee_id.replace(/\D/g, '')
        const email = `doc.${cleanCedula}@colegiosantaluisa.edu`
        const username = `doc_${cleanCedula}`
        const pos = (t.position_title || '').toUpperCase()
        let userRole = 'teacher'
        if (pos.includes('DIRECTORA')) userRole = 'admin'
        else if (pos.includes('CONTROL DE ESTUDIO')) userRole = 'control_estudio'
        else if (pos.includes('COOR')) userRole = 'coordinator'

        let userRow = await trx('school.users').where({ email }).first()
        if (!userRow) {
          ;[userRow] = await trx('school.users')
            .insert({
              institution_id: institutionId,
              username,
              email,
              password_hash: defaultPasswordHash,
              role: userRole,
              status: 'active',
              is_active: true,
              is_deleted: false
            })
            .returning('*')
        }
        userId = userRow.id
      }

      const payload = {
        user_id: userId,
        institution_id: institutionId,
        employee_id: t.employee_id,
        first_name: t.first_name,
        last_name: t.last_name,
        gender: t.gender === 'female' || t.gender === 'male' ? t.gender : 'other',
        national_id: t.national_id,
        position_title: t.position_title,
        specialization: t.specialization,
        department: t.department,
        status: 'active',
        is_deleted: false
      }
      if (existing) {
        await trx('school.teachers').where({ id: existing.id }).update({ ...payload, updated_at: new Date() })
        teachersUpdated++
      } else {
        await trx('school.teachers').insert(payload)
        teachersInserted++
      }
    }

    // 5. Personal Administrativo y Obrero
    let staffInserted = 0
    let staffUpdated = 0
    for (const s of nomina.staff) {
      const existing = await trx('school.staff').where({ employee_id: s.employee_id }).first()
      const payload = {
        institution_id: institutionId,
        employee_id: s.employee_id,
        first_name: s.first_name,
        last_name: s.last_name,
        gender: s.gender,
        national_id: s.national_id,
        position_title: s.position_title,
        department: s.department,
        category: s.category,
        status: 'active',
        is_deleted: false
      }
      if (existing) {
        await trx('school.staff').where({ id: existing.id }).update({ ...payload, updated_at: new Date() })
        staffUpdated++
      } else {
        await trx('school.staff').insert(payload)
        staffInserted++
      }
    }

    // 6. Estudiantes y Representantes
    let studentsInserted = 0
    let studentsUpdated = 0
    let parentsCreated = 0
    let linksCreated = 0

    // Cache en memoria de representantes ya buscados/creados en esta corrida
    const parentCache = new Map()
    const existingParents = await trx('school.parents').where({ is_deleted: false })
    for (const p of existingParents) {
      const key = `${normalizeKey(p.first_name + ' ' + p.last_name)}|${p.phone_mobile || ''}`
      parentCache.set(key, p)
      if (p.email_primary) parentCache.set(`EMAIL|${p.email_primary.toLowerCase()}`, p)
    }

    let seqByGrade = {}
    for (const st of nomina.students) {
      seqByGrade[st.order_num] = (seqByGrade[st.order_num] || 0) + 1
      const gradeRow = gradeByOrder[st.order_num]
      const classRow = classByOrder[st.order_num]
      const studentCode = st.student_id || `SL-2627-${String(st.order_num).padStart(2, '0')}-${String(seqByGrade[st.order_num]).padStart(3, '0')}`

      let studentRow = await trx('school.students')
        .where({ student_id: studentCode })
        .first()

      if (!studentRow && st.national_id) {
        studentRow = await trx('school.students').where({ national_id: st.national_id }).first()
      }

      const studentPayload = {
        institution_id: institutionId,
        student_id: studentCode,
        first_name: st.first_name,
        middle_name: st.middle_name || null,
        last_name: st.last_name,
        date_of_birth: st.date_of_birth || null,
        gender: st.gender === 'female' || st.gender === 'male' ? st.gender : 'other',
        national_id: st.national_id || null,
        email_personal: st.email_personal || null,
        phone_mobile: st.phone_mobile || null,
        address_line1: st.address_line1 || null,
        address_line2: [st.birth_place, st.birth_parish].filter(Boolean).join(' / ').slice(0, 200) || null,
        current_grade_id: gradeRow.id,
        current_class_id: classRow.id,
        admission_date: '2026-09-15',
        notes: [st.notes, st.parents_info ? `Padres: ${st.parents_info}` : null].filter(Boolean).join(' | ') || null,
        status: 'active',
        is_deleted: false
      }

      if (studentRow) {
        await trx('school.students').where({ id: studentRow.id }).update({ ...studentPayload, updated_at: new Date() })
        studentsUpdated++
      } else {
        ;[studentRow] = await trx('school.students').insert(studentPayload).returning('*')
        studentsInserted++
      }

      // Representante
      if (st.representative_name) {
        const repKey = `${normalizeKey(st.representative_name)}|${st.phone_mobile || ''}`
        let parentRow = parentCache.get(repKey)
        if (!parentRow && st.email_personal) {
          parentRow = parentCache.get(`EMAIL|${st.email_personal.toLowerCase()}`)
        }

        if (!parentRow) {
          const { first_name, last_name } = splitRepName(st.representative_name)
          const parsedId = extractParentIdFromInfo(st.parents_info)
          ;[parentRow] = await trx('school.parents')
            .insert({
              institution_id: institutionId,
              first_name,
              last_name,
              national_id: parsedId ? parsedId.national_id : null,
              id_type: parsedId ? parsedId.id_type : 'V',
              id_number: parsedId ? parsedId.id_number : null,
              email_primary: st.email_personal || null,
              phone_mobile: st.phone_mobile || null,
              phone_home: st.all_phones && st.all_phones[1] ? st.all_phones[1].slice(0, 30) : null,
              address_line1: st.address_line1 || null,
              preferred_language: 'Español',
              notes: st.parents_info || null,
              status: 'active',
              is_deleted: false
            })
            .returning('*')
          parentCache.set(repKey, parentRow)
          if (st.email_personal) parentCache.set(`EMAIL|${st.email_personal.toLowerCase()}`, parentRow)
          parentsCreated++
        }

        const existingLink = await trx('school.student_parents')
          .where({ student_id: studentRow.id, parent_id: parentRow.id })
          .first()
        if (!existingLink) {
          await trx('school.student_parents').insert({
            student_id: studentRow.id,
            parent_id: parentRow.id,
            relationship: 'parent',
            is_primary: true,
            is_emergency: true,
            can_pickup: true,
            has_custody: true
          })
          linksCreated++
        }
      }
    }

    // 7. Asegurar registros RBAC de prueba (juan@estudiante.edu y pedro@padre.com) para E2E
    const juanUser = await trx('school.users').where({ email: 'juan@estudiante.edu' }).first()
    const pedroUser = await trx('school.users').where({ email: 'pedro@padre.com' }).first()
    if (juanUser) {
      let juanStu = await trx('school.students').where({ user_id: juanUser.id }).first()
      if (!juanStu) {
        ;[juanStu] = await trx('school.students')
          .insert({
            user_id: juanUser.id,
            institution_id: institutionId,
            student_id: 'TEST-STU-001',
            first_name: 'Juan',
            last_name: 'Pérez',
            gender: 'male',
            email_personal: 'juan@estudiante.edu',
            current_grade_id: gradeByOrder[9].id,
            current_class_id: classByOrder[9].id,
            status: 'active',
            is_deleted: false
          })
          .returning('*')
      }
      if (pedroUser) {
        let pedroPar = await trx('school.parents').where({ user_id: pedroUser.id }).first()
        if (!pedroPar) {
          ;[pedroPar] = await trx('school.parents')
            .insert({
              user_id: pedroUser.id,
              institution_id: institutionId,
              first_name: 'Pedro',
              last_name: 'Pérez',
              email_primary: 'pedro@padre.com',
              phone_mobile: '04141234567',
              status: 'active',
              is_deleted: false
            })
            .returning('*')
        }
        const link = await trx('school.student_parents')
          .where({ student_id: juanStu.id, parent_id: pedroPar.id })
          .first()
        if (!link) {
          await trx('school.student_parents').insert({
            student_id: juanStu.id,
            parent_id: pedroPar.id,
            relationship: 'father',
            is_primary: true,
            is_emergency: true,
            can_pickup: true,
            has_custody: true
          })
        }
      }
    }

    console.log('✅ Importación completada exitosamente:')
    console.log(`   - Docentes/Directivos: +${teachersInserted} nuevos, ${teachersUpdated} actualizados`)
    console.log(`   - Personal Admin/Obrero: +${staffInserted} nuevos, ${staffUpdated} actualizados`)
    console.log(`   - Estudiantes: +${studentsInserted} nuevos, ${studentsUpdated} actualizados`)
    console.log(`   - Representantes: +${parentsCreated} nuevos (${linksCreated} vínculos)`)
  })

  await db.destroy()
}

run().catch((err) => {
  console.error('❌ Error en importación:', err)
  process.exit(1)
})
