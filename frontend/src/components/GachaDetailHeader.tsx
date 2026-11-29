import type { CSSProperties, ReactNode } from 'react'
import type { GachaDetail } from '../api/client'
import { gachaGradient } from '../design/prizeTheme'

function ThumbOrb() {
  return (
    <svg viewBox="0 0 64 64" className="gacha-detail-header__thumb-svg" aria-hidden>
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

type Props = {
  gacha: GachaDetail
  soldOut: boolean
  thumbnailUrl?: string | null
  drawButton: ReactNode
  hint?: ReactNode
  error?: ReactNode
  belowDraw?: ReactNode
}

export function GachaDetailHeader({
  gacha,
  soldOut,
  thumbnailUrl,
  drawButton,
  hint,
  error,
  belowDraw,
}: Props) {
  const style = { '--gacha-gradient': gachaGradient(gacha.name) } as CSSProperties
  const fill =
    gacha.slots > 0
      ? Math.round((gacha.remaining_slots / gacha.slots) * 100)
      : 0
  const thumbSrc = thumbnailUrl?.trim() || null

  return (
    <div className="gacha-detail-header">
      <div
        className={`gacha-detail-header__media${soldOut ? ' gacha-detail-header__media--soldout' : ''}`}
        style={style}
      >
        {thumbSrc ? (
          <img className="gacha-detail-header__thumb-img" src={thumbSrc} alt="" />
        ) : (
          <div className="gacha-detail-header__thumb-placeholder" aria-hidden>
            <ThumbOrb />
          </div>
        )}
        {gacha.is_featured && !soldOut && (
          <span className="gacha-list-card__pick">イチオシ</span>
        )}
        {soldOut && <span className="gacha-list-card__soldout-badge">SOLD OUT</span>}
      </div>
      <div className="gacha-detail-header__body">
        <div className="gacha-detail-header__head">
          <div className="gacha-detail-header__head-main">
            <p className="gacha-list-card__genre">{gacha.category_name}</p>
            <h1 className="gacha-detail-header__title">{gacha.name}</h1>
          </div>
          <div className="gacha-detail-header__head-side">
            <span className="stat-pill">{gacha.draw_coin} coin / 回</span>
            <span className="stat-pill">最低保証 {gacha.prize_min_guarantee_coin} coin</span>
          </div>
        </div>
        <div className="gacha-list-card__meter slot-meter" title={`残り ${gacha.remaining_slots} / ${gacha.slots}`}>
          <div className="slot-meter__track">
            <div
              className="slot-meter__fill"
              style={{ width: `${soldOut ? 0 : fill}%` }}
            />
          </div>
          <span className="slot-meter__label">残り {gacha.remaining_slots} / {gacha.slots}</span>
        </div>
        <div className="gacha-detail-header__actions">{drawButton}</div>
        {hint}
        {error}
        {belowDraw}
      </div>
    </div>
  )
}
