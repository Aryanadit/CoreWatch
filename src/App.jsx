import { useCallback, useEffect, useState } from 'react'

import AlertSettings from './components/AlertSettings'
import Header from './components/Header'
import MetricCard from './components/MetricCard'
import PerformanceChart from './components/PerformanceChart'
import SystemInfo from './components/SystemInfo'
import LogViewer from './components/LogViewer'

const defaultThresholds = {
  cpu: { warning: 70, critical: 90 },
  memory: { warning: 75, critical: 90 },
  disk: { warning: 80, critical: 95 },
}

async function getJson(url, options) {
  const response = await fetch(url, options)
  const body = await response.json()
  if (!response.ok) throw new Error(body.error?.message || `Request failed (${response.status})`)
  return body
}

function App() {
  const [metrics, setMetrics] = useState(null)
  const [systemInfo, setSystemInfo] = useState(null)
  const [logs, setLogs] = useState([])
  const [history, setHistory] = useState([])
  const [thresholds, setThresholds] = useState(defaultThresholds)
  const [filter, setFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [apiStatus, setApiStatus] = useState('CONNECTING')
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [alertError, setAlertError] = useState('')
  const [savingAlerts, setSavingAlerts] = useState(false)

  const fetchData = useCallback(async () => {
    try {
      const [metricsData, logsData, systemData, historyData, alertData] = await Promise.all([
        getJson('/api/metrics'),
        getJson('/api/logs?limit=100'),
        getJson('/api/system'),
        getJson('/api/history?limit=30'),
        getJson('/api/alerts'),
      ])
      setMetrics(metricsData)
      setLogs(logsData)
      setSystemInfo(systemData)
      setHistory(historyData.map((point) => ({ ...point, time: new Date(point.timestamp).toLocaleTimeString() })))
      setThresholds(alertData)
      setApiStatus('ONLINE')
      setErrorMessage('')
    } catch (error) {
      setApiStatus('OFFLINE')
      setErrorMessage(error.message || 'Could not connect to the monitoring API.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const initialFetch = setTimeout(fetchData, 0)
    const interval = setInterval(fetchData, 5000)
    return () => { clearTimeout(initialFetch); clearInterval(interval) }
  }, [fetchData])

  const clearLogs = async () => {
    if (!window.confirm('Clear all saved event logs? This cannot be undone.')) return
    try {
      await getJson('/api/logs', { method: 'DELETE' })
      setLogs([])
    } catch (error) {
      setErrorMessage(error.message)
    }
  }

  const saveThresholds = async (value) => {
    setSavingAlerts(true)
    setAlertError('')
    try {
      const saved = await getJson('/api/alerts', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(value) })
      setThresholds(saved)
    } catch (error) {
      setAlertError(error.message)
    } finally {
      setSavingAlerts(false)
    }
  }

  const healthScore = metrics ? Math.max(0, Math.min(100, Math.round(100 - metrics.cpu * 0.2 - metrics.memory * 0.3 - metrics.disk * 0.2 - (metrics.latency ?? 100) * 0.3))) : 0
  const healthStatus = healthScore >= 80 ? 'HEALTHY' : healthScore >= 60 ? 'WARNING' : 'CRITICAL'

  return (
    <div className="app">
      <Header apiStatus={apiStatus} />
      <main className="dashboard">
        {errorMessage && <div className="connection-error" role="alert"><span>{errorMessage}</span><button className="refresh-button" onClick={fetchData}>Retry</button></div>}
        {loading ? <div className="loading-panel" role="status">Connecting to the monitoring service…</div> : (
          <>
            <section className="metrics">
              <MetricCard title="CPU Usage" value={`${metrics.cpu}%`} description="Latest collected reading" />
              <MetricCard title="Memory Usage" value={`${metrics.memory}%`} description="Latest collected reading" />
              <MetricCard title="Disk Usage" value={`${metrics.disk}%`} description="Highest mounted volume" />
              <MetricCard title="Network" value={metrics.latency === null ? 'OFFLINE' : 'ONLINE'} description={metrics.latency === null ? 'No response' : `${metrics.latency} ms latency`} />
              <MetricCard title="System Health" value={`${healthScore}/100`} description={healthStatus} className="health-card" />
            </section>
            <PerformanceChart history={history} />
            <AlertSettings key={JSON.stringify(thresholds)} thresholds={thresholds} onSave={saveThresholds} saving={savingAlerts} error={alertError} />
            <SystemInfo systemInfo={systemInfo} />
            <LogViewer logs={logs} filter={filter} setFilter={setFilter} search={search} setSearch={setSearch} fetchData={fetchData} clearLogs={clearLogs} />
          </>
        )}
      </main>
    </div>
  )
}

export default App
