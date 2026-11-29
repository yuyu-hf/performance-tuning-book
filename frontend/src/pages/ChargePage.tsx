import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError, type Profile } from '../api/client'
import { useAuth } from '../auth'
import { PageHeader } from '../components/PageHeader'
import { Skeleton } from '../components/ui/Skeleton'

export function ChargePage() {
  const { isAuthenticated } = useAuth()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [chargeAmount, setChargeAmount] = useState(100)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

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

  async function handleCharge() {
    setError(null)
    setMessage(null)
    try {
      await api.charge(chargeAmount)
      setMessage(`${chargeAmount} coin をチャージしました`)
      load()
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'チャージに失敗しました')
    }
  }

  return (
    <section>
      <PageHeader title="コインチャージ" />

      {!isAuthenticated && (
        <p className="error">
          <Link to="/profile">マイページ</Link>からログインしてください
        </p>
      )}

      {loading && isAuthenticated && <Skeleton className="gacha-skel-banner" />}

      {profile && (
        <div className="glass-card wallet-card">
          <p className="wallet-card__label">所持コイン</p>
          <p className="wallet-card__balance">{profile.coin_balance.toLocaleString()}</p>
        </div>
      )}

      <div className="glass-card charge-row">
        <label className="field-label" style={{ marginBottom: 0 }}>
          チャージ量
          <input
            type="number"
            min={1}
            value={chargeAmount}
            onChange={(e) => setChargeAmount(Number(e.target.value))}
            disabled={!isAuthenticated}
          />
        </label>
        <button
          type="button"
          className="btn-primary"
          onClick={handleCharge}
          disabled={!isAuthenticated}
        >
          コインチャージ
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      {message && <p className="banner success">{message}</p>}
    </section>
  )
}
