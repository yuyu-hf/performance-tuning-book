type Phase = 'shake' | 'open'

export function DrawCapsule({ phase }: { phase: Phase }) {
  return (
    <div className="draw-capsule-scene" role="status" aria-live="polite">
      <p className="draw-capsule-scene__label">カプセル抽選中…</p>
      <div className={`draw-capsule draw-capsule--${phase}`}>
        <div className="draw-capsule__half draw-capsule__half--top">
          <span className="draw-capsule__shine" />
        </div>
        <div className="draw-capsule__half draw-capsule__half--bottom" />
        <div className="draw-capsule__core" aria-hidden />
      </div>
    </div>
  )
}
