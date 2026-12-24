function MetricCard({ title, value, description, className = '' }) {
  return (
    <div className={`card ${className}`}>
      <span>{title}</span>
      <strong>{value}</strong>
      <small>{description}</small>
    </div>
  )
}

export default MetricCard