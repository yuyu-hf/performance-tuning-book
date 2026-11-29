import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, type GachaListItem, ApiError } from '../api/client'
import { CampaignHero } from '../components/CampaignHero'
import { GenreFilterChips } from '../components/GenreFilterChips'
import { GachaListCard } from '../components/GachaListCard'
import { PageHeader } from '../components/PageHeader'
import { GachaListSkeleton } from '../components/ui/Skeleton'
import { GACHA_CATEGORIES } from '../data/categories'
import { sortGachaList } from '../sortGachaList'

export function GachaListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const category = searchParams.get('category')

  const [items, setItems] = useState<GachaListItem[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    api
      .listGachas(category)
      .then((data) => {
        if (!cancelled) setItems(sortGachaList(data.gachas))
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : '読み込みに失敗しました')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [category])

  function setCategory(name: string | null) {
    if (name) {
      setSearchParams({ category: name })
    } else {
      setSearchParams({})
    }
  }

  return (
    <section className="page-section page-section--home">
      <CampaignHero />
      <PageHeader badge="PICK UP" title="ガチャ一覧" id="gacha-list" />
      <GenreFilterChips categories={GACHA_CATEGORIES} active={category} onChange={setCategory} />
      {loading && <GachaListSkeleton />}
      {error && <p className="error">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className="empty-state">ガチャがありません</p>
      )}
      {!loading && !error && items.length > 0 && (
        <div className="card-grid card-grid--gacha">
          {items.map((g) => (
            <GachaListCard key={g.id} g={g} />
          ))}
        </div>
      )}
    </section>
  )
}
