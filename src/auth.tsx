import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import * as api from './api'

type AuthState =
  { status: 'loading' } | { status: 'out' } | { status: 'in'; user: api.User }

interface Auth {
  state: AuthState
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  useEffect(() => {
    let current = true
    api.fetchMe().then(
      user => current && setState({ status: 'in', user }),
      () => current && setState({ status: 'out' })
    )
    const unsubscribe = api.onUnauthorized(() => setState({ status: 'out' }))
    return () => {
      current = false
      unsubscribe()
    }
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    await api.login(username, password)
    setState({ status: 'in', user: await api.fetchMe() })
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } finally {
      setState({ status: 'out' })
    }
  }, [])

  const auth = useMemo(() => ({ state, login, logout }), [state, login, logout])
  return <AuthContext value={auth}>{children}</AuthContext>
}

export function useAuth(): Auth {
  const auth = use(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>')
  return auth
}

/** Route wrapper: renders the nested routes only for a logged-in user. */
export function RequireAuth() {
  const { state } = useAuth()
  const location = useLocation()
  if (state.status === 'loading') return null
  if (state.status === 'out') {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    )
  }
  return <Outlet />
}
