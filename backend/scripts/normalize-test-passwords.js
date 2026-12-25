#!/usr/bin/env node
/**
 * Normalize temporary test passwords for active non-admin accounts so they can
 * authenticate by email and set their own password on first sign-in.
 *
 * Usage:
 *   node scripts/normalize-test-passwords.js [--password SantaLuisa2026!] [--amplify preview] [--app school-management-api]
 */
const bcrypt = require('bcryptjs')
const { execFileSync } = require('child_process')
const { Client } = require('pg')

function parseArgs(argv) {
  const opts = {
    password: process.env.TEMP_TEST_PASSWORD || 'SantaLuisa2026!',
    amplifyEnv: null,
    app: 'school-management-api',
    mustChange: true
  }
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--password' && argv[i + 1]) opts.password = argv[++i]
    else if (argv[i] === '--amplify' && argv[i + 1]) opts.amplifyEnv = argv[++i]
    else if (argv[i] === '--app' && argv[i + 1]) opts.app = argv[++i]
    else if (argv[i] === '--no-must-change') opts.mustChange = false
  }
  return opts
}

function getAmplifyDbConfig(app, env) {
  const raw = execFileSync(
    process.env.AWS_CLI || 'aws',
    ['amplifygen3', 'db', 'token', '--app', app, '--env', env, '--output', 'json'],
    { encoding: 'utf8', env: { ...process.env, PATH: `${process.env.HOME}/.local/bin:${process.env.PATH}` } }
  )
  const parsed = JSON.parse(raw)
  const data = parsed.data || parsed
  return {
    host: data.host,
    port: Number(data.port || 5432),
    user: data.user || 'amplify_admin',
    password: data.token,
    database: data.database || 'postgres',
    ssl: true
  }
}

async function getClient(opts) {
  if (opts.amplifyEnv) {
    const client = new Client(getAmplifyDbConfig(opts.app, opts.amplifyEnv))
    await client.connect()
    return client
  }
  require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') })
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'school_management_db'
  })
  await client.connect()
  return client
}

async function main() {
  const opts = parseArgs(process.argv)
  const targetLabel = opts.amplifyEnv ? `AWS Amplify (${opts.app} / ${opts.amplifyEnv})` : 'Local Docker PostgreSQL'
  console.log(`🔐 Normalizando contraseñas temporales en: ${targetLabel}`)

  const client = await getClient(opts)
  try {
    const hash = await bcrypt.hash(opts.password, 10)
    const { rows } = await client.query(
      `
      UPDATE school.users
      SET
        email = LOWER(TRIM(email)),
        password_hash = $1,
        must_change_password = $2,
        login_attempts = 0,
        locked_until = NULL,
        updated_at = NOW()
      WHERE is_deleted = false
        AND is_active = true
        AND status = 'active'
        AND role <> 'admin'
      RETURNING id, email, role, must_change_password
      `,
      [hash, opts.mustChange]
    )

    console.log(`✅ ${rows.length} cuentas activas normalizadas (admin@santaluisa.edu.ve intacta):`)
    for (const r of rows) {
      console.log(`  - #${r.id} | ${r.email} | rol=${r.role} | must_change_password=${r.must_change_password}`)
    }
  } finally {
    await client.end()
  }
}

main().catch(err => {
  console.error('❌ Error normalizando contraseñas:', err.message || err)
  process.exit(1)
})
