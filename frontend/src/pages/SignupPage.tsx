import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, ApiError } from '../api/client'
import { PageHeader } from '../components/PageHeader'

export function SignupPage() {
  const navigate = useNavigate()
  const [emailInput, setEmailInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault()
    const email = emailInput.trim()
    if (!email) return

    setError(null)
    setSubmitting(true)
    try {
      await api.signUp(email)
      navigate('/profile', {
        replace: true,
        state: {
          email,
          notice: 'アカウントを作成しました。ログインしてください',
        },
      })
    } catch (err: unknown) {
      setError(
        err instanceof ApiError && err.status === 409
          ? 'このメールアドレスはすでに登録されています'
          : 'アカウントの作成に失敗しました',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section>
      <PageHeader title="新規登録" />
      <form className="glass-card" onSubmit={handleSignUp}>
        <label className="field-label">
          メールアドレス
          <input
            type="email"
            placeholder="demo@example.com"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            autoComplete="email"
            required
          />
        </label>
        <div className="charge-row" style={{ marginTop: '1rem' }}>
          <button
            type="submit"
            className="btn-primary"
            disabled={!emailInput.trim() || submitting}
          >
            {submitting ? '登録中…' : 'アカウントを作成'}
          </button>
        </div>
        <p className="muted" style={{ margin: '0.85rem 0 0' }}>
          <Link to="/profile">ログインに戻る</Link>
        </p>
      </form>
      {error && <p className="error">{error}</p>}
    </section>
  )
}
