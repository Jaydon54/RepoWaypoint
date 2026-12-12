import { useEffect, useState, type FormEvent } from 'react'
import { api, type User } from '../api'

export default function Admin() {
  const [users, setUsers] = useState<User[]>([])
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)

  async function loadUsers() {
    try {
      setUsers(await api<User[]>('/admin/users'))
    } catch (err) {
      setError((err as Error).message)
    }
  }

  useEffect(() => {
  let cancelled = false;

  api<User[]>("/admin/users")
    .then((data) => {
      if (!cancelled) {
        setUsers(data);
      }
    })
    .catch((err: unknown) => {
      if (!cancelled) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load users."
        );
      }
    })
    .finally(() => {
      if (!cancelled) {
        setBusy(false);
      }
    });

  return () => {
    cancelled = true;
  };
}, []);

  async function createUser(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)

    try {
      await api<User>('/admin/users', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      })

      setUsername('')
      setPassword('')
      await loadUsers()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function deleteUser(user: User) {
    if (!window.confirm(`Delete ${user.username}?`)) return

    setError('')
    setBusy(true)

    try {
      await api(`/admin/users/${user.id}`, {
        method: 'DELETE',
      })

      await loadUsers()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">
        Account management
      </h1>

      {error && (
        <p className="text-red-400">{error}</p>
      )}

      <form
        onSubmit={createUser}
        className="panel space-y-4"
      >
        <h2 className="font-semibold">
          Create regular user
        </h2>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            className="field"
            placeholder="Username"
            aria-label="New username"
            value={username}
            onChange={e => setUsername(e.target.value)}
            maxLength={50}
            required
          />

          <input
            className="field"
            type="password"
            placeholder="Password"
            aria-label="New password"
            autoComplete="new-password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            minLength={8}
            maxLength={128}
            required
          />
        </div>

        <button
          className="primary-button"
          disabled={busy}
        >
          Create account
        </button>
      </form>

      <section className="panel">
        <h2 className="font-semibold mb-4">
          Existing accounts
        </h2>

        <div className="divide-y divide-slate-800">
          {users.map(user => (
            <div
              key={user.id}
              className="flex items-center
                         justify-between py-4"
            >
              <div>
                <p>{user.username}</p>
                <p className="text-sm text-slate-400">
                  {user.role}
                </p>
              </div>

              {user.role !== 'admin' && (
                <button
                  onClick={() => deleteUser(user)}
                  disabled={busy}
                  className="text-sm text-red-400
                             hover:text-red-300"
                >
                  Delete
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}