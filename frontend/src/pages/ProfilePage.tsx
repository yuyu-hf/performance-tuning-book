import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api, ApiError, type Profile } from '../api/client'
import { useAuth } from '../auth'
import { PageHeader } from '../components/PageHeader'
import { Skeleton } from '../components/ui/Skeleton'

type ProfileLocationState = {
  email?: string
  notice?: string
}

export function ProfilePage() {
  const { email, isAuthenticated, signIn, signOut } = useAuth()
  const location = useLocation()
  const signupState = (location.state ?? null) as ProfileLocationState | null
  const [emailInput, setEmailInput] = useState(signupState?.email ?? email)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(signupState?.notice ?? null)
  const [loading, setLoading] = useState(false)
  const [signingIn, setSigningIn] = useState(false)

  useEffect(() => {
    if (email) setEmailInput(email)
  }, [email])

  function load() {
    if (!isAuthenticated) {
      setProfile(null)
      return
    }
    setLoading(true)
    api
      .getProfile()
      .then(setProfile)
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : '読み込みに失敗しました'),
      )
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [isAuthenticated])

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setMessage(null)
    setSigningIn(true)
    try {
      await signIn(emailInput)
      setMessage('ログインしました')
      load()
    } catch (err: unknown) {
      setError(
        err instanceof ApiError
          ? 'ログインに失敗しました。メールアドレスをご確認ください。'
          : 'ログインに失敗しました',
      )
    } finally {
      setSigningIn(false)
    }
  }

  async function handleSignOut() {
    setError(null)
    setMessage(null)
    await signOut()
    setProfile(null)
    setMessage('ログアウトしました')
  }

  return (
    <section>
      <PageHeader title="マイページ" />
      <form className="glass-card" onSubmit={handleSignIn}>
        <label className="field-label">
          メールアドレス
          <input
            type="email"
            placeholder="demo@example.com"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            autoComplete="email"
            disabled={isAuthenticated}
          />
        </label>
        <div className="charge-row" style={{ marginTop: '1rem' }}>
          {isAuthenticated ? (
            <button type="button" className="btn-secondary" onClick={handleSignOut}>
              ログアウト
            </button>
          ) : (
            <button
              type="submit"
              className="btn-primary"
              disabled={!emailInput.trim() || signingIn}
            >
              {signingIn ? 'ログイン中…' : 'ログイン'}
            </button>
          )}
        </div>
        {!isAuthenticated && (
          <p className="muted" style={{ margin: '0.85rem 0 0' }}>
            アカウントをお持ちでない方は <Link to="/signup">新規登録</Link>
          </p>
        )}
      </form>

      {!isAuthenticated && (
        <p className="error">ログインするとコイン残高やチャージが利用できます</p>
      )}

      {loading && isAuthenticated && <Skeleton className="gacha-skel-banner" />}

      {profile && (
        <>
          <div className="glass-card wallet-card">
            <p className="wallet-card__label">所持コイン</p>
            <p className="wallet-card__balance">{profile.coin_balance.toLocaleString()}</p>
          </div>
          <dl className="meta glass-card">
            <div>
              <dt>Email</dt>
              <dd>{profile.email}</dd>
            </div>
          </dl>
          <p style={{ marginTop: '1rem' }}>
            <Link to="/charge" className="btn-primary">
              コインをチャージする
            </Link>
          </p>
        </>
      )}

      {error && <p className="error">{error}</p>}
      {message && <p className="banner success">{message}</p>}
    </section>
  )
}
