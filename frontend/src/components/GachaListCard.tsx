import { Link } from 'react-router-dom'
import { GachaListCardContent } from './GachaListCardContent'
import type { GachaListItem } from '../api/client'

export function GachaListCard({
  g,
  thumbnailUrl,
}: {
  g: GachaListItem
  thumbnailUrl?: string | null
}) {
  const soldOut = g.remaining_slots <= 0
  return (
    <article
      className={`gacha-list-card gacha-list-card--float${soldOut ? ' gacha-list-card--soldout' : ''}`}
    >
      <Link to={`/gachas/${g.id}`} className="gacha-list-card__link">
        <GachaListCardContent
          name={g.name}
          categoryName={g.category_name}
          drawCoin={g.draw_coin}
          slots={g.slots}
          remainingSlots={g.remaining_slots}
          featured={g.is_featured}
          soldOut={soldOut}
          thumbnailUrl={thumbnailUrl}
        />
      </Link>
    </article>
  )
}
