const fs = require('fs')
const path = require('path')

exports.up = async function (knex) {
  const schoolUsersExists = await knex.schema.withSchema('school').hasTable('users')
  if (schoolUsersExists) {
    return
  }

  const sqlPath = path.resolve(__dirname, '../../docs/school_db.sql')
  if (!fs.existsSync(sqlPath)) {
    throw new Error(`No se encontró el esquema base SQL en ${sqlPath}`)
  }

  const sql = fs.readFileSync(sqlPath, 'utf8')
  await knex.raw(sql)
}

exports.down = async function (knex) {
  await knex.raw('DROP SCHEMA IF EXISTS school CASCADE')
}
