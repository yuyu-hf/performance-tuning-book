import type { CSSProperties } from 'react'
import { gachaGradient } from '../design/prizeTheme'

type Props = {
  name: string
  categoryName?: string
  drawCoin?: number
  remainingSlots?: number
  slots?: number
  drawCount?: number
  compact?: boolean
  featured?: boolean
  soldOut?: boolean
}

export function GachaBanner({
  name,
  categoryName,
  drawCoin,
  remainingSlots,
  slots,
  drawCount,
  compact,
  featured,
  soldOut,
}: Props) {
  const style = { '--gacha-gradient': gachaGradient(name) } as CSSProperties
  const fill =
    slots && remainingSlots != null && slots > 0
      ? Math.round((remainingSlots / slots) * 100)
      : 0

  return (
    <div
      className={[
        'gacha-banner',
        compact ? 'gacha-banner--compact' : '',
        soldOut ? 'gacha-banner--soldout' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={style}
    >
      {featured && !soldOut && (
        <span className="gacha-banner__pick">イチオシ</span>
      )}
      {soldOut && <span className="gacha-banner__soldout-badge">SOLD OUT</span>}
      <div className="gacha-banner__orb" aria-hidden>
        <svg viewBox="0 0 64 64" className="gacha-banner__svg">
          <defs>
            <linearGradient id="orbShine" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="rgba(255,255,255,0.55)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </linearGradient>
          </defs>
          <circle cx="32" cy="32" r="28" fill="rgba(255,255,255,0.12)" />
          <path
            d="M32 8 L44 28 L32 56 L20 28 Z"
            fill="rgba(255,255,255,0.35)"
            stroke="rgba(255,255,255,0.5)"
            strokeWidth="1.5"
          />
          <circle cx="32" cy="32" r="28" fill="url(#orbShine)" />
        </svg>
      </div>
      <div className="gacha-banner__body">
        <p className="gacha-banner__category">{categoryName ?? 'ガチャ'}</p>
        <h2 className="gacha-banner__title">{name}</h2>
        <div className="gacha-banner__stats">
          {drawCoin != null && <span className="stat-pill">{drawCoin} coin / 回</span>}
          {drawCount != null && <span className="stat-pill stat-pill--muted">{drawCount} draws</span>}
        </div>
        {slots != null && remainingSlots != null && (
          <div className="slot-meter" title={`残り ${remainingSlots} / ${slots}`}>
            <div className="slot-meter__track">
              <div
                className="slot-meter__fill"
                style={{ width: `${soldOut ? 0 : fill}%` }}
              />
            </div>
            <span className="slot-meter__label">
              {!compact && soldOut
                ? '完売'
                : `残り ${remainingSlots} / ${slots}`}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
