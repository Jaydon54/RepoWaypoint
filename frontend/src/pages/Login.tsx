import { useState, type FormEvent } from 'react'
import { Compass } from 'lucide-react'
import { api, type User } from '../api'

interface Props {
  onLogin: (user: User) => void
}

export default function Login({ onLogin }: Props) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const user = await api<User>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      })

      onLogin(user)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen flex items-center
                     justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3 mb-3">
          <Compass className="w-9 h-9 text-blue-400" />
          <h1 className="text-3xl font-bold">
            Repo<span className="text-blue-400">
              Waypoint
            </span>
          </h1>
        </div>

        <p className="text-slate-400 mb-8">
          Find your way through any codebase.
        </p>

        <form
          onSubmit={handleSubmit}
          className="bg-slate-900 border border-slate-800
                     rounded-xl p-6 space-y-4"
        >
          <h2 className="text-xl font-semibold">
            Sign in
          </h2>

          {error && (
            <p className="text-sm text-red-400">{error}</p>
          )}

          <div>
            <label className="block text-sm mb-1">
              Username
            </label>
            <input
              className="field"
              value={username}
              onChange={e => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          <div>
            <label className="block text-sm mb-1">
              Password
            </label>
            <input
              className="field"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <button
            className="primary-button w-full"
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="text-xs text-slate-500 mt-5">
          RepoWaypoint v0.1.0
        </p>
      </div>
    </main>
  )
}