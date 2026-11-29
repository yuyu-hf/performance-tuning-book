import { LogoFullSvg } from './logo/LogoFullSvg'
import { LogoMarkSvg } from './logo/LogoMarkSvg'

type Props = {
  className?: string
  variant?: 'full' | 'mark'
}

export function BrandLogo({ className = '', variant = 'full' }: Props) {
  if (variant === 'mark') {
    return <LogoMarkSvg className={`brand-logo brand-logo--mark ${className}`.trim()} />
  }
  return <LogoFullSvg className={`brand-logo brand-logo--full ${className}`.trim()} />
}
