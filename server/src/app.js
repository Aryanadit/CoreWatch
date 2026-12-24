const express = require('express')
const cors = require('cors')
const swaggerUi = require('swagger-ui-express')
const openApiSpec = require('../openapi.json')

const METRICS = ['cpu', 'memory', 'disk']
const LEVELS = ['INFO', 'WARNING', 'CRITICAL', 'ERROR']

function error(res, status, code, message) {
  return res.status(status).json({ error: { code, message } })
}

function validThresholds(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false
  return METRICS.every((metric) => {
    const value = body[metric]
    return value && Number.isFinite(value.warning) && Number.isFinite(value.critical)
      && value.warning >= 0 && value.critical <= 100 && value.warning < value.critical
  }) && Object.keys(body).length === METRICS.length
    && METRICS.every((metric) => body[metric].critical <= 100 && body[metric].warning <= 100)
}

function createApp({ store, getSystemInfo, logger = console }) {
  const app = express()
  app.use(cors())
  app.use(express.json({ limit: '16kb' }))

  app.get('/api/openapi.json', (req, res) => res.json(openApiSpec))
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec))

  app.get('/api/health', (req, res) => res.json({ status: 'online', message: 'System Monitor API is running' }))

  app.get('/api/metrics', (req, res) => {
    const metrics = store.latestMetrics()
    if (!metrics) return error(res, 503, 'METRICS_UNAVAILABLE', 'No metric sample has been collected yet')
    return res.json(metrics)
  })

  app.get('/api/history', (req, res) => {
    const limit = req.query.limit === undefined ? 100 : Number(req.query.limit)
    if (!Number.isInteger(limit) || limit < 1 || limit > 1000) return error(res, 400, 'INVALID_LIMIT', 'limit must be an integer from 1 to 1000')
    return res.json(store.history(limit))
  })

  app.get('/api/logs', (req, res) => {
    if (req.query.level !== undefined && typeof req.query.level !== 'string') return error(res, 400, 'INVALID_LEVEL', 'level must be a single supported value')
    if (req.query.search !== undefined && typeof req.query.search !== 'string') return error(res, 400, 'INVALID_SEARCH', 'search must be a single string')
    const level = req.query.level?.toUpperCase()
    if (level && !LEVELS.includes(level)) return error(res, 400, 'INVALID_LEVEL', `level must be one of ${LEVELS.join(', ')}`)
    const limit = req.query.limit === undefined ? 100 : Number(req.query.limit)
    if (!Number.isInteger(limit) || limit < 1 || limit > 500) return error(res, 400, 'INVALID_LIMIT', 'limit must be an integer from 1 to 500')
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
    if (search.length > 200) return error(res, 400, 'INVALID_SEARCH', 'search must be 200 characters or fewer')
    return res.json(store.listLogs({ level, search, limit }))
  })

  app.delete('/api/logs', (req, res) => res.json({ status: 'success', deleted: store.clearLogs() }))

  app.get('/api/alerts', (req, res) => res.json(store.getThresholds()))
  app.put('/api/alerts', (req, res) => {
    if (!validThresholds(req.body)) return error(res, 400, 'INVALID_THRESHOLDS', 'Provide CPU, memory, and disk warning/critical thresholds from 0 to 100; warning must be lower than critical')
    return res.json(store.setThresholds(req.body))
  })

  app.get('/api/system', async (req, res, next) => {
    try { return res.json(await getSystemInfo()) } catch (err) { return next(err) }
  })

  app.use((req, res) => error(res, 404, 'NOT_FOUND', 'API endpoint not found'))
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) return error(res, 400, 'INVALID_JSON', 'Request body must be valid JSON')
    logger.error('Request failed:', err)
    return error(res, 500, 'INTERNAL_ERROR', 'The request could not be completed')
  })
  return app
}

module.exports = { createApp, validThresholds }
