import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const OUT = '/opt/cursor/artifacts'
const BASE = 'http://127.0.0.1:5173'
const API = 'http://127.0.0.1:8080'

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

  await page.goto(`${BASE}/gachas/7`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'ガチャを引く' }).click()
  await page.waitForSelector('.gacha-draw-sheet', { timeout: 15000 })
  await page.screenshot({
    path: path.join(OUT, 'web-detail-draw-sheet-desktop.png'),
    fullPage: false,
  })
  console.log('wrote web-detail-draw-sheet-desktop.png')

  await browser.close()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
