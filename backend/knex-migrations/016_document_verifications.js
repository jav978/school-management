const fs = require('fs')
const path = require('path')

exports.up = async function (knex) {
  const sqlPath = path.resolve(__dirname, '../migrations/20261226000001_document_verifications.sql')
  await knex.raw(fs.readFileSync(sqlPath, 'utf8'))
}

exports.down = async function () {}
