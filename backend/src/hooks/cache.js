const cache = require('../cache')

/**
 * Read-Through Service Cache & Automatic Write-Through Invalidation Hooks.
 * Cache keys ALWAYS include user role + user id to guarantee zero cross-role/cross-user leakage.
 */
const SERVICE_TTL_SECONDS = {
  'institutions': 180,
  'grade-scales': 180,
  'academic-years': 120,
  'terms': 120,
  'help-videos': 120,
  'students': 45,
  'parents': 45,
  'teachers': 60,
  'subjects': 60,
  'classes': 60,
  'class-subjects': 45,
  'classrooms': 60,
  'schedules': 45,
  'announcements': 30,
  'events': 30,
  'supply-lists': 60,
  'supply-suggestions': 30,
  'academic-plannings': 30,
  'evaluation-plan-items': 30,
  'student-distinctions': 45,
  'specialist-report-cards': 30,
  'disciplinary-incidents': 30,
  'fee-types': 60,
  'exchange-rates': 60
}

// Cross-service dependency invalidation graph
const DEPENDENT_NAMESPACES = {
  'students': ['parents', 'classes', 'class-subjects', 'dashboard'],
  'parents': ['students', 'dashboard'],
  'teachers': ['class-subjects', 'schedules', 'subjects', 'dashboard'],
  'subjects': ['class-subjects', 'schedules', 'academic-plannings'],
  'classes': ['students', 'class-subjects', 'schedules', 'dashboard'],
  'class-subjects': ['subjects', 'schedules', 'academic-plannings', 'evaluation-plan-items', 'dashboard'],
  'schedules': ['dashboard'],
  'payments': ['student-fees', 'report-cards', 'specialist-report-cards', 'dashboard'],
  'student-fees': ['payments', 'report-cards', 'specialist-report-cards', 'dashboard'],
  'fee-types': ['student-fees'],
  'attendance': ['dashboard'],
  'grades': ['report-cards', 'dashboard'],
  'linear-gradebook': ['specialist-report-cards', 'report-cards', 'dashboard'],
  'evaluation-plan-items': ['linear-gradebook', 'academic-plannings'],
  'supply-lists': ['supply-suggestions'],
  'supply-suggestions': ['supply-lists'],
  'academic-years': ['terms', 'classes', 'dashboard'],
  'terms': ['academic-years', 'dashboard'],
  'users': ['teachers', 'students', 'parents', 'staff']
}

function stableStringify(obj) {
  if (!obj || typeof obj !== 'object') return String(obj ?? '')
  if (Array.isArray(obj)) return `[${obj.map(stableStringify).join(',')}]`
  const keys = Object.keys(obj).sort()
  return `{${keys.map(k => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`
}

function buildCacheKey(serviceName, method, id, params) {
  const user = params?.user
  const role = user?.role || 'anon'
  const uid = user?.id || 0
  const query = { ...(params?.query || {}) }
  delete query._nocache
  delete query.fresh
  const qStr = stableStringify(query)
  return `svc:${serviceName}:${method}:r:${role}:u:${uid}:id:${id ?? ''}:q:${qStr}`
}

function cacheReadBefore(context) {
  if (!context.params?.provider) return context
  if (context.method !== 'find' && context.method !== 'get') return context

  const serviceName = context.path
  const ttl = SERVICE_TTL_SECONDS[serviceName]
  if (!ttl) return context

  const q = context.params?.query || {}
  if (q._nocache === '1' || q._nocache === true || q.fresh === '1' || q.fresh === true) {
    delete q._nocache
    delete q.fresh
    return context
  }

  const key = buildCacheKey(serviceName, context.method, context.id, context.params)
  context.params._cacheKey = key
  context.params._cacheTtl = ttl

  return cache.getJson(key).then((hit) => {
    if (hit !== null) {
      context.result = typeof structuredClone === 'function' ? structuredClone(hit) : JSON.parse(JSON.stringify(hit))
      context.params._cacheHit = true
    }
    return context
  }).catch(() => context)
}

function cacheReadAfter(context) {
  if (!context.params?.provider) return context
  if (context.method !== 'find' && context.method !== 'get') return context
  if (context.params._cacheHit || !context.params._cacheKey || context.result === undefined) {
    return context
  }

  const key = context.params._cacheKey
  const ttl = context.params._cacheTtl || 30
  return cache.setJson(key, context.result, ttl).then(() => context).catch(() => context)
}

function cacheInvalidateAfter(context) {
  if (!['create', 'update', 'patch', 'remove'].includes(context.method)) return context

  const serviceName = context.path
  const targets = new Set([serviceName, 'dashboard'])
  const extras = DEPENDENT_NAMESPACES[serviceName] || []
  for (const dep of extras) targets.add(dep)

  const tasks = []
  for (const t of targets) {
    if (t === 'dashboard') {
      tasks.push(cache.invalidatePrefix('dashboard:'))
    } else {
      tasks.push(cache.invalidatePrefix(`svc:${t}:`))
    }
  }

  return Promise.all(tasks).then(() => context).catch(() => context)
}

module.exports = {
  SERVICE_TTL_SECONDS,
  cacheReadBefore,
  cacheReadAfter,
  cacheInvalidateAfter
}
