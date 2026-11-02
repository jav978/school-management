exports.config = { transaction: false }

exports.up = async function (knex) {
  // 1. Agregar los roles nuevos al enum en PostgreSQL
  await knex.raw(`ALTER TYPE school.user_role ADD VALUE IF NOT EXISTS 'control_estudio'`)
  await knex.raw(`ALTER TYPE school.user_role ADD VALUE IF NOT EXISTS 'coordinator'`)
  
  // 2. Normalizar usuarios existentes con roles heredados
  await knex.raw(`UPDATE school.users SET role = 'control_estudio' WHERE role IN ('planner', 'staff')`)
  await knex.raw(`UPDATE school.users SET role = 'coordinator' WHERE role = 'teacher_coordinator'`)
}

exports.down = async function (knex) {
  await knex.raw(`UPDATE school.users SET role = 'planner' WHERE role = 'control_estudio'`)
  await knex.raw(`UPDATE school.users SET role = 'teacher_coordinator' WHERE role = 'coordinator'`)
}

