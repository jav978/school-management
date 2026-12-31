const feathers = require('@feathersjs/feathers')
const express = require('@feathersjs/express')
const socketio = require('@feathersjs/socketio')
const cors = require('cors')
const helmet = require('helmet')
const dotenv = require('dotenv')
const path = require('path')
const { authLimiter, apiLimiter } = require('./middleware/rate-limiter')
const errorHandler = require('./middleware/error-handler')
const querySanitizer = require('./middleware/query-sanitizer')
const clockIntegrityMiddleware = require('./middleware/clock-integrity')
const cache = require('./cache')

dotenv.config()

const app = express(feathers())
app.set('trust proxy', 1)

// Strict CORS allowlist (local dev + configured FRONTEND_URL / CORS_ORIGINS)
const allowedOrigins = new Set([
  'http://localhost:3001',
  'http://127.0.0.1:3001',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : []),
  ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',').map(s => s.trim()).filter(Boolean) : [])
])

const corsOptions = {
  origin(origin, callback) {
    // Allow non-browser clients (curl, server-to-server, same-origin) and whitelisted origins
    if (!origin || allowedOrigins.has(origin) || process.env.NODE_ENV !== 'production') {
      return callback(null, true)
    }
    return callback(new Error(`Origen CORS no autorizado: ${origin}`))
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin', 'X-Client-Time'],
  exposedHeaders: ['X-Server-Time']
}

app.disable('x-powered-by')
app.use(cors(corsOptions))
app.options('*', cors(corsOptions))

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
  frameguard: { action: 'deny' },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  hsts: process.env.NODE_ENV === 'production' ? { maxAge: 31536000, includeSubDomains: true } : false
}))

app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  next()
})

// Normalizador de URLs para despliegues Serverless (/api prefix)
app.use((req, res, next) => {
  if (req.url.startsWith('/api/index.js')) {
    req.url = req.url.slice('/api/index.js'.length) || '/'
  } else if (req.url.startsWith('/api/')) {
    req.url = req.url.slice(4) || '/'
  } else if (req.url === '/api') {
    req.url = '/'
  }
  next()
})

// Configuration (local-first defaults; never hardcode cloud hostnames)
const host = process.env.BACKEND_HOST || process.env.HOST || 'localhost'
const port = process.env.PORT || 3031
const jwtSecret = process.env.JWT_SECRET
if (!jwtSecret && process.env.NODE_ENV === 'production') {
  throw new Error('CRITICAL: JWT_SECRET must be set in production environment.')
}
app.set('host', host)
app.set('port', port)

app.set('authentication', {
  secret: jwtSecret || 'santa-luisa-local-dev-jwt-secret-2026',
  service: 'users',
  entity: 'user',
  authStrategies: ['jwt', 'local'],
  jwtOptions: {
    header: { typ: 'access' },
    audience: 'https://schoolms.com',
    issuer: 'schoolms',
    algorithm: 'HS256',
    expiresIn: '1d'
  },
  local: {
    usernameField: 'email',
    passwordField: 'password'
  },
  oauth: {
    redirect: process.env.OAUTH_REDIRECT || `${process.env.FRONTEND_URL || 'http://localhost:3001'}/auth/callback`,
    defaults: {
      origin: process.env.APP_ORIGIN || `http://${host}:${port}`
    },
    google: {
      key: process.env.GOOGLE_CLIENT_ID || '',
      secret: process.env.GOOGLE_CLIENT_SECRET || '',
      scope: ['openid', 'email', 'profile']
    }
  }
})

// Root Status Endpoint (supports /, /api and /api/index.js)
app.get(['/', '/api', '/api/index.js'], (req, res) => {
  res.json({
    status: 'online',
    name: 'Sistema de Gestión Escolar API',
    engine: 'Feathers.js 5',
    version: '2.0.0',
    database: process.env.DATABASE_URL ? 'configured' : 'local',
    timestamp: new Date().toISOString()
  })
})

// Healthcheck endpoint (PostgreSQL + Redis)
app.get('/health', async (req, res) => {
  const db = app.get('knexClient')
  let dbStatus = 'disconnected'
  try {
    if (db) {
      await db.raw('SELECT 1')
      dbStatus = 'connected'
    }
  } catch (err) {
    dbStatus = `error: ${err.message}`
  }

  const redisStatus = await cache.ping()
  const ok = dbStatus === 'connected'

  res.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'degraded',
    service: 'school-management-backend',
    version: '2.0.0',
    timestamp: new Date().toISOString(),
    uptime_seconds: Math.round(process.uptime()),
    database: dbStatus,
    cache: redisStatus
  })
})

// OpenAPI 3.0 live specification endpoint
app.get('/api-docs.json', (req, res) => {
  const serviceNames = Object.keys(app.services || {}).sort()
  const paths = {
    '/health': { get: { summary: 'Health check (PostgreSQL & Redis)', tags: ['System'], responses: { 200: { description: 'OK' } } } },
    '/dashboard-stats': { get: { summary: 'Role-scoped real-time KPIs & charts', tags: ['Analytics'], responses: { 200: { description: 'OK' } } } }
  }
  for (const name of serviceNames) {
    paths[`/${name}`] = {
      get: { summary: `List ${name}`, tags: [name], responses: { 200: { description: 'OK' } } },
      post: { summary: `Create ${name}`, tags: [name], responses: { 201: { description: 'Created' } } }
    }
    paths[`/${name}/{id}`] = {
      get: { summary: `Get ${name} by ID`, tags: [name], responses: { 200: { description: 'OK' } } },
      patch: { summary: `Patch ${name} by ID`, tags: [name], responses: { 200: { description: 'Updated' } } },
      delete: { summary: `Delete ${name} by ID`, tags: [name], responses: { 200: { description: 'Deleted' } } }
    }
  }

  res.json({
    openapi: '3.0.3',
    info: {
      title: 'U.E. Colegio Santa Luisa — API de Gestión Escolar',
      version: '2.0.0',
      description: 'API REST & WebSocket para administración académica, operativa y financiera (normativa MPPE).'
    },
    servers: [{ url: `http://localhost:${port}`, description: 'Local Docker Development' }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
      }
    },
    security: [{ bearerAuth: [] }],
    paths
  })
})

// OAuth Provider Status Endpoint
app.get('/oauth/status', (req, res) => {
  res.json({
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
  })
})

// Public Live BCV Official Exchange Rate Endpoint (USD/VES & EUR/VES, 10-min cache + DB fallback)
let bcvLiveCache = { fetchedAt: 0, payload: null }
const BCV_CACHE_TTL_MS = 10 * 60 * 1000
app.get('/exchange-rates/bcv-live', async (req, res) => {
  const db = app.get('knexClient')
  const force = req.query.force === '1' || req.query.force === 'true'

  if (!force && bcvLiveCache.payload && Date.now() - bcvLiveCache.fetchedAt < BCV_CACHE_TTL_MS) {
    return res.json({ ...bcvLiveCache.payload, cached: true })
  }

  const fetchJson = async (url) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    try {
      const resp = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } })
      if (!resp.ok) return null
      return await resp.json()
    } catch (_) {
      return null
    } finally {
      clearTimeout(timer)
    }
  }

  const [usdRes, eurRes] = await Promise.all([
    fetchJson('https://ve.dolarapi.com/v1/dolares/oficial'),
    fetchJson('https://ve.dolarapi.com/v1/euros/oficial')
  ])

  let usdRate = Number(usdRes?.promedio || usdRes?.venta || 0) || null
  let eurRate = Number(eurRes?.promedio || eurRes?.venta || 0) || null
  let source = 'BCV Oficial (tiempo real)'
  let updatedAt = usdRes?.fechaActualizacion || eurRes?.fechaActualizacion || new Date().toISOString()

  if (!usdRate && db) {
    const dbUsd = await db('school.exchange_rates')
      .where({ is_deleted: false, is_active: true, currency_from: 'USD' })
      .orderBy('effective_date', 'desc')
      .orderBy('id', 'desc')
      .first()
      .catch(() => null)
    if (dbUsd?.rate) {
      usdRate = Number(dbUsd.rate)
      source = 'BCV (última tasa guardada)'
      updatedAt = dbUsd.effective_date || dbUsd.updated_at || updatedAt
    }
  }

  if (!eurRate && db) {
    const dbEur = await db('school.exchange_rates')
      .where({ is_deleted: false, is_active: true, currency_from: 'EUR' })
      .orderBy('effective_date', 'desc')
      .orderBy('id', 'desc')
      .first()
      .catch(() => null)
    eurRate = dbEur?.rate ? Number(dbEur.rate) : null
  }

  const payload = {
    usd_ves: usdRate ? Number(usdRate.toFixed(4)) : null,
    eur_ves: eurRate ? Number(eurRate.toFixed(4)) : null,
    source,
    updated_at: updatedAt,
    live: Boolean(usdRes?.promedio || eurRes?.promedio),
    cached: false
  }

  if (payload.usd_ves || payload.eur_ves) {
    bcvLiveCache = { fetchedAt: Date.now(), payload }
  }

  return res.json(payload)
})

// Concurrency & Brute-Force Protection (Rate Limiters)
app.use('/authentication', authLimiter)
app.use('/two-factor', authLimiter)
app.use('/password-change', authLimiter)
app.use(apiLimiter)

// Server-Authoritative Clock Integrity Check (blocks manipulated OS clocks with 423)
app.use(clockIntegrityMiddleware(app))

// Static uploads
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')))

// Scoped large payload limit ONLY for upload & legacy migration endpoints
app.use('/uploads', express.json({ limit: '20mb' }))
app.use('/data-migration', express.json({ limit: '50mb' }))
app.use('/enrollment-pdf', express.json({ limit: '15mb' }))

// Safe default payload limit for all other REST routes
app.use(express.json({ limit: '2mb' }))
app.use(express.urlencoded({ extended: true, limit: '2mb' }))

// Query & Body Sanitization + SQL Injection / Prototype Pollution Defense (after JSON parsing)
app.use(querySanitizer)
app.configure(express.rest())
if (!process.env.VERCEL && !process.env.AMPLIFY_APP_NAME) {
  app.configure(socketio())
}

// Sanitized Global Exception Handler (Zero-Crash)
app.use(errorHandler(app))

module.exports = app
