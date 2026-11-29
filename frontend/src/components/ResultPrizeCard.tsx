import type { GachaResultItem } from '../api/client'
import { themeFromPrize } from '../design/prizeTheme'
import { PrizeBadge } from './PrizeBadge'

type Props = {
  item: GachaResultItem
  selected: boolean
  onToggle: () => void
}

function formatWonAt(iso: string) {
  return new Date(iso).toLocaleString('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function ResultPrizeCard({ item, selected, onToggle }: Props) {
  const { cssClass, tier } = themeFromPrize(item.prize)
  const isLegendary = tier === 's'
  const gradId = `result-gem-${item.id}`

  return (
    <article
      className={`result-prize-card ${cssClass} ${selected ? 'result-prize-card--selected' : ''}`}
    >
      <label className="result-prize-card__select">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          aria-label={`${item.goods_name} をコイン交換の対象にする`}
        />
      </label>
      <div className="result-prize-card__illus" aria-hidden>
        <svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--tier-accent, #60a5fa)" />
              <stop offset="100%" stopColor="#e0f2fe" />
            </linearGradient>
            <radialGradient id={`${gradId}-glow`} cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="var(--tier-glow, rgb(59 130 246 / 25%))" />
              <stop offset="100%" stopColor="transparent" />
            </radialGradient>
          </defs>
          <rect width="200" height="120" fill={`url(#${gradId}-glow)`} />
          <ellipse cx="100" cy="98" rx="72" ry="10" fill="rgb(37 99 235 / 10%)" />
          <path
            d="M100 22 L128 58 L100 96 L72 58 Z"
            fill={`url(#${gradId})`}
            stroke="var(--tier-accent, #3b82f6)"
            strokeWidth="2.5"
          />
          <path
            d="M100 22 L114 58 L100 96 L86 58 Z"
            fill="rgb(255 255 255 / 35%)"
          />
          {isLegendary && (
            <>
              <circle cx="58" cy="36" r="3" fill="#fbbf24" opacity="0.9" />
              <circle cx="142" cy="42" r="2.5" fill="#38bdf8" />
              <circle cx="120" cy="28" r="2" fill="#f472b6" />
            </>
          )}
        </svg>
      </div>
      <div className="result-prize-card__body">
        <PrizeBadge prize={item.prize} size="sm" />
        <h3 className="result-prize-card__name">{item.goods_name}</h3>
        <p className="result-prize-card__meta">
          <span className="result-prize-card__label">獲得</span>
          {formatWonAt(item.drawn_at)}
        </p>
        <p className="result-prize-card__gacha">{item.gacha_name}</p>
        <p className="result-prize-card__coin">
          <span className="result-prize-card__coin-mark" aria-hidden>◎</span>
          {item.exchange_coin} coin
        </p>
      </div>
    </article>
  )
}
