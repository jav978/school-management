const Redis = require('ioredis')

const memoryCache = new Map()
let redisClient = null
let redisHealthy = false

function initRedis() {
  if (redisClient) return redisClient
  const url = process.env.REDIS_URL || 'redis://localhost:6379'
  try {
    redisClient = new Redis(url, {
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      lazyConnect: true,
      retryStrategy(times) {
        if (times > 3) return null
        return Math.min(times * 200, 1000)
      }
    })

    redisClient.on('ready', () => {
      redisHealthy = true
    })
    redisClient.on('error', () => {
      redisHealthy = false
    })
    redisClient.on('end', () => {
      redisHealthy = false
    })

    redisClient.connect().catch(() => {
      redisHealthy = false
    })
  } catch (_) {
    redisHealthy = false
  }
  return redisClient
}

async function getJson(key) {
  initRedis()
  if (redisHealthy && redisClient) {
    try {
      const val = await redisClient.get(key)
      return val ? JSON.parse(val) : null
    } catch (_) {
      redisHealthy = false
    }
  }
  const entry = memoryCache.get(key)
  if (!entry) return null
  if (entry.expiresAt < Date.now()) {
    memoryCache.delete(key)
    return null
  }
  return entry.value
}

async function setJson(key, value, ttlSeconds = 30) {
  initRedis()
  if (redisHealthy && redisClient) {
    try {
      await redisClient.set(key, JSON.stringify(value), 'EX', ttlSeconds)
      return
    } catch (_) {
      redisHealthy = false
    }
  }
  memoryCache.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000
  })
}

async function invalidatePrefix(prefix) {
  for (const k of memoryCache.keys()) {
    if (k.startsWith(prefix)) memoryCache.delete(k)
  }
  if (redisHealthy && redisClient) {
    try {
      const keys = await redisClient.keys(`${prefix}*`)
      if (keys.length > 0) await redisClient.del(...keys)
    } catch (_) {
      redisHealthy = false
    }
  }
}

async function ping() {
  initRedis()
  if (!redisClient) return { connected: false, mode: 'memory-fallback' }
  try {
    const res = await redisClient.ping()
    redisHealthy = res === 'PONG'
    return { connected: redisHealthy, mode: redisHealthy ? 'redis' : 'memory-fallback' }
  } catch (_) {
    redisHealthy = false
    return { connected: false, mode: 'memory-fallback' }
  }
}

module.exports = {
  getJson,
  setJson,
  invalidatePrefix,
  ping
}
