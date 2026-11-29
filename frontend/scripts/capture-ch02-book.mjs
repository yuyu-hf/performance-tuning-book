import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const OUT = path.resolve(import.meta.dirname, '../../book/images/ch02')
const BASE = 'http://127.0.0.1:5173'
const API = 'http://127.0.0.1:8080'
const VIEWPORT = { width: 1280, height: 800 }
const GACHA_ID = 10
const EMAIL = 'demo@example.com'

async function seedAuth(page) {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await page.evaluate(
    async ({ apiBase, email }) => {
      const r = await fetch(`${apiBase}/auth/signin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      if (!r.ok) throw new Error(`signin ${r.status}`)
      const j = await r.json()
      localStorage.setItem('gacha_access_token', j.access_token)
      localStorage.setItem('gacha_user_email', j.email)
    },
    { apiBase: API, email: EMAIL },
  )
  await page.reload({ waitUntil: 'networkidle' })
}

async function waitNoSkeleton(page) {
  await page.locator('.gacha-skel-banner, .gacha-skel-card').first().waitFor({ state: 'hidden', timeout: 20000 }).catch(() => {})
}

async function shot(page, file, route, ready) {
  await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' })
  if (ready) await ready(page)
  await waitNoSkeleton(page)
  await page.screenshot({ path: path.join(OUT, file), fullPage: false })
  console.log('wrote', file, route)
}

async function main() {
  await mkdir(OUT, { recursive: true })
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 })
  const page = await context.newPage()
  await seedAuth(page)

  await shot(page, 'ch02-charge-home.png', '/', async (p) => {
    await p.waitForSelector('.gacha-list-card', { timeout: 20000 })
  })
  await shot(page, 'ch02-draw-home.png', '/', async (p) => {
    await p.waitForSelector('.gacha-list-card', { timeout: 20000 })
  })
  await shot(page, 'ch02-refund-home.png', '/', async (p) => {
    await p.waitForSelector('.gacha-list-card', { timeout: 20000 })
  })

  await shot(page, 'ch02-charge-profile.png', '/profile', async (p) => {
    await p.waitForSelector('.wallet-card__balance', { timeout: 20000 })
  })

  await shot(page, 'ch02-charge-page.png', '/charge', async (p) => {
    await p.waitForSelector('.wallet-card__balance', { timeout: 20000 })
    await p.waitForSelector('.charge-row input', { timeout: 20000 })
  })

  await shot(page, 'ch02-draw-detail.png', `/gachas/${GACHA_ID}`, async (p) => {
    await p.waitForSelector('.gacha-detail-header__title', { timeout: 30000 })
  })

  await page.goto(`${BASE}/gachas/${GACHA_ID}`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.gacha-detail-header__title', { timeout: 30000 })
  await page.getByRole('button', { name: 'ガチャを引く' }).click()
  await page.getByRole('button', { name: '1連' }).click()
  await page.locator('.draw-batch-reveal').waitFor({ state: 'visible', timeout: 45000 })
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(OUT, 'ch02-draw-pull.png') })
  console.log('wrote ch02-draw-pull.png draw reveal')

  await page.goto(`${BASE}/results`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.card-grid--results .result-prize-card', { timeout: 20000 })
  await waitNoSkeleton(page)
  await page.screenshot({ path: path.join(OUT, 'ch02-refund-results.png') })
  console.log('wrote ch02-refund-results.png')

  const card = page.locator('.card-grid--results .result-prize-card').first()
  await card.locator('input[type="checkbox"]').check()
  await page.waitForTimeout(200)
  await page.screenshot({ path: path.join(OUT, 'ch02-refund-exchange.png') })
  console.log('wrote ch02-refund-exchange.png')

  await page.screenshot({ path: path.join(OUT, 'ch02-draw-refund-preview.png') })
  console.log('wrote ch02-draw-refund-preview.png (results + selection)')

  await browser.close()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
