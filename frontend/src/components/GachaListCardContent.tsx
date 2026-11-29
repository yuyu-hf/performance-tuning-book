import type { CSSProperties } from 'react'
import { gachaGradient } from '../design/prizeTheme'

export type GachaListCardContentProps = {
  name: string
  categoryName?: string
  drawCoin: number
  slots: number
  remainingSlots: number
  featured?: boolean
  soldOut?: boolean
  /** 将来のサムネ差し替え用（API 未接続） */
  thumbnailUrl?: string | null
}

function ThumbOrb() {
  return (
    <svg viewBox="0 0 64 64" className="gacha-list-card__thumb-svg" aria-hidden>
      <circle cx="32" cy="32" r="28" fill="rgba(255,255,255,0.12)" />
      <path
        d="M32 8 L44 28 L32 56 L20 28 Z"
        fill="rgba(255,255,255,0.35)"
        stroke="rgba(255,255,255,0.5)"
        strokeWidth="1.5"
      />
    </svg>
  )
}

export function GachaListCardContent({
  name,
  categoryName,
  drawCoin,
  slots,
  remainingSlots,
  featured,
  soldOut,
  thumbnailUrl,
}: GachaListCardContentProps) {
  const style = { '--gacha-gradient': gachaGradient(name) } as CSSProperties
  const fill =
    slots > 0 && remainingSlots != null
      ? Math.round((remainingSlots / slots) * 100)
      : 0
  const thumbSrc = thumbnailUrl?.trim() || null

  return (
    <>
      <div
        className={`gacha-list-card__media${soldOut ? ' gacha-list-card__media--soldout' : ''}`}
        style={style}
      >
        {thumbSrc ? (
          <img
            className="gacha-list-card__thumb-img"
            src={thumbSrc}
            alt=""
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="gacha-list-card__thumb-placeholder" aria-hidden>
            <ThumbOrb />
          </div>
        )}
        {featured && !soldOut && (
          <span className="gacha-list-card__pick">イチオシ</span>
        )}
        {soldOut && <span className="gacha-list-card__soldout-badge">SOLD OUT</span>}
      </div>
      <div className="gacha-list-card__body">
        <div className="gacha-list-card__head">
          <div className="gacha-list-card__head-main">
            <p className="gacha-list-card__genre">{categoryName ?? 'ガチャ'}</p>
            <h2 className="gacha-list-card__title">{name}</h2>
          </div>
          <div className="gacha-list-card__head-side">
            <span className="stat-pill">{drawCoin} coin / 回</span>
          </div>
        </div>
        <div className="gacha-list-card__meter slot-meter" title={`残り ${remainingSlots} / ${slots}`}>
          <div className="slot-meter__track">
            <div
              className="slot-meter__fill"
              style={{ width: `${soldOut ? 0 : fill}%` }}
            />
          </div>
          <span className="slot-meter__label">残り {remainingSlots} / {slots}</span>
        </div>
      </div>
    </>
  )
}
