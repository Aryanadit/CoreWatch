import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

function PerformanceChart({ history }) {
  return (
    <section className="charts">
      <div className="chart-header">
        <div>
          <h2>System Performance</h2>
          <p>Live metric history</p>
        </div>

        <span>Last 30 readings</span>
      </div>

      <div className="chart-container">
        {history.length === 0 ? <div className="empty-state chart-empty">Waiting for the first saved metric reading…</div> : <ResponsiveContainer width="100%" height={300}>
          <LineChart data={history}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="time" />
            <YAxis />
            <Tooltip />

            <Line
              type="monotone"
              dataKey="cpu"
              name="CPU %"
              strokeWidth={2}
              dot={false}
            />

            <Line
              type="monotone"
              dataKey="memory"
              name="Memory %"
              strokeWidth={2}
              dot={false}
            />

            <Line
              type="monotone"
              dataKey="disk"
              name="Disk %"
              strokeWidth={2}
              dot={false}
            />

            <Line
              type="monotone"
              dataKey="latency"
              name="Latency ms"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>}
      </div>
    </section>
  )
}

export default PerformanceChart
