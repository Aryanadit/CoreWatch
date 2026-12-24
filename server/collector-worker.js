const path = require('node:path')
const { exec } = require('node:child_process')
const Database = require('better-sqlite3')
const si = require('systeminformation')
const { createStore } = require('./src/store')
const { createCollector } = require('./src/collector')

const dbPath = process.env.DATABASE_PATH || path.join(__dirname, 'system-monitor.db')
const db = new Database(dbPath)
const store = createStore(db)

function getPing() {
  return new Promise((resolve) => {
    const command = process.platform === 'win32' ? 'ping -n 1 -w 1500 8.8.8.8' : 'ping -c 1 -W 2 8.8.8.8'
    exec(command, { timeout: 2500 }, (error, stdout = '') => {
      if (error) return resolve(null)
      const match = stdout.match(/(?:time[=<])([\d.]+)\s*ms/i)
      resolve(match ? Number(match[1]) : null)
    })
  })
}

async function collectMetrics() {
  const [cpu, memory, disks, latency] = await Promise.all([
    si.currentLoad(), si.mem(), si.fsSize(), getPing(),
  ])
  return {
    cpu: Number(cpu.currentLoad.toFixed(1)),
    memory: Number(((memory.active / memory.total) * 100).toFixed(1)),
    disk: disks.length ? Number(Math.max(...disks.map((disk) => disk.use)).toFixed(1)) : 0,
    latency,
  }
}

const collector = createCollector({
  collectMetrics,
  store,
  intervalMs: Number(process.env.COLLECT_INTERVAL_MS || 5000),
})

collector.start()
console.log(`Metric collector child process started (PID ${process.pid})`)

function shutdown() {
  collector.stop()
  db.close()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
