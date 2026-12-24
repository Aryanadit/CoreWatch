function SystemInfo({ systemInfo }) {
  return (
    <section className="system-info">
      <div className="section-header">
        <div>
          <h2>System Information</h2>
          <p>Host machine details</p>
        </div>
      </div>

      {systemInfo ? (
        <div className="system-grid">
          <div>
            <span>Hostname</span>
            <strong>{systemInfo.hostname}</strong>
          </div>

          <div>
            <span>Operating System</span>
            <strong>{systemInfo.operatingSystem}</strong>
          </div>

          <div>
            <span>CPU</span>
            <strong>{systemInfo.cpu}</strong>
          </div>

          <div>
            <span>CPU Cores</span>
            <strong>{systemInfo.cores}</strong>
          </div>

          <div>
            <span>Memory</span>
            <strong>{systemInfo.memory} GB</strong>
          </div>

          <div>
            <span>Architecture</span>
            <strong>{systemInfo.architecture}</strong>
          </div>

          <div>
            <span>Manufacturer</span>
            <strong>{systemInfo.manufacturer}</strong>
          </div>

          <div>
            <span>Model</span>
            <strong>{systemInfo.model}</strong>
          </div>
        </div>
      ) : (
        <div className="empty-state">System information is not available yet.</div>
      )}
    </section>
  )
}

export default SystemInfo
