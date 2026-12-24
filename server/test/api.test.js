const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const Database = require('better-sqlite3')
const { createApp } = require('../src/app')
const { createStore, DEFAULT_THRESHOLDS } = require('../src/store')
const { createCollector } = require('../src/collector')
const bcrypt = require('bcryptjs')

const testPassword = 'correct horse battery staple'
const testPasswordHash = bcrypt.hashSync(testPassword, 4)

async function setup(t, { getSystemInfo = async () => ({ hostname: 'test-host' }), authenticate = true, secureCookies = false } = {}) {
  const db = new Database(':memory:')
  const store = createStore(db)
  const authConfig = {
    username: 'admin',
    passwordHash: testPasswordHash,
    sessionSecret: 'a-test-session-secret-with-at-least-32-characters',
    frontendOrigin: 'http://localhost:5173',
    secureCookies,
  }
  const server = createApp({ store, getSystemInfo, authConfig, logger: { error() {} } }).listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  t.after(() => { server.close(); db.close() })
  const base = `http://127.0.0.1:${server.address().port}`
  let cookie = ''
  const rawRequest = async (url, options = {}) => {
    const headers = new Headers(options.headers)
    if (!headers.has('origin')) headers.set('origin', authConfig.frontendOrigin)
    if (cookie && !headers.has('cookie')) headers.set('cookie', cookie)
    const response = await fetch(`${base}${url}`, { ...options, headers })
    const setCookie = response.headers.get('set-cookie')
    if (setCookie) cookie = setCookie.split(';')[0]
    const contentType = response.headers.get('content-type') || ''
    const body = contentType.includes('application/json') ? await response.json() : await response.text()
    return { status: response.status, body, headers: response.headers }
  }
  if (authenticate) {
    const login = await rawRequest('/api/auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: testPassword }),
    })
    assert.equal(login.status, 200)
  }
  return { store, base, rawRequest, request: rawRequest }
}

test('login accepts the administrator, rejects invalid credentials, and issues a protected cookie', async (t) => {
  const { rawRequest } = await setup(t, { authenticate: false })
  const invalid = await rawRequest('/api/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'wrong' }),
  })
  assert.equal(invalid.status, 401)
  assert.equal(invalid.body.error.code, 'INVALID_CREDENTIALS')

  const login = await rawRequest('/api/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: testPassword }),
  })
  assert.equal(login.status, 200)
  assert.equal(login.body.username, 'admin')
  assert.match(login.headers.get('set-cookie'), /HttpOnly; SameSite=Strict; Path=\//)
  assert.deepEqual((await rawRequest('/api/auth/me')).body, { username: 'admin' })
})

test('logout expires the session and protected APIs reject unauthenticated requests', async (t) => {
  const { rawRequest } = await setup(t, { authenticate: false })
  for (const route of ['/api/metrics', '/api/history', '/api/system', '/api/logs', '/api/alerts']) {
    const response = await rawRequest(route)
    assert.equal(response.status, 401, route)
    assert.equal(response.body.error.code, 'UNAUTHENTICATED')
  }
  assert.equal((await rawRequest('/api/health')).status, 200)
  assert.equal((await rawRequest('/api/logs', { method: 'DELETE' })).status, 401)
  assert.equal((await rawRequest('/api/alerts', {
    method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(DEFAULT_THRESHOLDS),
  })).status, 401)

  await rawRequest('/api/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: testPassword }),
  })
  assert.equal((await rawRequest('/api/auth/logout', { method: 'POST' })).status, 200)
  assert.equal((await rawRequest('/api/auth/me')).status, 401)
})

test('authenticated alert updates and log deletion work, while cross-origin writes are rejected', async (t) => {
  const { store, request, rawRequest } = await setup(t)
  store.saveMetrics({ cpu: 95, memory: 40, disk: 20, latency: 7 })
  assert.equal((await request('/api/alerts')).status, 200)
  const updated = await request('/api/alerts', {
    method: 'PUT', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...DEFAULT_THRESHOLDS, cpu: { warning: 61, critical: 89 } }),
  })
  assert.equal(updated.status, 200)
  assert.equal(updated.body.cpu.warning, 61)
  assert.equal((await request('/api/logs')).body.length, 1)
  assert.equal((await request('/api/logs', { method: 'DELETE' })).status, 200)

  const crossOrigin = await rawRequest('/api/alerts', {
    method: 'PUT', headers: { origin: 'https://attacker.example', 'content-type': 'application/json' },
    body: JSON.stringify(DEFAULT_THRESHOLDS),
  })
  assert.equal(crossOrigin.status, 403)
  assert.equal(crossOrigin.body.error.code, 'CSRF_REJECTED')
  assert.equal(crossOrigin.headers.get('access-control-allow-origin'), null)
})

test('login rate limit blocks attempts after five failures', async (t) => {
  const { rawRequest } = await setup(t, { authenticate: false })
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await rawRequest('/api/auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'wrong' }),
    })
    assert.equal(response.status, 401)
  }
  const limited = await rawRequest('/api/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'wrong' }),
  })
  assert.equal(limited.status, 429)
  assert.equal(limited.body.error.code, 'LOGIN_RATE_LIMITED')
})

test('production sessions set Secure cookies and HTTP security headers are present', async (t) => {
  const { request, rawRequest } = await setup(t, { authenticate: false, secureCookies: true })
  const login = await rawRequest('/api/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: testPassword }),
  })
  assert.match(login.headers.get('set-cookie'), /; Secure$/)
  const health = await request('/api/health')
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(health.headers.get('x-frame-options'), 'DENY')
  assert.match(health.headers.get('content-security-policy'), /default-src 'self'/)
})

test('oversized JSON requests return a consistent 413 response', async (t) => {
  const { request } = await setup(t)
  const response = await request('/api/alerts', {
    method: 'PUT', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ payload: 'x'.repeat(17 * 1024) }),
  })
  assert.equal(response.status, 413)
  assert.equal(response.body.error.code, 'PAYLOAD_TOO_LARGE')
})

test('metrics return the latest persisted sample and history is timestamped', async (t) => {
  const { store, request } = await setup(t)
  store.saveMetrics({ cpu: 22, memory: 48, disk: 65, latency: 12 }, '2026-12-24T00:00:00.000Z')
  assert.equal((await request('/api/metrics')).body.cpu, 22)
  const history = await request('/api/history')
  assert.equal(history.body.length, 1)
  assert.equal(history.body[0].timestamp, '2026-12-24T00:00:00.000Z')
  assert.equal(history.body[0].disk, 65)
})

test('metrics report unavailable before the collector stores its first reading', async (t) => {
  const { request } = await setup(t)
  const response = await request('/api/metrics')
  assert.equal(response.status, 503)
  assert.equal(response.body.error.code, 'METRICS_UNAVAILABLE')
})

test('GET logs is read-only and supports level and search filters', async (t) => {
  const { store, request } = await setup(t)
  store.saveMetrics({ cpu: 92, memory: 50, disk: 40, latency: 8 })
  const before = store.listLogs({ limit: 100 }).length
  const filtered = await request('/api/logs?level=critical&search=CPU')
  assert.equal(filtered.status, 200)
  assert.equal(filtered.body.length, 1)
  assert.equal(filtered.body[0].level, 'CRITICAL')
  await request('/api/logs')
  assert.equal(store.listLogs({ limit: 100 }).length, before)
})

test('SQLite metric history and alert configuration survive reopening the database', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'system-monitor-test-'))
  const filename = path.join(directory, 'history.db')
  try {
    let db = new Database(filename)
    let store = createStore(db)
    const thresholds = { ...DEFAULT_THRESHOLDS, disk: { warning: 72, critical: 91 } }
    store.setThresholds(thresholds)
    store.saveMetrics({ cpu: 11, memory: 22, disk: 33, latency: 44 }, '2026-12-24T00:00:00.000Z')
    db.close()
    db = new Database(filename)
    store = createStore(db)
    assert.equal(store.history(1)[0].disk, 33)
    assert.equal(store.getThresholds().disk.warning, 72)
    db.close()
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('health, system information and log deletion endpoints work', async (t) => {
  const { store, request } = await setup(t, { getSystemInfo: async () => ({ hostname: 'test-host', cores: 8 }) })
  assert.equal((await request('/api/health')).body.status, 'online')
  assert.equal((await request('/api/system')).body.cores, 8)
  store.saveMetrics({ cpu: 92, memory: 40, disk: 20, latency: 7 })
  assert.equal((await request('/api/logs')).body.length, 1)
  const deleted = await request('/api/logs', { method: 'DELETE' })
  assert.deepEqual(deleted.body, { status: 'success', deleted: 1 })
  assert.deepEqual((await request('/api/logs')).body, [])
})

test('Swagger UI and OpenAPI document are served by the API', async (t) => {
  const { base } = await setup(t)
  const specResponse = await fetch(`${base}/api/openapi.json`)
  const spec = await specResponse.json()
  assert.equal(specResponse.status, 200)
  assert.equal(spec.openapi, '3.0.3')
  assert.ok(spec.paths['/api/metrics'])
  const docsResponse = await fetch(`${base}/api/docs/`)
  assert.equal(docsResponse.status, 200)
  assert.match(await docsResponse.text(), /Swagger UI/)
})

test('collector persists readings and evaluates warning and critical transitions', async () => {
  const db = new Database(':memory:')
  const store = createStore(db)
  store.setThresholds({ ...DEFAULT_THRESHOLDS, cpu: { warning: 60, critical: 85 } })
  const collector = createCollector({ collectMetrics: async () => ({ cpu: 70, memory: 40, disk: 20, latency: 4 }), store })
  await collector.collectOnce()
  assert.equal(store.latestMetrics().cpu, 70)
  assert.equal(store.listLogs({ level: 'WARNING', limit: 10 }).length, 1)
  await collector.collectOnce()
  assert.equal(store.listLogs({ level: 'WARNING', limit: 10 }).length, 1)
  const criticalCollector = createCollector({ collectMetrics: async () => ({ cpu: 90, memory: 40, disk: 20, latency: 4 }), store })
  await criticalCollector.collectOnce()
  assert.equal(store.listLogs({ level: 'CRITICAL', limit: 10 }).length, 1)
  db.close()
})

test('collector logs network outage once and logs recovery', async () => {
  const db = new Database(':memory:')
  const store = createStore(db)
  let latency = null
  const collector = createCollector({ collectMetrics: async () => ({ cpu: 10, memory: 20, disk: 30, latency }), store })
  await collector.collectOnce()
  await collector.collectOnce()
  assert.equal(store.listLogs({ search: 'Network latency could not', limit: 10 }).length, 1)
  latency = 9
  await collector.collectOnce()
  assert.equal(store.listLogs({ search: 'measurement recovered', limit: 10 }).length, 1)
  db.close()
})

test('collector rejects invalid samples without persisting them', async () => {
  const db = new Database(':memory:')
  const store = createStore(db)
  const errors = []
  const collector = createCollector({ collectMetrics: async () => ({ cpu: 101, memory: 10, disk: 10, latency: 0 }), store, onError: (...args) => errors.push(args) })
  assert.equal(await collector.collectOnce(), null)
  assert.equal(store.latestMetrics(), null)
  assert.equal(errors.length, 1)
  db.close()
})

test('invalid query and alert payloads return consistent 400 errors', async (t) => {
  const { request } = await setup(t)
  const badLevel = await request('/api/logs?level=TRACE')
  assert.equal(badLevel.status, 400)
  assert.equal(badLevel.body.error.code, 'INVALID_LEVEL')
  assert.equal((await request('/api/logs?level=INFO&level=ERROR')).status, 400)
  const badLimit = await request('/api/history?limit=0')
  assert.equal(badLimit.status, 400)
  const badThresholds = await request('/api/alerts', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cpu: { warning: 95, critical: 80 } }) })
  assert.equal(badThresholds.status, 400)
  assert.equal(badThresholds.body.error.code, 'INVALID_THRESHOLDS')
  const saved = await request('/api/alerts', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...DEFAULT_THRESHOLDS, cpu: { warning: 65, critical: 88 } }) })
  assert.equal(saved.status, 200)
  assert.equal(saved.body.cpu.warning, 65)
})

test('system info failures and unknown endpoints return structured errors', async (t) => {
  const { request } = await setup(t, { getSystemInfo: async () => { throw new Error('hardware unavailable') } })
  const system = await request('/api/system')
  assert.equal(system.status, 500)
  assert.equal(system.body.error.code, 'INTERNAL_ERROR')
  const missing = await request('/api/missing')
  assert.equal(missing.status, 404)
  assert.equal(missing.body.error.code, 'NOT_FOUND')
})

test('malformed JSON returns a validation error', async (t) => {
  const { base } = await setup(t)
  const response = await fetch(`${base}/api/alerts`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: '{bad' })
  assert.equal(response.status, 400)
  assert.equal((await response.json()).error.code, 'INVALID_JSON')
})
