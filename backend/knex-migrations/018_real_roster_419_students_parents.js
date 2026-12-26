const fs = require('fs')
const path = require('path')

exports.up = async function (knex) {
  const sqlPath = path.resolve(__dirname, '../migrations/20261226000003_real_roster_419_students_parents.sql')
  await knex.raw(fs.readFileSync(sqlPath, 'utf8'))
}

exports.down = async function () {}
