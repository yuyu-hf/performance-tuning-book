export const HISTORY_PAGE_SIZE = 20

type Props = {
  page: number
  total: number
  onPageChange: (page: number) => void
  className?: string
}

function pageItems(current: number, max: number): (number | 'gap')[] {
  if (max <= 1) return [1]
  const set = new Set<number>([1, max])
  for (let p = current - 2; p <= current + 2; p++) {
    if (p >= 1 && p <= max) set.add(p)
  }
  const sorted = [...set].sort((a, b) => a - b)
  const out: (number | 'gap')[] = []
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) out.push('gap')
    out.push(sorted[i])
  }
  return out
}

export function OffsetPager({ page, total, onPageChange, className }: Props) {
  const maxPage = Math.max(1, Math.ceil(total / HISTORY_PAGE_SIZE))
  const safePage = Math.min(Math.max(1, page), maxPage)
  const items = pageItems(safePage, maxPage)

  return (
    <nav className={['pager', 'pager--web', className].filter(Boolean).join(' ')} aria-label="ページ送り">
      <button
        type="button"
        className="btn-secondary"
        disabled={safePage <= 1}
        onClick={() => onPageChange(safePage - 1)}
      >
        前へ
      </button>
      <ol className="pager__pages">
        {items.map((item, i) =>
          item === 'gap' ? (
            <li key={`gap-${i}`} className="pager__gap" aria-hidden>…</li>
          ) : (
            <li key={item}>
              <button
                type="button"
                className={`pager__page${item === safePage ? ' pager__page--active' : ''}`}
                aria-current={item === safePage ? 'page' : undefined}
                onClick={() => onPageChange(item)}
              >
                {item}
              </button>
            </li>
          ),
        )}
      </ol>
      <button
        type="button"
        className="btn-secondary"
        disabled={safePage >= maxPage || total === 0}
        onClick={() => onPageChange(safePage + 1)}
      >
        次へ
      </button>
      <span className="pager__info">全 {total} 件</span>
    </nav>
  )
}

export function historyOffset(page: number) {
  return (page - 1) * HISTORY_PAGE_SIZE
}
