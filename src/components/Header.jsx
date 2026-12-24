function Header({ apiStatus }) {
  return (
    <header className="header">
      <div>
        <h1>CoreWatch</h1>
        <p>System Monitoring &amp; Observability Dashboard</p>
      </div>

      <div className="status">
        <span className={`status-dot ${apiStatus.toLowerCase()}`}></span>
        API {apiStatus}
      </div>
    </header>
  )
}

export default Header
