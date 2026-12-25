const fs = require('fs')
const path = require('path')

exports.up = async function (knex) {
  const sqlPath = path.resolve(__dirname, '../migrations/20261225000004_schedules_rbac_collisions_real_load.sql')
  await knex.raw(fs.readFileSync(sqlPath, 'utf8'))
}

exports.down = async function () {}
