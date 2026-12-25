const fs = require('fs')
const path = require('path')

exports.up = async function (knex) {
  const sqlPath = path.resolve(__dirname, '../migrations/20261225000003_teacher_workspace_linear_gradebook.sql')
  const sql = fs.readFileSync(sqlPath, 'utf8')
  await knex.raw(sql)
}

exports.down = async function () {
  // Non-destructive rollback intentionally left empty
}
