import { useId } from 'react'
import { LogoMarkPaths } from './LogoMarkSvg'

type Props = {
  className?: string
}

/**
 * 横組みロゴ。ロゴタイプはインライン SVG text（ページの Web フォント）。
 */
export function LogoFullSvg({ className }: Props) {
  const uid = useId().replace(/:/g, '')
  const top = `capTop-${uid}`
  const shine = `capShine-${uid}`
  const typeGrad = `logoType-${uid}`

  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 220 48"
      role="img"
      aria-label="ガチャステ"
    >
      <defs>
        <linearGradient id={top} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0ea5e9" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>
        <linearGradient id={shine} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={typeGrad} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#0ea5e9" />
        </linearGradient>
      </defs>
      <g transform="translate(2 4) scale(0.92)">
        <LogoMarkPaths topId={top} shineId={shine} />
      </g>
      <text x="52" y="32" className="logo-full__type" fill={`url(#${typeGrad})`}>
        ガチャステ
      </text>
      <circle cx="208" cy="14" r="3" fill="#fbbf24" opacity="0.95" />
      <circle cx="198" cy="20" r="2" fill="#38bdf8" />
    </svg>
  )
}
