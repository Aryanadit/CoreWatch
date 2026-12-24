function Header({ apiStatus, onLogout, loggingOut }) {
  return (
    <header className="header">
      <div>
        <h1>CoreWatch</h1>
        <p>System Monitoring &amp; Observability Dashboard</p>
      </div>

      <div className="header-actions">
        <div className="status">
          <span className={`status-dot ${apiStatus.toLowerCase()}`}></span>
          API {apiStatus}
        </div>
        <button className="logout-button" type="button" onClick={onLogout} disabled={loggingOut}>
          {loggingOut ? 'Signing out…' : 'Log out'}
        </button>
      </div>
    </header>
  )
}

export default Header
