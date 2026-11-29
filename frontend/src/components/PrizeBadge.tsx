import { themeFromPrize } from '../design/prizeTheme'

type Props = {
  prize: string | null | undefined
  size?: 'sm' | 'md'
}

export function PrizeBadge({ prize, size = 'md' }: Props) {
  const { cssClass, label } = themeFromPrize(prize)
  return (
    <span className={`prize-badge prize-badge--${size} ${cssClass}`}>
      <span className="prize-badge__gem" aria-hidden />
      {label}
    </span>
  )
}
