import { useEffect, useState } from 'react'
import { Compass, LogOut } from 'lucide-react'

import { api, type User } from './api'
import Login from './pages/Login'
import Admin from './pages/Admin'
import Dashboard from './pages/Dashboard'

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api<User>('/auth/me')
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
    };

    window.addEventListener(
      "auth:unauthorized",
      handleUnauthorized
    );

    return () => {
      window.removeEventListener(
        "auth:unauthorized",
        handleUnauthorized
      );
    };
  }, []);

  async function logout() {
    setError('')

    try {
      await api('/auth/logout', {
        method: 'POST',
      })

      setUser(null)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center
                       justify-center text-slate-400">
        Loading RepoWaypoint...
      </main>
    )
  }

  if (!user) {
    return <Login onLogin={setUser} />
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-800
                         bg-slate-900">
        <div className="max-w-6xl mx-auto px-6 py-4
                        flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Compass className="w-7 h-7 text-blue-400" />

            <span className="font-bold text-xl">
              Repo<span className="text-blue-400">
                Waypoint
              </span>
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm">{user.username}</p>
              <p className="text-xs text-slate-400">
                {user.role}
              </p>
            </div>

            <button
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
              className="text-slate-400 hover:text-white"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6">
        {error && (
          <p className="text-red-400 mb-4">{error}</p>
        )}

        {user.role === 'admin' ? <Admin /> : <Dashboard />}
      </main>
    </div>
  )
}