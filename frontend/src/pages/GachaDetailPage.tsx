import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  api,
  ApiError,
  type GachaDetail,
  type GachaDrawBatchResult,
} from '../api/client'
import { useAuth } from '../auth'
import { DrawBatchReveal } from '../components/DrawBatchReveal'
import { DrawCapsule } from '../components/DrawCapsule'
import { GachaDetailHeader } from '../components/GachaDetailHeader'
import { GachaDrawButtons } from '../components/GachaDrawButtons'
import { GachaPrizeSections } from '../components/GachaPrizeSections'
import { GachaDetailSkeleton } from '../components/ui/Skeleton'

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function GachaDetailPage() {
  const { id } = useParams()
  const gachaId = Number(id)
  const { isAuthenticated } = useAuth()
  const [gacha, setGacha] = useState<GachaDetail | null>(null)
  const [lastBatch, setLastBatch] = useState<GachaDrawBatchResult | null>(null)
  const [coinBalance, setCoinBalance] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [drawing, setDrawing] = useState(false)
  const [capsulePhase, setCapsulePhase] = useState<'shake' | 'open' | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!gachaId) return
    setLoading(true)
    api
      .getGacha(gachaId)
      .then(setGacha)
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : '読み込みに失敗しました'),
      )
      .finally(() => setLoading(false))
  }, [gachaId])

  useEffect(() => {
    if (!isAuthenticated) {
      setCoinBalance(null)
      return
    }
    api
      .getProfile()
      .then((p) => setCoinBalance(p.coin_balance))
      .catch(() => setCoinBalance(null))
  }, [isAuthenticated, lastBatch])

  async function handleDraw(count: number) {
    if (!isAuthenticated) {
      setError('マイページからログインしてください')
      return
    }
    setDrawing(true)
    setError(null)
    setLastBatch(null)
    setCapsulePhase('shake')

    const resultPromise = api.startGacha(gachaId, count)

    try {
      await sleep(950)
      setCapsulePhase('open')
      await sleep(650)
      const result = await resultPromise
      setCapsulePhase(null)
      setLastBatch(result)
      const refreshed = await api.getGacha(gachaId)
      setGacha(refreshed)
      const profile = await api.getProfile()
      setCoinBalance(profile.coin_balance)
    } catch (err: unknown) {
      setCapsulePhase(null)
      setError(err instanceof ApiError ? err.message : '抽選に失敗しました')
    } finally {
      setDrawing(false)
    }
  }

  if (loading) return <GachaDetailSkeleton />
  if (!gacha) return <p className="error">{error ?? 'ガチャが見つかりません'}</p>

  const soldOut = gacha.remaining_slots <= 0

  return (
    <section className="gacha-detail">
      <GachaDetailHeader
        gacha={gacha}
        soldOut={soldOut}
        drawButton={
          <GachaDrawButtons
            gachaName={gacha.name}
            drawCoin={gacha.draw_coin}
            remainingSlots={gacha.remaining_slots}
            coinBalance={coinBalance}
            soldOut={soldOut}
            drawing={drawing}
            hasEmail={isAuthenticated}
            onDraw={handleDraw}
          />
        }
        hint={
          !isAuthenticated ? (
            <p className="muted gacha-detail__hint">抽選にはマイページからログインしてください</p>
          ) : null
        }
        error={error ? <p className="error">{error}</p> : null}
        belowDraw={
          <>
            {capsulePhase && <DrawCapsule phase={capsulePhase} />}
            {lastBatch && !capsulePhase && <DrawBatchReveal batch={lastBatch} />}
          </>
        }
      />
      <GachaPrizeSections goods={gacha.goods} />
    </section>
  )
}
