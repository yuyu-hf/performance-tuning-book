type SkeletonProps = {
  className?: string
  variant?: 'text' | 'block' | 'circle'
  style?: React.CSSProperties
}

export function Skeleton({ className = '', variant = 'block', style }: SkeletonProps) {
  return (
    <span
      className={`skeleton skeleton--${variant} ${className}`.trim()}
      style={style}
      aria-hidden
    />
  )
}

export function ResultsListSkeleton() {
  return (
    <div className="card-grid card-grid--results">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="result-prize-card result-prize-card--skeleton tier-default">
          <Skeleton className="result-prize-card__skel-illus" />
          <Skeleton variant="text" className="result-prize-card__skel-line" />
          <Skeleton variant="text" className="result-prize-card__skel-line result-prize-card__skel-line--short" />
        </div>
      ))}
    </div>
  )
}

export function GachaListSkeleton() {
  return (
    <div className="card-grid card-grid--gacha">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="gacha-list-card gacha-list-card--skeleton">
          <div className="gacha-list-card__link">
            <Skeleton className="gacha-list-card__skel-media" />
            <Skeleton className="gacha-list-card__skel-body" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function GachaDetailSkeleton() {
  return (
    <div className="gacha-detail detail-skeleton">
      <Skeleton className="gacha-detail-skel-thumb" />
      <Skeleton className="gacha-skel-line" />
      <Skeleton className="gacha-skel-button" />
      {[1, 2, 3, 4].map((i) => (
        <Skeleton key={i} className="gacha-prize-skel-row" />
      ))}
    </div>
  )
}
