import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router'
import { ApiError } from '../api'
import { useAuth } from '../auth'

export default function Login() {
  const { state, login } = useAuth()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (state.status === 'in') {
    const from: unknown = location.state?.from
    return <Navigate to={typeof from === 'string' ? from : '/admin'} replace />
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(username, password)
    } catch (failure) {
      setError(describe(failure))
      setBusy(false)
    }
  }

  return (
    <section className="p-admin">
      <h3>Nocroft Admin</h3>
      <form className="o-login" onSubmit={submit}>
        <input
          type="text"
          name="username"
          aria-label="Username"
          placeholder="Username"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          required
          value={username}
          onChange={event => setUsername(event.target.value)}
        />
        <input
          type="password"
          name="password"
          aria-label="Password"
          placeholder="Password"
          autoComplete="current-password"
          required
          value={password}
          onChange={event => setPassword(event.target.value)}
        />
        <button type="submit" disabled={busy}>
          {busy ? 'Logging in...' : 'Login'}
        </button>
      </form>
      <p className="o-login__error" role="alert">
        {error}
      </p>
    </section>
  )
}

function describe(failure: unknown): string {
  if (failure instanceof ApiError) {
    if (failure.status === 401) return 'Invalid username or password.'
    if (failure.status === 429)
      return 'Too many failed attempts. Try again in a while.'
  }
  return 'Unable to connect to the server, please try again later.'
}
