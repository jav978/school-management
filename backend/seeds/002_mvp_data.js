const bcrypt = require('bcryptjs')

exports.seed = async function(knex) {
  await knex.raw("SET search_path TO school, public")

  console.log('🔄 Iniciando carga masiva de datos MVP (Venezuela)...')

  // Obtener institución y año académico activo
  let institution = await knex('institutions').first()
  if (!institution) {
    const [inst] = await knex('institutions').insert({
      name: 'U.E Colegio "Santa Luisa"',
      legal_name: 'Unidad Educativa Colegio Santa Luisa',
      tax_id: 'J-31456789-0',
      email: 'direccion@colegiosantaluisa.edu',
      phone_primary: '+58 212 693 1244',
      address_line1: 'Av. Nueva Granada c/c Calle Los Rosales',
      address_line2: 'Parroquia Santa Rosalía',
      grade_system: 'numeric',
      max_grade: 20,
      passing_grade: 10,
      timezone: 'America/Caracas',
      locale: 'es_VE',
      academic_year_start: '2026-09-15',
      academic_year_end: '2027-07-15'
    }).returning('*')
    institution = inst
  }

  let academicYear = await knex('academic_years').where({ institution_id: institution.id, is_current: true }).first()
  if (!academicYear) {
    const [ay] = await knex('academic_years').insert({
      institution_id: institution.id,
      name: '2026-2027',
      start_date: '2026-09-15',
      end_date: '2027-07-15',
      is_current: true
    }).returning('*')
    academicYear = ay
  }

  let terms = await knex('terms').where({ academic_year_id: academicYear.id })
  if (terms.length === 0) {
    terms = await knex('terms').insert([
      { academic_year_id: academicYear.id, name: '1er Lapso', term_type: 'lapso', start_date: '2026-09-15', end_date: '2026-12-15', order_num: 1, is_current: true },
      { academic_year_id: academicYear.id, name: '2do Lapso', term_type: 'lapso', start_date: '2027-01-08', end_date: '2027-04-10', order_num: 2, is_current: false },
      { academic_year_id: academicYear.id, name: '3er Lapso', term_type: 'lapso', start_date: '2027-04-15', end_date: '2027-07-15', order_num: 3, is_current: false }
    ]).returning('*')
  }

  // Grados y Aulas
  let gradesList = await knex('grades').where({ institution_id: institution.id })
  if (gradesList.length === 0) {
    gradesList = await knex('grades').insert([
      { institution_id: institution.id, name: 'Preescolar 3', order_num: 1 },
      { institution_id: institution.id, name: '1er Grado', order_num: 2 },
      { institution_id: institution.id, name: '2do Grado', order_num: 3 },
      { institution_id: institution.id, name: '3er Grado', order_num: 4 },
      { institution_id: institution.id, name: '4to Grado', order_num: 5 },
      { institution_id: institution.id, name: '5to Grado', order_num: 6 },
      { institution_id: institution.id, name: '6to Grado', order_num: 7 },
      { institution_id: institution.id, name: '1er Año', order_num: 8 },
      { institution_id: institution.id, name: '2do Año', order_num: 9 },
      { institution_id: institution.id, name: '3er Año', order_num: 10 },
      { institution_id: institution.id, name: '4to Año', order_num: 11 },
      { institution_id: institution.id, name: '5to Año', order_num: 12 }
    ]).returning('*')
  }

  // Clases
  let classes = await knex('classes').where({ academic_year_id: academicYear.id })
  if (classes.length === 0) {
    classes = await knex('classes').insert(
      gradesList.map(g => ({
        institution_id: institution.id,
        academic_year_id: academicYear.id,
        grade_id: g.id,
        name: `${g.name} Sección U`,
        section: 'U',
        capacity: 35
      }))
    ).returning('*')
  }

  const hashedPassword = await bcrypt.hash('password123', 10)

  // 1. Crear Representantes (familias en Santa Rosalía, El Valle y Coche)
  const parentsData = [
    { first_name: 'Carlos', last_name: 'Mendoza Pérez', ci: '14234567', phone: '0414-2345678', email: 'carlos.mendoza@gmail.com', dir: 'Av. Intercomunal de El Valle, Residencias San Antonio' },
    { first_name: 'María Alejandra', last_name: 'González Rivas', ci: '15890123', phone: '0424-1123456', email: 'maria.gonzalez@gmail.com', dir: 'Calle Real de El Valle, Edif. Los Rosales' },
    { first_name: 'José Gregorio', last_name: 'Hernández Castillo', ci: '13789456', phone: '0412-9876543', email: 'jose.hernandez@hotmail.com', dir: 'Parroquia Santa Rosalía, Prado de María, Calle 4' },
    { first_name: 'Yusmeri Coromoto', last_name: 'Rodríguez Blanco', ci: '16456789', phone: '0416-5544332', email: 'yusmeri.rodriguez@gmail.com', dir: 'Av. Fuerzas Armadas sur, esquina Isleños, Santa Rosalía' },
    { first_name: 'Franklin', last_name: 'Martínez Silva', ci: '12987654', phone: '0414-3322114', email: 'franklin.martinez@gmail.com', dir: 'Coche, Vereda 12, Sector Delgado Chalbaud' },
    { first_name: 'Yelitza', last_name: 'Paredes Gómez', ci: '17234123', phone: '0424-9988776', email: 'yelitza.paredes@gmail.com', dir: 'Coche, Residencias Longaray, Torre C' },
    { first_name: 'Héctor Eduardo', last_name: 'Salazar Briceño', ci: '11876543', phone: '0412-4455667', email: 'hector.salazar@gmail.com', dir: 'El Valle, Calle 2, Urbanismo Alberto Ravell' },
    { first_name: 'Carmen Teresa', last_name: 'Morales Alfonzo', ci: '15678901', phone: '0414-7788990', email: 'carmen.morales@gmail.com', dir: 'Santa Rosalía, El Cementerio, Calle Los Castaños' },
    { first_name: 'Luis Enrique', last_name: 'García Rangel', ci: '14567890', phone: '0416-1122334', email: 'luis.garcia@gmail.com', dir: 'El Valle, Los Jardines, Calle 8' },
    { first_name: 'Adriana', last_name: 'Suárez Colmenares', ci: '16789012', phone: '0424-5566778', email: 'adriana.suarez@gmail.com', dir: 'Coche, Las Mayas, Sector El Cañón' },
    { first_name: 'Pedro Vicente', last_name: 'Castro Medina', ci: '13456789', phone: '0412-3344556', email: 'pedro.castro@gmail.com', dir: 'Santa Rosalía, Av. Roosevelt, Edif. Tiuna' },
    { first_name: 'Dayana', last_name: 'Vargas Romero', ci: '17890123', phone: '0414-6655443', email: 'dayana.vargas@gmail.com', dir: 'El Valle, San Andrés, Bloque 4' },
    { first_name: 'Oswaldo', last_name: 'Gutiérrez Díaz', ci: '12345678', phone: '0416-9988771', email: 'oswaldo.gutierrez@gmail.com', dir: 'Santa Rosalía, El Peaje, Edif. Miranda' },
    { first_name: 'Glenda', last_name: 'Reyes Pacheco', ci: '18123456', phone: '0424-2233445', email: 'glenda.reyes@gmail.com', dir: 'Cochecito, entrada Calle La Línea' },
    { first_name: 'Rafael Ángel', last_name: 'Peña Gil', ci: '14987654', phone: '0412-7766554', email: 'rafael.pena@gmail.com', dir: 'El Valle, Calle Palmarito, Edif. Ávila' },
    { first_name: 'Zulimar', last_name: 'Bermúdez Ochoa', ci: '16345678', phone: '0414-8899001', email: 'zulimar.bermudez@gmail.com', dir: 'Santa Rosalía, Calle Real del Cementerio' },
    { first_name: 'Wilmer', last_name: 'Flores Quintero', ci: '15456789', phone: '0416-3344552', email: 'wilmer.flores@gmail.com', dir: 'El Valle, Residencias San Antonio de Padua' },
    { first_name: 'Nathaly', last_name: 'Acosta Meza', ci: '17456789', phone: '0424-4455661', email: 'nathaly.acosta@gmail.com', dir: 'Coche, Bloques de Coche, Bloque 15' },
    { first_name: 'Gustavo Adolfo', last_name: 'Carrillo Ruiz', ci: '13890123', phone: '0412-5566772', email: 'gustavo.carrillo@gmail.com', dir: 'Santa Rosalía, Prado de María, Calle Los Alpes' },
    { first_name: 'Karla Coromoto', last_name: 'Rondón Marcano', ci: '16890123', phone: '0414-1199223', email: 'karla.rondon@gmail.com', dir: 'El Valle, Longaray, Edif. Turimiquire' },
    { first_name: 'Nelson', last_name: 'Bello Cedeño', ci: '14123456', phone: '0416-8877665', email: 'nelson.bello@gmail.com', dir: 'Santa Rosalía, Callejón San Pedro' },
    { first_name: 'Mireya', last_name: 'Villalobos Soto', ci: '15234567', phone: '0424-7766551', email: 'mireya.villalobos@gmail.com', dir: 'Coche, Sector Los Cedros' },
    { first_name: 'Reinaldo', last_name: 'Lovera Márquez', ci: '13678901', phone: '0412-2211334', email: 'reinaldo.lovera@gmail.com', dir: 'El Valle, Calle Santa Ana' },
    { first_name: 'Coromoto', last_name: 'Torrealba Pinto', ci: '17567890', phone: '0414-5544112', email: 'coromoto.torrealba@gmail.com', dir: 'Santa Rosalía, Los Rosales, Calle Rómulo Gallegos' },
    { first_name: 'Jesús Alberto', last_name: 'Navarro Duque', ci: '12789012', phone: '0416-4433221', email: 'jesus.navarro@gmail.com', dir: 'El Valle, Calle San Antonio' },
    { first_name: 'Marbelys', last_name: 'Escalona Farías', ci: '18456789', phone: '0424-6677889', email: 'marbelys.escalona@gmail.com', dir: 'Coche, Av. Intercomunal Coche' },
    { first_name: 'Edgar', last_name: 'Arismendi León', ci: '14789012', phone: '0412-8899112', email: 'edgar.arismendi@gmail.com', dir: 'Santa Rosalía, Calle Bogotá' },
    { first_name: 'Xiomara', last_name: 'Campos Rivero', ci: '15901234', phone: '0414-3344119', email: 'xiomara.campos@gmail.com', dir: 'El Valle, Calle Vista Alegre' },
    { first_name: 'Alonso', last_name: 'Chirinos Vielma', ci: '13234567', phone: '0416-5566773', email: 'alonso.chirinos@gmail.com', dir: 'Coche, Bloque 8' },
    { first_name: 'Doris', last_name: 'Montilla Briceño', ci: '16123456', phone: '0424-8899334', email: 'doris.montilla@gmail.com', dir: 'Santa Rosalía, Final Av. Victoria' }
  ]

  const insertedParents = []
  for (const p of parentsData) {
    let user = await knex('users').where({ email: p.email }).first()
    if (!user) {
      const [u] = await knex('users').insert({
        institution_id: institution.id,
        username: p.email.split('@')[0],
        email: p.email,
        password_hash: hashedPassword,
        role: 'parent',
        status: 'active',
        is_active: true,
        first_name: p.first_name,
        last_name: p.last_name
      }).returning('*')
      user = u
    }

    let parentRecord = await knex('parents').where({ user_id: user.id }).first()
    if (!parentRecord) {
      const [pr] = await knex('parents').insert({
        user_id: user.id,
        institution_id: institution.id,
        first_name: p.first_name,
        last_name: p.last_name,
        national_id: p.ci,
        phone_mobile: p.phone,
        email_primary: p.email,
        address_line1: p.dir,
        occupation: 'Comercio / Profesional'
      }).returning('*')
      parentRecord = pr
    }
    insertedParents.push(parentRecord)
  }

  // 2. Generar 50 Estudiantes (con 30% hermanos del mismo representante)
  const firstNamesM = ['Gabriel', 'Sebastián', 'Santiago', 'Alejandro', 'Diego', 'Samuel', 'Mateo', 'Daniel', 'Lucas', 'David', 'Adrián', 'Leonardo', 'Emiliano', 'Carlos', 'José']
  const firstNamesF = ['Valeria', 'Camila', 'Sofía', 'Isabella', 'Victoria', 'Mariana', 'Gabriela', 'Andrea', 'Natalia', 'Paula', 'Daniela', 'Lucía', 'Luciana', 'Fabiana', 'Antonella']
  
  let studentCount = 0
  const insertedStudents = []

  // Recorrer los representantes y asignar 1, 2 o 3 hijos según el porcentaje
  for (let i = 0; i < insertedParents.length && studentCount < 50; i++) {
    const parent = insertedParents[i]
    // 30% de los padres tienen 2 o 3 hijos (índices 0 al 8)
    const hijosCount = (i < 4) ? 3 : (i < 10) ? 2 : 1

    for (let h = 0; h < hijosCount && studentCount < 50; h++) {
      studentCount++
      const isMale = (studentCount % 2 === 0)
      const firstName = isMale 
        ? firstNamesM[(studentCount + h) % firstNamesM.length] 
        : firstNamesF[(studentCount + h) % firstNamesF.length]
      const lastName = parent.last_name

      // Distribuir de Preescolar a 5to año (grados 0 a 11)
      const gradeIndex = (studentCount * 3) % gradesList.length
      const assignedGrade = gradesList[gradeIndex]
      const assignedClass = classes.find(c => c.grade_id === assignedGrade.id) || classes[0]

      const studentCode = `EST-2026-${String(studentCount).padStart(3, '0')}`
      const studentEmail = `${firstName.toLowerCase()}.${lastName.split(' ')[0].toLowerCase()}${studentCount}@estudiante.edu`

      // Usuario del estudiante
      let sUser = await knex('users').where({ email: studentEmail }).first()
      if (!sUser) {
        const [su] = await knex('users').insert({
          institution_id: institution.id,
          username: studentCode.toLowerCase(),
          email: studentEmail,
          password_hash: hashedPassword,
          role: 'student',
          status: 'active',
          is_active: true,
          first_name: firstName,
          last_name: lastName
        }).returning('*')
        sUser = su
      }

      // Registro de estudiante
      const birthYear = 2009 + (12 - gradeIndex)
      let sRecord = await knex('students').where({ student_id: studentCode }).first()
      if (!sRecord) {
        const [sr] = await knex('students').insert({
          user_id: sUser.id,
          institution_id: institution.id,
          student_id: studentCode,
          first_name: firstName,
          last_name: lastName,
          gender: isMale ? 'male' : 'female',
          date_of_birth: `${birthYear}-0${(studentCount % 9) + 1}-15`,
          national_id: gradeIndex > 6 ? `V-3${String(1000000 + studentCount).substring(1)}` : null,
          current_grade_id: assignedGrade.id,
          current_class_id: assignedClass.id,
          admission_date: '2026-09-15',
          status: 'active',
          is_deleted: false,
          emergency_contact_name: `${parent.first_name} ${parent.last_name}`,
          emergency_contact_phone: parent.phone_mobile
        }).returning('*')
        sRecord = sr
      }

      // Vincular estudiante con representante
      const existingLink = await knex('student_parents').where({ student_id: sRecord.id, parent_id: parent.id }).first()
      if (!existingLink) {
        await knex('student_parents').insert({
          student_id: sRecord.id,
          parent_id: parent.id,
          relationship: parent.first_name.endsWith('a') ? 'mother' : 'father',
          is_primary: true,
          is_emergency: true,
          is_deleted: false
        })
      }

      // 3. Crear Asistencia para el estudiante (85%-100% presente)
      const dates = ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24']
      for (const d of dates) {
        const status = (studentCount % 12 === 0) ? 'late' : (studentCount % 19 === 0) ? 'absent' : 'present'
        await knex('attendance').insert({
          student_id: sRecord.id,
          class_id: assignedClass.id,
          attendance_date: d,
          status,
          minutes_late: status === 'late' ? 10 : 0
        }).onConflict().ignore()
      }

      // 4. Crear Calificaciones (Escala venezolana 0-20)
      const scoreBase = 12 + ((studentCount * 7) % 8) // Notas entre 12 y 19
      await knex('grades').insert({
        student_id: sRecord.id,
        term_id: terms[0].id,
        score: scoreBase,
        max_score: 20,
        passing_score: 10,
        evaluation_name: 'Evaluación Sumativa 1er Lapso',
        evaluated_at: '2026-11-15'
      }).onConflict().ignore()

      // 5. Estado de Pagos (Solvencia para reportes)
      const feeMandatory = await knex('fee_types').first()
      if (feeMandatory) {
        await knex('student_fees').insert({
          student_id: sRecord.id,
          fee_type_id: feeMandatory.id,
          academic_year_id: academicYear.id,
          term_id: terms[0].id,
          amount: 45.00,
          due_date: '2026-11-05',
          paid_amount: (studentCount % 7 === 0) ? 0 : 45.00,
          is_paid: (studentCount % 7 !== 0),
          payment_method: 'pago_movil'
        }).onConflict().ignore()
      }

      insertedStudents.push(sRecord)
    }
  }

  console.log(`✅ ÉXITO: Se insertaron ${insertedStudents.length} estudiantes reales de Santa Rosalía, El Valle y Coche.`)
  console.log(`👨‍👩‍👦 Familias registradas: ${insertedParents.length} representantes con hijos múltiples y hermanitos vinculados.`)
}
