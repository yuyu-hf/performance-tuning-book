import type { GachaDrawGoods, GachaGoods } from '../api/client'
import { themeFromPrize } from '../design/prizeTheme'
import { ConfettiBurst } from './ConfettiBurst'
import { GoodsCard } from './GoodsCard'
import { PrizeBadge } from './PrizeBadge'

export function DrawReveal({ result }: { result: GachaDrawGoods }) {
  const { cssClass, tier } = themeFromPrize(result.prize)
  const isHighTier = tier === 's' || tier === 'lastone'

  return (
    <div
      className={`draw-reveal ${cssClass} ${isHighTier ? 'draw-reveal--legendary' : ''}`}
      role="status"
    >
      <ConfettiBurst active />
      <div className="draw-reveal__burst" aria-hidden />
      <div className="draw-reveal__sparkles" aria-hidden>
        <span>✦</span>
        <span>★</span>
        <span>✦</span>
      </div>
      <p className="draw-reveal__headline">
        {isHighTier ? '大当たり！！ 🎉' : '当選おめでとう 🎉'}
      </p>
      <div className="draw-reveal__card-wrap">
        <GoodsCard
          name={result.goods_name}
          prize={result.prize}
          coin={result.exchangeable_coin}
          glow
        />
      </div>
      <p className="draw-reveal__meta">
        <span className="draw-reveal__coin">
          <span className="draw-reveal__coin-icon" aria-hidden>◎</span>
          {result.exchangeable_coin}
        </span>
        <PrizeBadge prize={result.prize} />
      </p>
    </div>
  )
}

export function GoodsRow({ goods }: { goods: GachaGoods }) {
  return <GoodsCard name={goods.name} prize={goods.prize} coin={goods.coin} />
}
