import { themeFromPrize } from '../design/prizeTheme'
import { PrizeBadge } from './PrizeBadge'

type Props = {
  name: string
  prize: string | null | undefined
  coin?: number
  subtitle?: string
  selected?: boolean
  onSelect?: () => void
  glow?: boolean
}

export function GoodsCard({
  name,
  prize,
  coin,
  subtitle,
  selected,
  onSelect,
  glow,
}: Props) {
  const { cssClass, tier } = themeFromPrize(prize)
  const interactive = Boolean(onSelect)
  const isLegendary = tier === 's' || tier === 'lastone'

  return (
    <article
      className={`goods-card ${cssClass} ${interactive ? 'goods-card--interactive' : ''} ${selected ? 'goods-card--selected' : ''} ${glow ? 'goods-card--glow' : ''}`}
      onClick={onSelect}
      onKeyDown={
        onSelect
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelect()
              }
            }
          : undefined
      }
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
    >
      <div className="goods-card__illus" aria-hidden>
        <svg viewBox="0 0 160 56" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id={`gemGrad-${tier}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--tier-accent, #60a5fa)" />
              <stop offset="100%" stopColor="#fff" stopOpacity="0.9" />
            </linearGradient>
          </defs>
          <ellipse cx="80" cy="52" rx="55" ry="8" fill="rgb(37 99 235 / 12%)" />
          <path
            d="M80 8 L98 32 L80 48 L62 32 Z"
            fill={`url(#gemGrad-${tier})`}
            stroke="var(--tier-accent, #3b82f6)"
            strokeWidth="2"
          />
          {isLegendary && (
            <>
              <circle cx="48" cy="18" r="2" fill="#fbbf24" />
              <circle cx="112" cy="22" r="2.5" fill="#38bdf8" />
              <circle cx="95" cy="12" r="1.5" fill="#f472b6" />
            </>
          )}
        </svg>
      </div>
      <div className="goods-card__content">
        <PrizeBadge prize={prize} size="sm" />
        <h3 className="goods-card__name">{name}</h3>
        {subtitle && <p className="goods-card__sub">{subtitle}</p>}
        {coin != null && <p className="goods-card__coin">◎ {coin} coin</p>}
      </div>
    </article>
  )
}
