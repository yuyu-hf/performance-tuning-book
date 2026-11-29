import type { GachaListItem } from './api/client'

export function sortGachaList(items: GachaListItem[]): GachaListItem[] {
  return items.toSorted((a, b) => {
    const aSoldOut = a.remaining_slots <= 0
    const bSoldOut = b.remaining_slots <= 0
    if (aSoldOut !== bSoldOut) {
      return aSoldOut ? 1 : -1
    }

    const aFeatured = a.is_featured && !aSoldOut
    const bFeatured = b.is_featured && !bSoldOut
    if (aFeatured !== bFeatured) {
      return aFeatured ? -1 : 1
    }

    const byReleasedAt = Date.parse(b.released_at) - Date.parse(a.released_at)
    if (byReleasedAt !== 0) {
      return byReleasedAt
    }
    return a.id - b.id
  })
}
