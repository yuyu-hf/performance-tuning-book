import { useId } from 'react'

type MarkProps = {
  topId: string
  shineId: string
}

export function LogoMarkPaths({ topId, shineId }: MarkProps) {
  return (
    <>
      <path
        d="M24 4 C33 4 40 11 40 20 C40 29 33 36 24 36 C15 36 8 29 8 20 C8 11 15 4 24 4 Z"
        fill={`url(#${topId})`}
      />
      <path
        d="M8 20 C8 29 15 36 24 36 C33 36 40 29 40 20 C40 20 8 20 8 20 Z"
        fill="#ffffff"
        stroke="#dbeafe"
        strokeWidth="1"
      />
      <ellipse cx="24" cy="20" rx="32" ry="3" fill="#2563eb" opacity="0.12" />
      <path
        d="M14 12 C16 8 20 6 24 6 C28 6 32 8 34 12"
        fill="none"
        stroke={`url(#${shineId})`}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M24 14 L29 20 L24 27 L19 20 Z"
        fill="#fde68a"
        stroke="#f59e0b"
        strokeWidth="1.2"
      />
      <path
        d="M38 10 L39.2 12.8 L42 14 L39.2 15.2 L38 18 L36.8 15.2 L34 14 L36.8 12.8 Z"
        fill="#fbbf24"
      />
      <circle cx="10" cy="14" r="1.8" fill="#38bdf8" />
      <circle cx="36" cy="30" r="1.4" fill="#60a5fa" opacity="0.9" />
    </>
  )
}

type Props = {
  className?: string
  title?: string
}

/** ガチャカプセルマーク（パスのみ・フォント非依存） */
export function LogoMarkSvg({ className, title = 'ガチャステ' }: Props) {
  const uid = useId().replace(/:/g, '')
  const top = `capsuleTop-${uid}`
  const shine = `capsuleShine-${uid}`

  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      role="img"
      aria-label={title}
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
      </defs>
      <LogoMarkPaths topId={top} shineId={shine} />
    </svg>
  )
}
