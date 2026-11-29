import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const OUT = '/opt/cursor/artifacts'
const BASE = 'http://127.0.0.1:5173'
const API = 'http://127.0.0.1:8080'

async function seedAuth(page) {
  await page.goto(`${BASE}/`)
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
}

async function drawUntilHighTier(page) {
  await page.goto(`${BASE}/gachas/7`, { waitUntil: 'networkidle' })
  for (let i = 0; i < 15; i++) {
    await page.getByRole('button', { name: /ガチャを引く/ }).click()
    await page.waitForTimeout(2400)
    if (await page.locator('.draw-reveal--legendary').count()) {
      await page.waitForTimeout(500)
      return true
    }
    if (await page.locator('.draw-reveal').count()) {
      await page.waitForTimeout(400)
    }
  }
  return await page.locator('.draw-reveal--legendary').count() > 0
}

async function main() {
  await mkdir(OUT, { recursive: true })
  const browser = await chromium.launch()

  const desktop = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  })
  const page = await desktop.newPage()
  await seedAuth(page)

  const shots = [
    ['/', '.gacha-list-card', 'web-home-desktop.png'],
    ['/gachas/7', '.gacha-banner', 'web-detail-desktop.png'],
    ['/results', '.data-table--web tbody tr', 'web-results-desktop.png'],
    ['/coin_histories', '.data-table--web tbody tr', 'web-histories-desktop.png'],
    ['/profile', '.wallet-card__balance', 'web-profile-desktop.png'],
  ]

  for (const [route, sel, file] of shots) {
    await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' })
    await page.waitForSelector(sel, { timeout: 20000 })
    await page.screenshot({ path: path.join(OUT, file) })
  }

  await drawUntilHighTier(page)
  await page.screenshot({ path: path.join(OUT, 'web-draw-legendary-desktop.png') })

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  })
  const m = await mobile.newPage()
  await m.goto(`${BASE}/profile`)
  await m.evaluate(async (apiBase) => {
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
  await m.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await m.waitForSelector('.gacha-list-card', { timeout: 20000 })
  await m.screenshot({ path: path.join(OUT, 'web-home-mobile.png') })

  await browser.close()
  console.log('Screenshots saved to', OUT)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
