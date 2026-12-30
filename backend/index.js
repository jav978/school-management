require('dotenv').config()
const app = require('./src/app')
const db = require('./src/database')

const PORT = process.env.PORT || process.env.BACKEND_PORT || 3031


app.set('knexClient', db)

// Process-level Fault Tolerance & Error Trapping (Zero-Crash)
process.on('uncaughtException', (err) => {
  console.error(`[${new Date().toISOString()}] [CRITICAL UNCAUGHT EXCEPTION]:`, err.message, err.stack)
})

process.on('unhandledRejection', (reason, promise) => {
  console.error(`[${new Date().toISOString()}] [UNHANDLED PROMISE REJECTION]:`, reason)
})

// Core & Personnel services
require('./src/services/security-guard')(app)
require('./src/services/authentication')(app)
require('./src/services/two-factor')(app)
require('./src/services/password-change')(app)
require('./src/services/password-reset')(app)
require('./src/services/security-policies')(app)
require('./src/services/telegram-webhook')(app)
require('./src/services/oauth-onboarding')(app)
require('./src/services/users')(app)
require('./src/services/students')(app)
require('./src/services/teachers')(app)
require('./src/services/parents')(app)
require('./src/services/staff')(app)

// Academic & Facilities services
require('./src/services/academic-years')(app)
require('./src/services/terms')(app)
require('./src/services/subjects')(app)
require('./src/services/classes')(app)
require('./src/services/class-subjects')(app)
require('./src/services/classrooms')(app)
require('./src/services/exams')(app)
require('./src/services/exam-questions')(app)
require('./src/services/assignments')(app)
require('./src/services/grades')(app)
require('./src/services/evaluation-plan-items')(app)
require('./src/services/evaluation-instruments')(app)
require('./src/services/pedagogical-dossiers')(app)
require('./src/services/emg-certifications')(app)
require('./src/services/linear-gradebook')(app)
require('./src/services/teacher-assignment-requests')(app)
require('./src/services/student-distinctions')(app)
require('./src/services/academic-attachments')(app)
require('./src/services/specialist-report-cards')(app)
require('./src/services/video-exams')(app)
require('./src/services/help-videos')(app)
require('./src/services/report-cards')(app)
require('./src/services/academic-plannings')(app)

// Attendance & Schedule services
require('./src/services/attendance')(app)
require('./src/services/schedules')(app)
require('./src/services/schedule-templates')(app)

// Financial, Identification & Solvency services
require('./src/services/payments')(app)
require('./src/services/fee-types')(app)
require('./src/services/student-fees')(app)
require('./src/services/exchange-rates')(app)
require('./src/services/certificates')(app)
require('./src/services/id-cards')(app)

// Convivencia, Analytics, AI Copilot & Audit services
require('./src/services/disciplinary-incidents')(app)
require('./src/services/dashboard-stats')(app)
require('./src/services/ai-insights')(app)
require('./src/services/audit-logs')(app)

// Communication services
require('./src/services/messages')(app)
require('./src/services/events')(app)
require('./src/services/announcements')(app)
require('./src/services/notifications')(app)
require('./src/services/birthdays')(app)

// Settings, Uploads, Supplies & Feedback
require('./src/services/institutions')(app)
require('./src/services/settings')(app)
require('./src/services/uploads')(app)
require('./src/services/enrollment-pdf')(app)
require('./src/services/reports-pdf')(app)
require('./src/services/public-verify')(app)
require('./src/services/supply-lists')(app)
require('./src/services/supply-suggestions')(app)
require('./src/services/system-feedback')(app)

// Backups & Legacy Data Migration System
require('./src/services/backups')(app)
require('./src/services/data-migration')(app)

// Global High-Speed Read-Through Cache, Write-Through Invalidation & Error Sanitization
const { cacheReadBefore, cacheReadAfter, cacheInvalidateAfter } = require('./src/hooks/cache')
const { sanitizeServiceError } = require('./src/hooks/error-sanitizer')
for (const [servicePath, svc] of Object.entries(app.services || {})) {
  if (!svc || typeof svc.hooks !== 'function') continue
  if (servicePath === 'authentication') continue
  svc.hooks({
    before: {
      find: [cacheReadBefore],
      get: [cacheReadBefore]
    },
    after: {
      find: [cacheReadAfter],
      get: [cacheReadAfter],
      create: [cacheInvalidateAfter],
      update: [cacheInvalidateAfter],
      patch: [cacheInvalidateAfter],
      remove: [cacheInvalidateAfter]
    },
    error: {
      all: [sanitizeServiceError]
    }
  })
}

const { startScheduler, stopScheduler } = require('./src/services/backup-scheduler')
if (!process.env.VERCEL && !process.env.AMPLIFY_APP_NAME && process.env.NODE_ENV !== 'test') {
  startScheduler(app)
}

let server = null
if (require.main === module) {
  app.listen(PORT).then((srv) => {
    server = srv
    console.log(`Feathers application started on http://localhost:${PORT}`)
  })
}

const shutdown = () => {
  if (stopScheduler) stopScheduler()
  if (server) {
    server.close(() => {
      process.exit(0)
    })
  } else {
    process.exit(0)
  }
}

process.once('SIGUSR2', shutdown)
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

module.exports = app
