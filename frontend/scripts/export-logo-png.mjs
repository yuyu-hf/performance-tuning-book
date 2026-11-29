import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const OUT = '/opt/cursor/artifacts'
const BASE = 'http://127.0.0.1:5173'

async function main() {
  await mkdir(OUT, { recursive: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 800, height: 200 } })
  await page.goto(BASE, { waitUntil: 'networkidle' })
  const logoSvg = page.locator('svg.brand-logo--full')
  await logoSvg.waitFor({ timeout: 15000 })
  const ok = await logoSvg.evaluate((el) => {
    const box = el.getBoundingClientRect()
    return box.width > 10 && box.height > 10
  })
  if (!ok) throw new Error('Logo SVG has zero size')

  const logo = page.locator('.site-header__brand')
  await logo.screenshot({ path: path.join(OUT, 'logo-gachaste-white-bg.png') })

  await page.evaluate(() => {
    document.documentElement.style.background =
      'linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%)'
    const header = document.querySelector('.site-header')
    if (header) header.style.background = 'transparent'
  })
  await logo.screenshot({ path: path.join(OUT, 'logo-gachaste-blue-bg.png') })

  await browser.close()
  console.log('Logo PNGs written to', OUT)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
