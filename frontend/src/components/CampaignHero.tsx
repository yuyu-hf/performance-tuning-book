export function CampaignHero() {
  return (
    <div className="campaign-hero">
      <div className="campaign-hero__badges">
        <span className="campaign-hero__badge campaign-hero__badge--hot">今だけ！</span>
        <span className="campaign-hero__badge campaign-hero__badge--new">NEW</span>
      </div>
      <p className="campaign-hero__scribble">✨ 毎日ワクワク更新中</p>
      <h2 className="campaign-hero__title">
        春のスペシャル
        <br />
        ガチャフェス 🎉
      </h2>
      <p className="campaign-hero__lead">
        ガチャステで人気ガチャがコインお得に。気になるガチャをチェック！
      </p>
      <a href="#gacha-list" className="campaign-hero__cta btn-bounce">
        ガチャ一覧を見る →
      </a>
      <div className="campaign-hero__sparkle" aria-hidden />
    </div>
  )
}
