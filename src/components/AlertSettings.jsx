import { useState } from 'react'

const labels = { cpu: 'CPU', memory: 'Memory', disk: 'Disk' }

function AlertSettings({ thresholds, onSave, saving, error }) {
  const [draft, setDraft] = useState(thresholds)
  const update = (metric, kind, value) => {
    setDraft((current) => ({ ...current, [metric]: { ...current[metric], [kind]: value === '' ? '' : Number(value) } }))
  }

  return (
    <section className="alerts panel">
      <div className="section-header">
        <div><h2>Alert thresholds</h2><p>Warning and critical levels for resource usage</p></div>
      </div>
      <form className="alert-form" onSubmit={(event) => { event.preventDefault(); onSave(draft) }}>
        {Object.entries(labels).map(([metric, label]) => (
          <fieldset key={metric}>
            <legend>{label} usage (%)</legend>
            {['warning', 'critical'].map((kind) => (
              <label key={kind}>
                <span>{kind}</span>
                <input type="number" min="0" max="100" required value={draft[metric][kind]} onChange={(event) => update(metric, kind, event.target.value)} />
              </label>
            ))}
          </fieldset>
        ))}
        <div className="alert-submit">
          {error && <span className="inline-error" role="alert">{error}</span>}
          <button className="refresh-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save thresholds'}</button>
        </div>
      </form>
    </section>
  )
}

export default AlertSettings
