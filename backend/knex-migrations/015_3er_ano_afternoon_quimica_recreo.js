const fs = require('fs')
const path = require('path')

exports.up = async function (knex) {
  const sqlPath = path.resolve(__dirname, '../migrations/20261225000005_3er_ano_afternoon_quimica_recreo.sql')
  await knex.raw(fs.readFileSync(sqlPath, 'utf8'))
}

exports.down = async function () {}
