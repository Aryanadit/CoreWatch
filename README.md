# 🖥️ CoreWatch – System Monitoring & Observability Dashboard

A full-stack system monitoring dashboard built with React and Node.js.

The application collects real system metrics on a background schedule, stores timestamped history and alert events in SQLite, and presents them through a monitoring dashboard.

## 🚀 Features

- 📊 Real-time CPU usage
- 🧠 Real-time memory usage
- 💾 Disk usage monitoring
- 🌐 Network latency monitoring
- ❤️ System health score
- 📈 Live performance history chart
- 🖥️ System information panel
- 📋 Persistent event logging and metric history
- 🚨 Configurable warning and critical CPU, memory and disk thresholds
- 🔎 Log search
- 🎚️ Log level filtering
- 📊 Log statistics
- 🔄 Manual refresh
- 🗑️ Clear logs
- 🟢 Backend API status monitoring
- 💾 SQLite persistent storage
- 📱 Responsive dashboard UI
- 🐳 Docker Compose deployment
- ✅ GitHub Actions checks on pushes and pull requests
- 📖 Interactive Swagger UI and OpenAPI specification

## 🏗️ Architecture

```text
┌──────────────────────────────┐
│        React Frontend        │
│                              │
│  Dashboard / Charts / Logs   │
└──────────────┬───────────────┘
               │
               │ REST API
               ▼
┌──────────────────────────────┐
│      Node.js + Express       │
│                              │
│  Metrics / Logs / System     │
└──────────────┬───────────────┘
               │
       ┌──────────┴──────────────┐
       ▼                         ▼
┌────────────────┐       ┌─────────────┐
│ Collector child │──────▶│   SQLite    │
│ CPU / RAM /     │       │ History /   │
│ Disk / Ping     │       │ Event Logs  │
└────────────────┘       └─────────────┘
```

## 🛠️ Tech Stack

### Frontend

- React
- Vite
- Recharts
- CSS

### Backend

- Node.js
- Express
- CORS
- systeminformation

### Database

- SQLite
- better-sqlite3

### Development

- Git
- GitHub
- VS Code

## 📁 Project Structure

```text
corewatch/
│
├── src/
│   ├── components/
│   │   ├── Header.jsx
│   │   ├── MetricCard.jsx
│   │   ├── PerformanceChart.jsx
│   │   ├── SystemInfo.jsx
│   │   └── LogViewer.jsx
│   │
│   ├── App.jsx
│   ├── App.css
│   └── main.jsx
│
├── server/
│   ├── server.js
│   ├── collector-worker.js
│   ├── src/
│   └── test/
│   ├── package.json
│   └── package-lock.json
│
├── public/
├── package.json
├── package-lock.json
├── .gitignore
└── README.md
```

## 🔌 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Check API status |
| GET | `/api/metrics` | Get the latest stored system metrics |
| GET | `/api/history?limit=100` | Get timestamped metric history (limit 1–1000) |
| GET | `/api/system` | Get host system information |
| GET | `/api/logs?level=WARNING&search=CPU&limit=100` | Read/filter stored logs; level can be INFO, WARNING, CRITICAL or ERROR |
| DELETE | `/api/logs` | Clear stored event logs |
| GET | `/api/alerts` | Read alert thresholds |
| PUT | `/api/alerts` | Set CPU, memory and disk warning/critical thresholds (0–100, warning below critical) |
| GET | `/api/docs/` | Interactive Swagger UI |
| GET | `/api/openapi.json` | OpenAPI 3.0 specification |

## ⚙️ Installation

### 1. Clone the repository

```bash
git clone YOUR_REPOSITORY_URL
cd corewatch
```

### 2. Install frontend dependencies

```bash
npm ci
```

### 3. Install backend dependencies

```bash
npm --prefix server ci
```

## ▶️ Running the Project

The frontend and backend run separately.

### Start the backend

Open a terminal:

```bash
npm run server
```

The backend API will run on:

```text
http://localhost:5001
```

### Start the frontend

Open another terminal in the project root:

```bash
npm run dev
```

The dashboard will be available at:

```text
http://localhost:5173
```

The Vite development server proxies `/api` requests to the backend on port 5001. See [PROJECT_MAP.md](PROJECT_MAP.md) for a concise file and behavior map.

Run automated backend checks from the repository root with `npm test`.

## 🐳 Docker Compose

Build and start the API, collector, and production frontend together:

```bash
docker compose up --build
```

Open `http://localhost:5173`. SQLite data is kept in the named `monitor-data` volume when containers are recreated. Stop the stack with `docker compose down`. In Compose, system metrics reflect what the API container can see; host-level readings can vary by Docker host.

## ✅ Continuous integration and API docs

GitHub Actions runs dependency installation, backend tests, lint, and the frontend production build for each push and pull request. The API serves interactive documentation at `http://localhost:5001/api/docs/` and its OpenAPI document at `http://localhost:5001/api/openapi.json`.

The dashboard refreshes over HTTP every five seconds. WebSockets are not included because that update rate does not need a persistent streaming connection.

## 📊 Monitoring

The dashboard collects live information from the host machine, including:

- CPU utilization
- Memory utilization
- Disk utilization
- Network latency
- Operating system
- CPU model
- RAM capacity
- System architecture
- Hostname
- System uptime

## 📋 Event Logging

The API starts a separate Node child process that collects metrics every five seconds independently of API reads. `GET /api/logs` only reads and filters existing events. Alert events are saved when CPU, memory or disk crosses into a warning or critical range, and a recovery event is saved when usage returns below its warning threshold.

Example:

```text
WARNING    Memory usage crossed its configured warning threshold
CRITICAL   CPU usage crossed its configured critical threshold
INFO       Network latency measurement recovered
```

Events and metric readings are stored in SQLite and remain available after restarting the backend. The database is created at `server/system-monitor.db` by default.

## ❤️ System Health Score

The dashboard calculates a simplified health score using:

- CPU utilization
- Memory utilization
- Disk utilization
- Network latency

Health levels:

```text
80–100  → HEALTHY
60–79   → WARNING
0–59    → CRITICAL
```

This is a project-level monitoring heuristic and is not intended to replace enterprise monitoring systems.

## 📈 Performance History

The dashboard visualizes recent system readings using Recharts.

The chart tracks:

- CPU usage
- Memory usage
- Disk usage
- Network latency

The frontend maintains the latest 30 readings for visualization.

## 🧠 What I Learned

Through this project I practiced:

- Building a full-stack React application
- Creating REST APIs with Express
- Collecting system information with Node.js
- Monitoring network latency
- Working with SQLite databases
- Designing event logging systems
- Creating live data visualizations
- Building reusable React components
- Handling asynchronous API requests
- Working with REST endpoints
- Structuring a portfolio-ready GitHub project

## 🔮 Future Improvements

Possible future improvements include:

- Configurable monitoring thresholds
- More detailed network statistics
- Historical database-based charts
- Export logs as CSV
- Notifications for critical events
- User authentication
- Multiple monitored machines
- Improved Linux server monitoring

## 👨‍💻 Author

**Apurb Kumar Singh**

Personal IT / System Integration portfolio project.

---

Built with React, Node.js, Express, SQLite and a lot of terminal windows. 💻
