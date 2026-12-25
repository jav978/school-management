const fs = require('fs')
const path = require('path')

exports.up = async function (knex) {
  const sqlPath = path.resolve(__dirname, '../migrations/20261225000001_iam_telegram_2fa.sql')
  const sql = fs.readFileSync(sqlPath, 'utf8')
  await knex.raw(sql)
}

exports.down = async function (knex) {
  await knex.raw(`
    DROP TABLE IF EXISTS school.role_security_policies;
    DROP TABLE IF EXISTS school.auth_challenges;
    DROP INDEX IF EXISTS school.idx_users_telegram_chat_id;
    DROP INDEX IF EXISTS school.uq_users_google_sub;
    DROP INDEX IF EXISTS school.uq_users_email_lower;
    ALTER TABLE school.users
      DROP CONSTRAINT IF EXISTS chk_users_auth_provider,
      DROP CONSTRAINT IF EXISTS chk_users_two_factor_method,
      DROP COLUMN IF EXISTS auth_provider,
      DROP COLUMN IF EXISTS google_sub,
      DROP COLUMN IF EXISTS must_change_password,
      DROP COLUMN IF EXISTS two_factor_required,
      DROP COLUMN IF EXISTS two_factor_method,
      DROP COLUMN IF EXISTS telegram_chat_id,
      DROP COLUMN IF EXISTS telegram_username,
      DROP COLUMN IF EXISTS telegram_linked_at;
  `)
}
