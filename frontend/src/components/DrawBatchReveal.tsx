import type { GachaDrawBatchResult } from '../api/client'
import { themeFromPrize } from '../design/prizeTheme'
import { ConfettiBurst } from './ConfettiBurst'
import { GoodsCard } from './GoodsCard'

type Props = {
  batch: GachaDrawBatchResult
}

export function DrawBatchReveal({ batch }: Props) {
  const scroll = batch.gacha_results.length > 12
  const hasLegendary = batch.gacha_results.some((r) => {
    const { tier } = themeFromPrize(r.prize)
    return tier === 's' || tier === 'lastone'
  })

  return (
    <div
      className={`draw-batch-reveal${scroll ? ' draw-batch-reveal--scroll' : ''}${hasLegendary ? ' draw-batch-reveal--celebrate' : ''}`}
      role="status"
    >
      {batch.draw_count <= 10 && <ConfettiBurst active />}
      <p className="draw-batch-reveal__headline">
        {batch.draw_count}連の結果（{batch.spent_coin} coin）
      </p>
      <div className="draw-batch-reveal__grid">
        {batch.gacha_results.map((result) => (
          <div key={result.id} className="draw-batch-reveal__cell">
            <GoodsCard
              name={result.goods_name}
              prize={result.prize}
              coin={result.exchangeable_coin}
              glow={themeFromPrize(result.prize).tier === 's'}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
