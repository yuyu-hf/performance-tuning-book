import { useEffect, useState } from 'react'
import { api, ApiError, type CoinHistoriesPage } from '../api/client'
import { useAuth } from '../auth'
import { CoinEventBadge } from '../components/CoinEventBadge'
import {
  HISTORY_PAGE_SIZE,
  historyOffset,
  OffsetPager,
} from '../components/OffsetPager'
import { PageHeader } from '../components/PageHeader'

export function HistoriesPage() {
  const { isAuthenticated } = useAuth()
  const [page, setPage] = useState(1)
  const [data, setData] = useState<CoinHistoriesPage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const offset = historyOffset(page)
  const total = data?.total_coin_histories_num ?? 0

  useEffect(() => {
    setPage(1)
  }, [isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated) {
      setData(null)
      return
    }
    setLoading(true)
    api
      .getHistories(HISTORY_PAGE_SIZE, offset)
      .then((res) => {
        setData(res)
        const maxPage = Math.max(1, Math.ceil(res.total_coin_histories_num / HISTORY_PAGE_SIZE))
        const currentPage = Math.floor(offset / HISTORY_PAGE_SIZE) + 1
        if (currentPage > maxPage) setPage(maxPage)
      })
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : '読み込みに失敗しました'),
      )
      .finally(() => setLoading(false))
  }, [isAuthenticated, offset])

  return (
    <section>
      <PageHeader title="コイン履歴" />
      {!isAuthenticated && (
        <p className="error">マイページからログインしてください</p>
      )}

      <OffsetPager page={page} total={total} onPageChange={setPage} />

      {error && <p className="error">{error}</p>}

      <div className="table-wrap">
        <table className="data-table data-table--web">
          <thead>
            <tr>
              <th scope="col">イベント</th>
              <th scope="col" className="col-num">コイン</th>
              <th scope="col">日時</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={3} className="table-loading">読み込み中…</td>
              </tr>
            )}
            {!loading && isAuthenticated && (data?.coin_histories.length ?? 0) === 0 && (
              <tr>
                <td colSpan={3} className="table-empty">履歴がありません</td>
              </tr>
            )}
            {data?.coin_histories.map((row, index) => (
              <tr key={`${offset}-${index}`}>
                <td><CoinEventBadge event={row.event} /></td>
                <td
                  className={`col-num ${row.event === 'gacha_draw' ? 'coin-negative' : 'coin-positive'}`}
                >
                  {row.event === 'gacha_draw' ? '-' : '+'}
                  {row.coin}
                </td>
                <td>{new Date(row.exchanged_at).toLocaleString('ja-JP')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
