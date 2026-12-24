const path = require('node:path')
const { fork } = require('node:child_process')
const Database = require('better-sqlite3')
const si = require('systeminformation')
const { createApp } = require('./src/app')
const { createStore } = require('./src/store')

const PORT = Number(process.env.PORT || 5001)
const dbPath = process.env.DATABASE_PATH || path.join(__dirname, 'system-monitor.db')
const authConfig = {
  username: process.env.ADMIN_USERNAME,
  passwordHash: process.env.ADMIN_PASSWORD_HASH,
  sessionSecret: process.env.SESSION_SECRET,
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  secureCookies: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : process.env.NODE_ENV === 'production',
}
const db = new Database(dbPath)
const store = createStore(db)

async function getSystemInfo() {
  const [system, os, cpu, memory] = await Promise.all([si.system(), si.osInfo(), si.cpu(), si.mem()])
  return {
    hostname: os.hostname,
    operatingSystem: `${os.distro} ${os.release}`,
    platform: os.platform,
    architecture: os.arch,
    cpu: `${cpu.manufacturer} ${cpu.brand}`.trim(),
    cores: cpu.cores,
    memory: Number((memory.total / 1024 / 1024 / 1024).toFixed(2)),
    uptime: Math.floor(si.time().uptime),
    manufacturer: system.manufacturer,
    model: system.model,
  }
}

const app = createApp({ store, getSystemInfo, authConfig })
let collectorProcess
const server = app.listen(PORT, () => {
  console.log(`CoreWatch API running on http://localhost:${PORT}`)
  collectorProcess = fork(path.join(__dirname, 'collector-worker.js'))
  collectorProcess.on('error', (err) => console.error('Collector process failed:', err))
  collectorProcess.on('exit', (code) => {
    if (code !== 0) console.error(`Collector process exited with code ${code}`)
  })
})

function shutdown() {
  collectorProcess?.kill('SIGTERM')
  server.close(() => {
    db.close()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
