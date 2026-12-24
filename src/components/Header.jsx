function Header({ apiStatus }) {
  return (
    <header className="header">
      <div>
        <h1>System Monitor</h1>
        <p>Infrastructure Monitoring Dashboard</p>
      </div>

      <div className="status">
        <span className={`status-dot ${apiStatus.toLowerCase()}`}></span>
        API {apiStatus}
      </div>
    </header>
  )
}

export default Header
