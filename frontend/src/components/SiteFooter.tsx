import { Link } from 'react-router-dom'
import { useAuth } from '../auth'
import { BrandLogo } from './BrandLogo'

export function SiteFooter() {
  const { isAuthenticated } = useAuth()
  const profileLabel = isAuthenticated ? 'マイページ' : 'ログイン'

  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <BrandLogo variant="mark" className="site-footer__logo" />
          <strong>ガチャステーション</strong>
        </div>
        <nav className="site-footer__nav" aria-label="フッターナビ">
          <Link to="/">ホーム</Link>
          <Link to="/results">獲得履歴</Link>
          <Link to="/coin_histories">コイン履歴</Link>
          <Link to="/profile">{profileLabel}</Link>
        </nav>
        <p className="site-footer__copy">© {new Date().getFullYear()} ガチャステーション</p>
      </div>
    </footer>
  )
}
