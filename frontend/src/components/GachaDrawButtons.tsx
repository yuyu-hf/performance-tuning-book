import type { CSSProperties } from 'react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { gachaGradient } from '../design/prizeTheme'

type Props = {
  gachaName: string
  thumbnailUrl?: string | null
  drawCoin: number
  remainingSlots: number
  coinBalance: number | null
  soldOut: boolean
  drawing: boolean
  hasEmail: boolean
  onDraw: (count: number) => void
}

const COUNTS = [1, 10, 100] as const

function labelFor(count: number) {
  if (count === 1) return '1連'
  if (count === 10) return '10連'
  return '100連'
}

function SheetThumbOrb() {
  return (
    <svg viewBox="0 0 64 64" className="gacha-draw-sheet__thumb-svg" aria-hidden>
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

export function GachaDrawButtons({
  gachaName,
  thumbnailUrl,
  drawCoin,
  remainingSlots,
  coinBalance,
  soldOut,
  drawing,
  hasEmail,
  onDraw,
}: Props) {
  const [panelOpen, setPanelOpen] = useState(false)
  const thumbStyle = {
    '--gacha-gradient': gachaGradient(gachaName),
  } as CSSProperties
  const thumbSrc = thumbnailUrl?.trim() || null

  useEffect(() => {
    if (drawing) setPanelOpen(false)
  }, [drawing])

  useEffect(() => {
    if (!panelOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPanelOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panelOpen])

  useEffect(() => {
    if (!panelOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [panelOpen])

  if (soldOut) {
    return (
      <div className="gacha-draw-buttons gacha-draw-buttons--soldout">
        <button type="button" className="btn-draw btn-draw--block" disabled>
          完売しました
        </button>
      </div>
    )
  }

  function openPanel() {
    if (drawing || !hasEmail) return
    setPanelOpen(true)
  }

  function selectCount(count: number) {
    setPanelOpen(false)
    onDraw(count)
  }

  return (
    <>
      <button
        type="button"
        className={`btn-draw btn-draw--block${drawing ? ' btn-draw--spinning' : ''}`}
        disabled={drawing || !hasEmail}
        onClick={openPanel}
      >
        {drawing ? '抽選中…' : 'ガチャを引く'}
      </button>

      {panelOpen && (
        <div className="gacha-draw-sheet-root" role="presentation">
          <button
            type="button"
            className="gacha-draw-sheet__backdrop"
            aria-label="閉じる"
            onClick={() => setPanelOpen(false)}
          />
          <div
            className="gacha-draw-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={`${gachaName}の連数を選ぶ`}
          >
            <div className="gacha-draw-sheet__media" style={thumbStyle}>
              {thumbSrc ? (
                <img className="gacha-draw-sheet__thumb-img" src={thumbSrc} alt="" />
              ) : (
                <div className="gacha-draw-sheet__thumb-placeholder" aria-hidden>
                  <SheetThumbOrb />
                </div>
              )}
            </div>
            <div className="gacha-draw-sheet__body">
              <div className="gacha-draw-sheet__options" role="group" aria-label="連数を選んでガチャを引く">
                {COUNTS.map((count) => {
                  const cost = count * drawCoin
                  const overSlots = count > remainingSlots
                  const overCoins = coinBalance !== null && cost > coinBalance
                  const balanceLoading = hasEmail && coinBalance === null
                  const disabled = overSlots || overCoins || balanceLoading

                  let hint = `${cost} coin`
                  if (overSlots) hint = '残り口数不足'
                  else if (overCoins) hint = 'コイン不足'

                  return (
                    <button
                      key={count}
                      type="button"
                      className="btn-draw gacha-draw-sheet__option"
                      disabled={disabled}
                      onClick={() => selectCount(count)}
                    >
                      <span className="gacha-draw-buttons__label">{labelFor(count)}</span>
                      <span className="gacha-draw-buttons__cost">{hint}</span>
                    </button>
                  )
                })}
              </div>
              {coinBalance !== null &&
                COUNTS.some((count) => count * drawCoin > coinBalance) && (
                  <p className="gacha-draw-sheet__charge-hint">
                    <Link to="/charge">コインをチャージする</Link>
                  </p>
                )}
              <button
                type="button"
                className="gacha-draw-sheet__cancel"
                onClick={() => setPanelOpen(false)}
              >
                キャンセル
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
