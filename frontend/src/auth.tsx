import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api, setAccessToken, setOnUnauthorized } from './api/client'

const STORAGE_TOKEN = 'gacha_access_token'
const STORAGE_EMAIL = 'gacha_user_email'

type AuthContextValue = {
  email: string
  isAuthenticated: boolean
  signIn: (email: string) => Promise<void>
  signOut: () => Promise<void>
  clearSession: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function loadStoredSession(): { token: string; email: string } | null {
  const token = localStorage.getItem(STORAGE_TOKEN)?.trim()
  const email = localStorage.getItem(STORAGE_EMAIL)?.trim() ?? ''
  if (!token) return null
  setAccessToken(token)
  return { token, email }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [email, setEmail] = useState(() => loadStoredSession()?.email ?? '')
  const [isAuthenticated, setIsAuthenticated] = useState(
    () => loadStoredSession() != null,
  )

  const clearSession = useCallback(() => {
    setAccessToken(null)
    setEmail('')
    setIsAuthenticated(false)
    localStorage.removeItem(STORAGE_TOKEN)
    localStorage.removeItem(STORAGE_EMAIL)
  }, [])

  useEffect(() => {
    setOnUnauthorized(clearSession)
    return () => setOnUnauthorized(null)
  }, [clearSession])

  const signIn = useCallback(async (rawEmail: string) => {
    const trimmed = rawEmail.trim()
    if (!trimmed) {
      clearSession()
      return
    }
    const res = await api.signIn(trimmed)
    setAccessToken(res.access_token)
    const signedEmail = String(res.email)
    setEmail(signedEmail)
    setIsAuthenticated(true)
    localStorage.setItem(STORAGE_TOKEN, res.access_token)
    localStorage.setItem(STORAGE_EMAIL, signedEmail)
  }, [clearSession])

  const signOut = useCallback(async () => {
    try {
      await api.signOut()
    } catch {
      /* stateless — discard token locally regardless */
    }
    clearSession()
  }, [clearSession])

  const value = useMemo(
    () => ({
      email,
      isAuthenticated,
      signIn,
      signOut,
      clearSession,
    }),
    [email, isAuthenticated, signIn, signOut, clearSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
