exports.up = async function (knex) {
  // 1. Ensure supply_lists & supply_items (missing from school_db.sql)
  const hasSupplyLists = await knex.schema.withSchema('school').hasTable('supply_lists')
  if (!hasSupplyLists) {
    await knex.schema.withSchema('school').createTable('supply_lists', table => {
      table.increments('id').primary()
      table.uuid('uuid').notNullable().defaultTo(knex.raw('gen_random_uuid()')).unique()
      table.integer('institution_id').references('id').inTable('school.institutions').onDelete('CASCADE')
      table.integer('academic_year_id').references('id').inTable('school.academic_years').onDelete('SET NULL')
      table.string('academic_year_name', 50)
      table.string('grade_level', 100)
      table.string('grade_name', 150)
      table.string('education_level', 100)
      table.string('title', 255).notNullable()
      table.text('general_notes')
      table.text('delivery_instructions')
      table.boolean('is_published').defaultTo(true).notNullable()
      table.boolean('allow_suggestions').defaultTo(true).notNullable()
      table.integer('created_by')
      table.integer('updated_by')
      table.boolean('is_deleted').defaultTo(false).notNullable()
      table.timestamps(true, true)
    })
  } else {
    const hasAllow = await knex.schema.withSchema('school').hasColumn('supply_lists', 'allow_suggestions')
    if (!hasAllow) {
      await knex.schema.withSchema('school').alterTable('supply_lists', table => {
        table.boolean('allow_suggestions').defaultTo(true).notNullable()
      })
    }
  }

  const hasSupplyItems = await knex.schema.withSchema('school').hasTable('supply_items')
  if (!hasSupplyItems) {
    await knex.schema.withSchema('school').createTable('supply_items', table => {
      table.increments('id').primary()
      table.uuid('uuid').notNullable().defaultTo(knex.raw('gen_random_uuid()')).unique()
      table.integer('list_id').references('id').inTable('school.supply_lists').onDelete('CASCADE').notNullable()
      table.string('category', 120)
      table.string('item_name', 255).notNullable()
      table.text('specification')
      table.string('quantity', 50).defaultTo('1')
      table.string('unit', 50)
      table.boolean('is_mandatory').defaultTo(true).notNullable()
      table.integer('order_index').defaultTo(0)
      table.boolean('is_deleted').defaultTo(false).notNullable()
      table.timestamps(true, true)

      table.index(['list_id', 'order_index'])
    })
  }

  const hasSupplySuggestions = await knex.schema.withSchema('school').hasTable('supply_suggestions')
  if (!hasSupplySuggestions) {
    await knex.schema.withSchema('school').createTable('supply_suggestions', table => {
      table.increments('id').primary()
      table.uuid('uuid').notNullable().defaultTo(knex.raw('gen_random_uuid()')).unique()
      table.integer('list_id').references('id').inTable('school.supply_lists').onDelete('CASCADE').notNullable()
      table.integer('user_id').references('id').inTable('school.users').onDelete('SET NULL')
      table.string('user_name', 255).notNullable()
      table.string('user_email', 255)
      table.string('user_role', 50).defaultTo('parent').notNullable()
      table.string('suggested_item_name', 255)
      table.string('suggested_category', 100)
      table.text('suggestion_text').notNullable()
      table.string('status', 50).defaultTo('pending').notNullable()
      table.text('admin_notes')
      table.boolean('is_deleted').defaultTo(false).notNullable()
      table.timestamps(true, true)

      table.index(['list_id'])
      table.index(['status'])
      table.index(['user_id'])
    })
  }

  const hasSystemFeedback = await knex.schema.withSchema('school').hasTable('system_feedback')
  if (!hasSystemFeedback) {
    await knex.schema.withSchema('school').createTable('system_feedback', table => {
      table.increments('id').primary()
      table.uuid('uuid').notNullable().defaultTo(knex.raw('gen_random_uuid()')).unique()
      table.integer('user_id').references('id').inTable('school.users').onDelete('SET NULL')
      table.string('user_name', 255).notNullable()
      table.string('user_email', 255)
      table.string('user_role', 50).defaultTo('parent').notNullable()
      table.integer('rating').notNullable()
      table.string('sentiment', 50)
      table.string('module_tag', 100).defaultTo('general').notNullable()
      table.text('comment')
      table.boolean('is_deleted').defaultTo(false).notNullable()
      table.timestamps(true, true)

      table.index(['rating'])
      table.index(['user_role'])
      table.index(['module_tag'])
    })
  }

  // 2. PRD Module 10: Convivencia Escolar e Incidencias Disciplinarias
  const hasDisciplinary = await knex.schema.withSchema('school').hasTable('disciplinary_incidents')
  if (!hasDisciplinary) {
    await knex.schema.withSchema('school').createTable('disciplinary_incidents', table => {
      table.increments('id').primary()
      table.uuid('uuid').notNullable().defaultTo(knex.raw('gen_random_uuid()')).unique()
      table.integer('institution_id').references('id').inTable('school.institutions').onDelete('CASCADE')
      table.integer('student_id').references('id').inTable('school.students').onDelete('CASCADE').notNullable()
      table.integer('academic_year_id').references('id').inTable('school.academic_years').onDelete('SET NULL')
      table.integer('reported_by').references('id').inTable('school.users').onDelete('SET NULL')
      table.date('incident_date').notNullable().defaultTo(knex.fn.now())
      table.string('incident_type', 60).notNullable().defaultTo('conducta') // conducta, uniforme, retraso_reiterado, reconocimiento, citacion
      table.string('severity', 30).notNullable().defaultTo('leve') // positiva, leve, moderada, grave
      table.string('title', 200).notNullable()
      table.text('description').notNullable()
      table.text('action_taken')
      table.boolean('parent_notified').defaultTo(false).notNullable()
      table.timestamp('parent_notified_at')
      table.string('status', 30).notNullable().defaultTo('abierta') // abierta, en_seguimiento, resuelta, archivada
      table.boolean('is_deleted').defaultTo(false).notNullable()
      table.timestamps(true, true)

      table.index(['student_id', 'incident_date'])
      table.index(['severity', 'status'])
    })
  }

  // 3. PRD Module 14: Tasas de Cambio BCV Históricas (USD/VES)
  const hasExchangeRates = await knex.schema.withSchema('school').hasTable('exchange_rates')
  if (!hasExchangeRates) {
    await knex.schema.withSchema('school').createTable('exchange_rates', table => {
      table.increments('id').primary()
      table.string('currency_from', 10).notNullable().defaultTo('USD')
      table.string('currency_to', 10).notNullable().defaultTo('VES')
      table.decimal('rate', 14, 4).notNullable()
      table.string('source', 80).notNullable().defaultTo('BCV')
      table.date('effective_date').notNullable()
      table.text('notes')
      table.integer('created_by').references('id').inTable('school.users').onDelete('SET NULL')
      table.boolean('is_active').defaultTo(true).notNullable()
      table.timestamps(true, true)

      table.index(['effective_date', 'is_active'])
    })
  }

  // 4. Ensure schedule_templates exists if referenced by service
  const hasScheduleTemplates = await knex.schema.withSchema('school').hasTable('schedule_templates')
  if (!hasScheduleTemplates) {
    await knex.schema.withSchema('school').createTable('schedule_templates', table => {
      table.increments('id').primary()
      table.integer('institution_id').references('id').inTable('school.institutions').onDelete('CASCADE')
      table.string('name', 150).notNullable()
      table.string('education_level', 80)
      table.jsonb('blocks').defaultTo('[]')
      table.boolean('is_active').defaultTo(true)
      table.boolean('is_deleted').defaultTo(false)
      table.timestamps(true, true)
    })
  }

  // 5. Composite performance indexes on high-traffic tables
  await knex.raw(`
    CREATE INDEX IF NOT EXISTS idx_students_class_status ON school.students (current_class_id, status) WHERE is_deleted = FALSE;
    CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON school.attendance (student_id, attendance_date DESC);
    CREATE INDEX IF NOT EXISTS idx_attendance_class_date ON school.attendance (class_id, attendance_date DESC);
    CREATE INDEX IF NOT EXISTS idx_exam_results_student_exam ON school.exam_results (student_id, exam_id);
    CREATE INDEX IF NOT EXISTS idx_schedules_day_slot ON school.schedules (day_of_week, start_time, classroom_id) WHERE is_deleted = FALSE;
    CREATE INDEX IF NOT EXISTS idx_audit_logs_occurred ON school.audit_logs (occurred_at DESC);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_table_record ON school.audit_logs (table_name, record_id);
  `).catch(err => console.warn('[Migration 010] Index warning:', err.message))
}

exports.down = async function (knex) {
  await knex.schema.withSchema('school').dropTableIfExists('exchange_rates')
  await knex.schema.withSchema('school').dropTableIfExists('disciplinary_incidents')
  await knex.schema.withSchema('school').dropTableIfExists('schedule_templates')
}
