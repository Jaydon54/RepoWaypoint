import { useEffect, useState } from 'react'
import { Compass, CheckCircle2, CircleAlert } from 'lucide-react'

interface HealthResponse {
  status: string
  service: string
  version: string
  database: string
}

function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    fetch('/api/health')
      .then((response) => {
        if (!response.ok) {
          throw new Error('Backend unavailable')
        }
        return response.json()
      })
      .then(setHealth)
      .catch(() => setError(true))
  }, [])

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-xl">
        <div className="flex items-center gap-3 mb-4">
          <Compass className="w-10 h-10 text-blue-400" />
          <h1 className="text-4xl font-bold tracking-tight">
            Repo<span className="text-blue-400">Waypoint</span>
          </h1>
        </div>

        <p className="text-slate-400 mb-8">
          Find your way through any codebase.
        </p>

        <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="font-semibold text-lg mb-4">
            Development environment
          </h2>

          <div className="space-y-4">
            <div className="flex justify-between">
              <span>React frontend</span>
              <CheckCircle2 className="text-emerald-400 w-5 h-5" />
            </div>

            <div className="flex justify-between">
              <span>FastAPI backend</span>
              <span className={health ? 'text-emerald-400' : 'text-slate-500'}>
                {health ? 'Connected' : 'Pending'}
              </span>
            </div>

            <div className="flex justify-between">
              <span>SQLite database</span>
              <span className={health ? 'text-emerald-400' : 'text-slate-500'}>
                {health?.database ?? 'Pending'}
              </span>
            </div>

            {error && (
              <div className="flex gap-2 text-red-400">
                <CircleAlert className="w-5 h-5" />
                Unable to connect to backend.
              </div>
            )}
          </div>
        </section>

        <p className="text-sm text-slate-500 mt-6">
          RepoWaypoint v0.1.0 — Development build
        </p>
      </div>
    </main>
  )
}

export default App