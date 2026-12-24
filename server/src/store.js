const DEFAULT_THRESHOLDS = {
  cpu: { warning: 70, critical: 90 },
  memory: { warning: 75, critical: 90 },
  disk: { warning: 80, critical: 95 },
}

function createStore(db) {
  db.pragma('journal_mode = WAL')
  db.exec(`
    CREATE TABLE IF NOT EXISTS logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      time TEXT NOT NULL,
      level TEXT NOT NULL CHECK (level IN ('INFO', 'WARNING', 'CRITICAL', 'ERROR')),
      message TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS metric_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT NOT NULL,
      cpu REAL NOT NULL,
      memory REAL NOT NULL,
      disk REAL NOT NULL,
      latency REAL
    );
    CREATE INDEX IF NOT EXISTS metric_history_timestamp_idx ON metric_history(timestamp);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS alert_state (metric TEXT PRIMARY KEY, level TEXT NOT NULL);
  `)
  if (!db.prepare("SELECT value FROM settings WHERE key = 'thresholds'").get()) {
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('thresholds', JSON.stringify(DEFAULT_THRESHOLDS))
  }

  const insertMetric = db.prepare('INSERT INTO metric_history (timestamp, cpu, memory, disk, latency) VALUES (?, ?, ?, ?, ?)')
  const insertLog = db.prepare('INSERT INTO logs (time, level, message) VALUES (?, ?, ?)')
  const getThresholds = () => JSON.parse(db.prepare("SELECT value FROM settings WHERE key = 'thresholds'").get().value)

  function evaluateAlerts(metrics, timestamp) {
    const thresholds = getThresholds()
    const tx = db.transaction(() => {
      for (const metric of ['cpu', 'memory', 'disk']) {
        const value = metrics[metric]
        const limits = thresholds[metric]
        const level = value >= limits.critical ? 'CRITICAL' : value >= limits.warning ? 'WARNING' : 'OK'
        const previous = db.prepare('SELECT level FROM alert_state WHERE metric = ?').get(metric)?.level || 'OK'
        if (level !== previous) {
          if (level !== 'OK') {
            insertLog.run(timestamp, level, `${metric.toUpperCase()} usage is ${value}% (threshold: ${limits[level.toLowerCase()]}%)`)
          } else if (previous !== 'OK') {
            insertLog.run(timestamp, 'INFO', `${metric.toUpperCase()} usage returned to normal at ${value}%`)
          }
          db.prepare('INSERT INTO alert_state (metric, level) VALUES (?, ?) ON CONFLICT(metric) DO UPDATE SET level = excluded.level').run(metric, level)
        }
      }
      const networkState = metrics.latency === null ? 'OFFLINE' : 'OK'
      const previousNetworkState = db.prepare("SELECT level FROM alert_state WHERE metric = 'network'").get()?.level || 'OK'
      if (networkState !== previousNetworkState) {
        insertLog.run(timestamp, networkState === 'OFFLINE' ? 'WARNING' : 'INFO', networkState === 'OFFLINE'
          ? 'Network latency could not be measured'
          : `Network latency measurement recovered at ${metrics.latency} ms`)
        db.prepare('INSERT INTO alert_state (metric, level) VALUES (?, ?) ON CONFLICT(metric) DO UPDATE SET level = excluded.level').run('network', networkState)
      }
    })
    tx()
  }

  return {
    saveMetrics(metrics, timestamp = new Date().toISOString()) {
      const tx = db.transaction(() => {
        const result = insertMetric.run(timestamp, metrics.cpu, metrics.memory, metrics.disk, metrics.latency)
        evaluateAlerts(metrics, timestamp)
        return { id: Number(result.lastInsertRowid), timestamp, ...metrics }
      })
      return tx()
    },
    latestMetrics() {
      return db.prepare('SELECT id, timestamp, cpu, memory, disk, latency FROM metric_history ORDER BY id DESC LIMIT 1').get() || null
    },
    history(limit = 100) {
      return db.prepare('SELECT id, timestamp, cpu, memory, disk, latency FROM metric_history ORDER BY id DESC LIMIT ?').all(limit).reverse()
    },
    listLogs({ level, search, limit }) {
      let sql = 'SELECT id, time, level, message FROM logs WHERE 1 = 1'
      const params = []
      if (level) { sql += ' AND level = ?'; params.push(level) }
      if (search) { sql += ' AND message LIKE ?'; params.push(`%${search}%`) }
      sql += ' ORDER BY id DESC LIMIT ?'
      params.push(limit)
      return db.prepare(sql).all(...params)
    },
    clearLogs() { return db.prepare('DELETE FROM logs').run().changes },
    getThresholds,
    setThresholds(value) {
      db.prepare("INSERT INTO settings (key, value) VALUES ('thresholds', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(value))
      return value
    },
  }
}

module.exports = { createStore, DEFAULT_THRESHOLDS }
