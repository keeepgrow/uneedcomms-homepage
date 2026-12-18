// 홈페이지 첫 화면을 1200x630 대표 썸네일(og-image)로 캡처한다.
// 사용: npm run dev 로 개발 서버를 띄운 뒤  node scripts/generate-og-image.mjs
import { createRequire } from 'node:module'
const repo = new URL('..', import.meta.url).pathname
const [out = repo + 'public/og-image.png', hp = '46'] = process.argv.slice(2)
const require = createRequire(repo + 'package.json')
const puppeteer = require('puppeteer-core')

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--lang=ko-KR'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 })
await page.evaluateOnNewDocument(() => {
  Object.defineProperty(navigator, 'languages', { get: () => ['ko-KR', 'ko'] })
  Object.defineProperty(navigator, 'language', { get: () => 'ko-KR' })
})
await page.goto('http://localhost:5173/', { waitUntil: 'load' })
await page.addStyleTag({
  content: `
  header [class*="_right_"], header [class*="_mobileMenu_"] { display: none !important; }
  header { position: absolute !important; background: transparent !important; }
  header [class*="_inner_"] { padding-left: 72px !important; }
  header [class*="_logoMark_"] { width: 228px !important; height: 38px !important; }
  section#top [class*="_cta_"] { display: none !important; }
  section#top [class*="_content_"] { top: 27% !important; padding-left: 72px !important; }
  section#top h1 { font-size: ${hp}px !important; line-height: 1.34 !important; font-weight: 500 !important; letter-spacing: -0.02em !important; }
  html { scrollbar-width: none; } ::-webkit-scrollbar { display: none; }
  `,
})
await page.evaluate(() => document.fonts.ready)
await new Promise((r) => setTimeout(r, 2500))
await page.screenshot({ path: out, type: 'png', clip: { x: 0, y: 0, width: 1200, height: 630 } })
await browser.close()
console.log('saved', out)
