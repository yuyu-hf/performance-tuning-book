import type { GachaGoods } from '../api/client'
import {
  PRIZE_TIER_SECTIONS,
  prizeSectionTitle,
  prizeTierFromLabel,
  themeFromPrize,
} from '../design/prizeTheme'
import { PrizeBadge } from './PrizeBadge'

function PrizeRow({ goods, gradId }: { goods: GachaGoods; gradId: string }) {
  const { cssClass, tier } = themeFromPrize(goods.prize)
  const isTop = tier === 's'

  return (
    <article className={`gacha-prize-card ${cssClass}`}>
      <div className="gacha-prize-card__illus" aria-hidden>
        <svg viewBox="0 0 120 140" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--tier-accent, #60a5fa)" />
              <stop offset="100%" stopColor="#fff" stopOpacity="0.92" />
            </linearGradient>
            <radialGradient id={`${gradId}-glow`} cx="50%" cy="42%" r="58%">
              <stop offset="0%" stopColor="var(--tier-glow, rgb(59 130 246 / 22%))" />
              <stop offset="100%" stopColor="transparent" />
            </radialGradient>
          </defs>
          <rect width="120" height="140" fill={`url(#${gradId}-glow)`} />
          <ellipse cx="60" cy="118" rx="42" ry="7" fill="rgb(37 99 235 / 14%)" />
          <path
            d="M60 28 L88 72 L60 108 L32 72 Z"
            fill={`url(#${gradId})`}
            stroke="var(--tier-accent, #3b82f6)"
            strokeWidth="2.5"
          />
          <path
            d="M60 28 L74 72 L60 108 L46 72 Z"
            fill="rgb(255 255 255 / 32%)"
          />
          {isTop && (
            <>
              <circle cx="34" cy="38" r="3" fill="#fbbf24" opacity="0.95" />
              <circle cx="86" cy="44" r="2.5" fill="#38bdf8" />
              <circle cx="72" cy="30" r="2" fill="#f472b6" />
            </>
          )}
        </svg>
      </div>
      <div className="gacha-prize-card__body">
        <h3 className="gacha-prize-card__name">{goods.name}</h3>
      </div>
    </article>
  )
}

export function GachaPrizeSections({ goods }: { goods: GachaGoods[] }) {
  const byTier = new Map<string, GachaGoods[]>()
  for (const g of goods) {
    const tier = prizeTierFromLabel(g.prize)
    const key = tier === 'default' ? 'c' : tier
    const list = byTier.get(key) ?? []
    list.push(g)
    byTier.set(key, list)
  }

  return (
    <div className="gacha-prize-sections">
      {PRIZE_TIER_SECTIONS.map((tier) => {
        const items = byTier.get(tier)
        if (!items?.length) return null
        return (
          <section key={tier} className="gacha-prize-tier">
            <h2 className="gacha-prize-tier__title">
              <PrizeBadge prize={prizeSectionTitle(tier)} />
            </h2>
            <div className="gacha-prize-tier__list">
              {items.map((g, index) => (
                <PrizeRow key={`${tier}-${index}`} gradId={`prize-card-${tier}-${index}`} goods={g} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
