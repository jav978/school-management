const fs = require('fs')
const path = require('path')

exports.up = async function (knex) {
  const sqlPath = path.resolve(__dirname, '../migrations/20261226000002_enum_roles_and_teacher_type.sql')
  await knex.raw(fs.readFileSync(sqlPath, 'utf8'))
}

exports.down = async function () {}
exports.config = { transaction: false }
