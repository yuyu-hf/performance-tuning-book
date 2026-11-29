import { useEffect, useState } from 'react'
import { api, ApiError, type GachaResultItem } from '../api/client'
import { useAuth } from '../auth'
import {
  HISTORY_PAGE_SIZE,
  historyOffset,
  OffsetPager,
} from '../components/OffsetPager'
import { PageHeader } from '../components/PageHeader'
import { ResultPrizeCard } from '../components/ResultPrizeCard'
import { ResultsListSkeleton } from '../components/ui/Skeleton'

export function ResultsPage() {
  const { isAuthenticated } = useAuth()
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [items, setItems] = useState<GachaResultItem[]>([])
  const [selected, setSelected] = useState<Map<number, number>>(new Map())
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const offset = historyOffset(page)

  useEffect(() => {
    setPage(1)
  }, [isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated) {
      setItems([])
      setSelected(new Map())
      return
    }
    setError(null)
    setLoading(true)
    api
      .getResults(HISTORY_PAGE_SIZE, offset)
      .then((res) => {
        setItems(res.gacha_results)
        setTotal(res.total_gacha_results_num)
        const maxPage = Math.max(1, Math.ceil(res.total_gacha_results_num / HISTORY_PAGE_SIZE))
        const currentPage = Math.floor(offset / HISTORY_PAGE_SIZE) + 1
        if (currentPage > maxPage) setPage(maxPage)
      })
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : '読み込みに失敗しました'),
      )
      .finally(() => setLoading(false))
  }, [isAuthenticated, offset])

  function toggle(item: GachaResultItem) {
    setSelected((prev) => {
      const next = new Map(prev)
      if (next.has(item.id)) next.delete(item.id)
      else next.set(item.id, item.exchange_coin)
      return next
    })
  }

  async function refund() {
    if (selected.size === 0) return
    const coin = [...selected.values()].reduce((sum, value) => sum + value, 0)
    setMessage(null)
    setError(null)
    try {
      await api.refundResults([...selected.keys()])
      setMessage(`${coin} coin に交換しました`)
      setSelected(new Map())
      const resPage = await api.getResults(HISTORY_PAGE_SIZE, offset)
      setItems(resPage.gacha_results)
      setTotal(resPage.total_gacha_results_num)
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : '交換に失敗しました')
    }
  }

  return (
    <section>
      <PageHeader title="獲得履歴" />
      {!isAuthenticated && (
        <p className="error">マイページからログインしてください</p>
      )}

      <div className="table-toolbar">
        <button
          type="button"
          className="btn-primary btn-bounce"
          onClick={refund}
          disabled={selected.size === 0 || !isAuthenticated}
        >
          選択をコインに交換（{selected.size}）
        </button>
        <OffsetPager
          className="pager--inline"
          page={page}
          total={total}
          onPageChange={setPage}
        />
      </div>

      {error && <p className="error">{error}</p>}
      {message && <p className="banner success">{message}</p>}

      {loading && <ResultsListSkeleton />}
      {!loading && isAuthenticated && items.length === 0 && (
        <p className="empty-state">履歴がありません</p>
      )}
      {!loading && items.length > 0 && (
        <div className="card-grid card-grid--results">
          {items.map((row) => (
            <ResultPrizeCard
              key={row.id}
              item={row}
              selected={selected.has(row.id)}
              onToggle={() => toggle(row)}
            />
          ))}
        </div>
      )}
    </section>
  )
}
