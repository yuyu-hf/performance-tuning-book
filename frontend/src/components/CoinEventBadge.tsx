import type { CoinHistoryEvent } from '../api/client'

const EVENT_LABEL: Record<CoinHistoryEvent, string> = {
  charge: 'チャージ',
  gacha_draw: 'ガチャ',
  goods_exchange: '交換',
}

export function CoinEventBadge({ event }: { event: CoinHistoryEvent }) {
  return (
    <span className={`coin-event coin-event--${event}`}>
      <span className="coin-event__dot" aria-hidden />
      {EVENT_LABEL[event]}
    </span>
  )
}
