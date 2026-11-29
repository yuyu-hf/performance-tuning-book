import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <div className="app-shell__bg" aria-hidden />
      <SiteHeader />
      <main className="site-main">
        <div className="site-container">{children}</div>
      </main>
      <SiteFooter />
    </div>
  )
}
