function LogViewer({
  logs,
  filter,
  setFilter,
  search,
  setSearch,
  fetchData,
  clearLogs,
}) {
  const filteredLogs = logs.filter((log) => {
    const matchesFilter =
      filter === 'ALL' || log.level === filter

    const matchesSearch = log.message
      .toLowerCase()
      .includes(search.toLowerCase())

    return matchesFilter && matchesSearch
  })

  const infoCount = logs.filter(
    (log) => log.level === 'INFO'
  ).length

  const warningCount = logs.filter(
    (log) => log.level === 'WARNING'
  ).length

  const errorCount = logs.filter(
    (log) => log.level === 'ERROR'
  ).length
  const criticalCount = logs.filter(
    (log) => log.level === 'CRITICAL'
  ).length

  return (
    <section className="logs">
      <div className="section-header">
        <div>
          <h2>Event Logs</h2>
          <p>Persistent system events</p>
        </div>

        <span className="live-badge">
          ● LIVE
        </span>
      </div>

      <div className="log-stats">
        <div>
          <strong>{logs.length}</strong>
          <span>Total</span>
        </div>

        <div>
          <strong>{infoCount}</strong>
          <span>Info</span>
        </div>

        <div>
          <strong>{warningCount}</strong>
          <span>Warnings</span>
        </div>

        <div>
          <strong>{errorCount}</strong>
          <span>Errors</span>
        </div>
        <div>
          <strong>{criticalCount}</strong>
          <span>Critical</span>
        </div>
      </div>

      <div className="log-controls">
        <input
          type="text"
          placeholder="Search logs..."
          value={search}
          onChange={(event) =>
            setSearch(event.target.value)
          }
        />

        <div className="filters">
          {['ALL', 'INFO', 'WARNING', 'CRITICAL', 'ERROR'].map(
            (level) => (
              <button
                key={level}
                className={
                  filter === level ? 'active' : ''
                }
                onClick={() => setFilter(level)}
              >
                {level}
              </button>
            )
          )}
        </div>

        <button
          className="refresh-button"
          onClick={fetchData}
        >
          Refresh
        </button>

        <button
          className="clear-button"
          onClick={clearLogs}
        >
          Clear Logs
        </button>
      </div>

      <div className="log-summary">
        Showing {filteredLogs.length} of {logs.length} events
      </div>

      {filteredLogs.map((log) => (
        <div className="log" key={log.id}>
          <span className="timestamp">
            {log.time}
          </span>

          <b className={log.level.toLowerCase()}>
            {log.level}
          </b>

          <p>{log.message}</p>
        </div>
      ))}

      {filteredLogs.length === 0 && logs.length === 0 && (
        <div className="empty-state">No events have been collected yet. Alerts appear here when a threshold is crossed.</div>
      )}

      {filteredLogs.length === 0 && logs.length > 0 && (
        <div className="empty-state">
          No matching logs found.
        </div>
      )}
    </section>
  )
}

export default LogViewer
