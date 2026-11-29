import { NavLink } from 'react-router-dom'
import { useAuth } from '../auth'

const tabs = [
  { to: '/', label: 'ホーム', icon: 'home' },
  { to: '/results', label: '獲得', icon: 'gift' },
  { to: '/coin_histories', label: '履歴', icon: 'coin' },
  { to: '/profile', labelLoggedIn: 'マイ', labelLoggedOut: 'ログイン', icon: 'user' },
] as const

function TabIcon({ name }: { name: (typeof tabs)[number]['icon'] }) {
  switch (name) {
    case 'home':
      return (
        <svg viewBox="0 0 24 24" aria-hidden>
          <path
            d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z"
            fill="currentColor"
          />
        </svg>
      )
    case 'gift':
      return (
        <svg viewBox="0 0 24 24" aria-hidden>
          <path
            d="M12 3 9 6H6v3h12V6h-3l-3-3Zm-8 8v8h16v-8H4Zm2 2h12v4H6v-4Z"
            fill="currentColor"
          />
        </svg>
      )
    case 'coin':
      return (
        <svg viewBox="0 0 24 24" aria-hidden>
          <circle cx="12" cy="12" r="9" fill="currentColor" opacity="0.35" />
          <path
            d="M12 6c3.3 0 6 1.3 6 3s-2.7 3-6 3-6-1.3-6-3 2.7-3 6-3Zm0 12c-3.3 0-6-1.3-6-3v1.5c0 1.7 2.7 3 6 3s6-1.3 6-3V15c0 1.7-2.7 3-6 3Z"
            fill="currentColor"
          />
        </svg>
      )
    case 'user':
      return (
        <svg viewBox="0 0 24 24" aria-hidden>
          <path
            d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5Z"
            fill="currentColor"
          />
        </svg>
      )
  }
}

export function BottomNav() {
  const { isAuthenticated } = useAuth()

  return (
    <nav className="bottom-nav" aria-label="メインメニュー">
      {tabs.map((tab) => {
        const label =
          'labelLoggedIn' in tab
            ? isAuthenticated
              ? tab.labelLoggedIn
              : tab.labelLoggedOut
            : tab.label
        return (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.to === '/'}
          className={({ isActive }) =>
            `bottom-nav__item${isActive ? ' bottom-nav__item--active' : ''}`
          }
        >
          <span className="bottom-nav__icon">
            <TabIcon name={tab.icon} />
          </span>
          <span className="bottom-nav__label">{label}</span>
        </NavLink>
        )
      })}
    </nav>
  )
}
