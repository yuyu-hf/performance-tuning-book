import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth'
import { BrandLogo } from './BrandLogo'

const baseNavItems = [
  { to: '/', label: 'ホーム', end: true },
  { to: '/results', label: '獲得履歴' },
  { to: '/coin_histories', label: 'コイン履歴' },
] as const

export function SiteHeader() {
  const { email, isAuthenticated } = useAuth()
  const profileNav = {
    to: '/profile',
    label: isAuthenticated ? 'マイページ' : 'ログイン',
  } as const
  const navItems = [...baseNavItems, profileNav]
  const [menuOpen, setMenuOpen] = useState(false)
  const [balance, setBalance] = useState<number | null>(null)

  useEffect(() => {
    if (!isAuthenticated) {
      setBalance(null)
      return
    }
    api
      .getProfile()
      .then((p) => setBalance(p.coin_balance))
      .catch(() => setBalance(null))
  }, [isAuthenticated])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link to="/" className="site-header__brand" aria-label="ガチャステーション ホーム">
          <BrandLogo />
        </Link>

        <button
          type="button"
          className="site-header__menu-btn"
          aria-expanded={menuOpen}
          aria-controls="site-nav"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span className="site-header__menu-icon" aria-hidden />
          <span className="visually-hidden">メニュー</span>
        </button>

        <nav
          id="site-nav"
          className={`site-header__nav${menuOpen ? ' site-header__nav--open' : ''}`}
          aria-label="グローバルナビゲーション"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={'end' in item ? item.end : false}
              className={({ isActive }) =>
                `site-header__link${isActive ? ' site-header__link--active' : ''}`
              }
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="site-header__actions">
          {email && balance != null && (
            <Link to="/charge" className="site-header__coins" title="コインチャージ">
              <span className="site-header__coins-icon" aria-hidden>◎</span>
              {balance.toLocaleString()}
            </Link>
          )}
          {isAuthenticated && email ? (
            <span className="site-header__user" title={email}>
              <span className="site-header__user-dot" aria-hidden />
              {email}
            </span>
          ) : null}
        </div>
      </div>
    </header>
  )
}
