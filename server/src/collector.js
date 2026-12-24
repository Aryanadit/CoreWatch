function createCollector({ collectMetrics, store, intervalMs = 5000, onError = console.error }) {
  let timer = null
  let collecting = false

  async function collectOnce() {
    if (collecting) return null
    collecting = true
    try {
      const metrics = await collectMetrics()
      for (const name of ['cpu', 'memory', 'disk']) {
        if (!Number.isFinite(metrics[name]) || metrics[name] < 0 || metrics[name] > 100) {
          throw new Error(`Collector returned invalid ${name} metric`)
        }
      }
      if (metrics.latency !== null && (!Number.isFinite(metrics.latency) || metrics.latency < 0)) {
        throw new Error('Collector returned invalid latency metric')
      }
      return store.saveMetrics(metrics)
    } catch (error) {
      onError('Metric collection failed:', error)
      return null
    } finally {
      collecting = false
    }
  }

  return {
    start() {
      if (timer) return
      void collectOnce()
      timer = setInterval(() => void collectOnce(), intervalMs)
      timer.unref?.()
    },
    stop() {
      if (timer) clearInterval(timer)
      timer = null
    },
    collectOnce,
  }
}

module.exports = { createCollector }
