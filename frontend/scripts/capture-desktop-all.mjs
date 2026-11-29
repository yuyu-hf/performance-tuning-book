import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const OUT = '/opt/cursor/artifacts'
const BASE = 'http://127.0.0.1:5173'
const API = 'http://127.0.0.1:8080'

const shots = [
  { route: '/', selector: '.gacha-list-card', file: 'web-home-desktop.png', fullPage: true },
  { route: '/gachas/11', selector: '.gacha-detail', file: 'web-detail-soldout-desktop.png' },
  { route: '/?genre=cospa', selector: '.genre-filter__chip--active', file: 'web-home-filter-cospa-desktop.png' },
  { route: '/results', selector: '.result-prize-card', file: 'web-results-desktop.png' },
  { route: '/coin_histories', selector: '.data-table--web tbody tr', file: 'web-histories-desktop.png' },
  { route: '/profile', selector: '.wallet-card__balance', file: 'web-profile-desktop.png' },
  {
    route: '/gachas/7', // SSレア狙い
    selector: '.gacha-detail',
    file: 'web-detail-desktop.png',
    fullPage: true,
  },
]

async function main() {
  await mkdir(OUT, { recursive: true })
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  })
  const page = await context.newPage()
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await page.evaluate(async (apiBase) => {
    const r = await fetch(`${apiBase}/auth/signin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'demo@example.com' }),
    })
    if (!r.ok) throw new Error(`signin ${r.status}`)
    const j = await r.json()
    localStorage.setItem('gacha_access_token', j.access_token)
    localStorage.setItem('gacha_user_email', j.email)
  }, API)
  await page.reload({ waitUntil: 'networkidle' })

  for (const { route, selector, file, fullPage } of shots) {
    await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' })
    await page.waitForSelector(selector, { timeout: 25000 })
    await page.screenshot({ path: path.join(OUT, file), fullPage: Boolean(fullPage) })
    console.log('wrote', file)
  }

  await browser.close()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
