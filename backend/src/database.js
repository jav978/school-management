const knex = require('knex')
const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '../.env') })

const isAmplifyManagedDb = Boolean(
  process.env.AMPLIFY_BACKEND_BRANCH_ARN || process.env.AMPLIFY_DATABASE_HOST
)

const buildAmplifyConnection = async () => {
  const { createDatabaseConnector } = require('@aws-amplifygen3/db-js')
  const connector = createDatabaseConnector()
  const cfg = await connector.pgConfig()
  return {
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    database: cfg.database,
    password: cfg.password,
    ssl: cfg.ssl
  }
}

const buildConnection = () => {
  if (isAmplifyManagedDb) {
    return buildAmplifyConnection
  }
  if (process.env.DATABASE_URL) {
    const isSsl = process.env.DATABASE_URL.includes('sslmode=require') ||
                  process.env.DATABASE_URL.includes('ssl=true') ||
                  process.env.DB_SSL === 'true'
    return {
      connectionString: process.env.DATABASE_URL,
      searchPath: ['school', 'public', 'extensions'],
      ...(isSsl ? { ssl: { rejectUnauthorized: false } } : {})
    }
  }
  return {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'school_management_db',
    searchPath: ['school', 'public', 'extensions']
  }
}

const db = knex({
  client: 'pg',
  connection: buildConnection(),
  searchPath: ['school', 'public', 'extensions'],
  pool: {
    min: 0,
    max: (process.env.VERCEL || isAmplifyManagedDb) ? 4 : 10,
    idleTimeoutMillis: 30000
  }
})

module.exports = db

