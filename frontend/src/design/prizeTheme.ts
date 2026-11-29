/** 景品ラベル（API の prize）から S/A/B/C・ラストワン帯を決める */

export type PrizeTier = 'lastone' | 's' | 'a' | 'b' | 'c' | 'default'

export type PrizeTheme = {
  tier: PrizeTier
  label: string
  cssClass: string
}

const TIER_ORDER: PrizeTier[] = ['lastone', 's', 'a', 'b', 'c', 'default']

const TIER_LABEL: Record<Exclude<PrizeTier, 'default'>, string> = {
  lastone: 'ラストワン賞',
  s: 'S賞',
  a: 'A賞',
  b: 'B賞',
  c: 'C賞',
}

export function prizeTierFromLabel(prize: string | null | undefined): PrizeTier {
  const raw = (prize ?? '').trim()
  if (!raw) return 'default'
  if (raw.includes('ラストワン')) return 'lastone'
  if (raw.includes('S賞') || /^S$/i.test(raw)) return 's'
  if (raw.includes('A賞') || /^A$/i.test(raw)) return 'a'
  if (raw.includes('B賞') || /^B$/i.test(raw)) return 'b'
  if (raw.includes('C賞') || /^C$/i.test(raw)) return 'c'
  return 'default'
}

export function prizeDisplayLabel(prize: string | null | undefined): string {
  const tier = prizeTierFromLabel(prize)
  if (tier === 'default') return prize?.trim() || '—'
  return TIER_LABEL[tier]
}

export function themeFromPrize(prize: string | null | undefined): PrizeTheme {
  const tier = prizeTierFromLabel(prize)
  const label = prizeDisplayLabel(prize)
  return { tier, label, cssClass: `tier-${tier}` }
}

export const PRIZE_TIER_SECTIONS: Exclude<PrizeTier, 'default'>[] = [
  's',
  'a',
  'b',
  'c',
  'lastone',
]

export function prizeSectionTitle(tier: Exclude<PrizeTier, 'default'>): string {
  return TIER_LABEL[tier]
}

/** ガチャ名から安定したアクセント色相（0–360） */
export function hueFromName(name: string): number {
  let h = 0
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) % 360
  }
  return h
}

export function gachaGradient(name: string): string {
  const h = hueFromName(name)
  const hue = 195 + (h % 50) - 25
  return `linear-gradient(135deg, hsl(${hue} 85% 58%) 0%, hsl(${hue + 15} 75% 48%) 100%)`
}

export function compareTier(a: PrizeTier, b: PrizeTier): number {
  return TIER_ORDER.indexOf(a) - TIER_ORDER.indexOf(b)
}
