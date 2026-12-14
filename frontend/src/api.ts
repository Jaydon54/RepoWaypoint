export interface User {
  id: number
  username: string
  role: 'admin' | 'user'
}

export async function api<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...options,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  if (response.status === 401 && path !== "/auth/login") {
    window.dispatchEvent(
      new Event("auth:unauthorized")
    );
  }

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))

    const message =
      typeof data.detail === 'string'
        ? data.detail
        : `Request failed (${response.status})`

    throw new Error(message)
  }

  return response.json()
}