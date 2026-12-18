// 빌드 결과(dist)가 검색엔진·AI 크롤러 정책을 지키는지 검사한다.  npm run check:seo
// 하나라도 어긋나면 종료 코드 1 → PR 검사와 배포가 멈춘다.
//
// 검사 항목
//   1. 주소별 페이지: 파일 존재, title·description·robots·canonical 이 정확히 하나씩,
//      canonical·og:url 이 정본 주소와 일치, 페이지끼리 title·description 이 겹치지 않음
//   2. 소유권 확인 메타 2종이 모든 페이지에 원래 값 그대로 있음
//   3. 색인·인용을 막는 신호(noindex, nosnippet, noarchive, data-nosnippet 등)가 섞여 들지 않음
//   4. 404.html 은 noindex
//   5. robots.txt: 그룹 하나(User-agent: *), 전체 허용, Sitemap 선언
//   6. sitemap.xml: 색인 대상 주소와 정확히 일치하고 모두 실제 파일이 있음
//   7. 보호 자산(/go/*, /feed/*, /news.xml)이 빌드 과정에서 바뀌지 않음
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { PAGES, ROBOTS_INDEX, SITE_ORIGIN, absoluteUrl } from '../src/seo/site.js'

const root = process.cwd()
const dist = resolve(root, 'dist')
const errors = []
const fail = (msg) => errors.push(msg)
const read = (rel) => readFileSync(resolve(dist, rel), 'utf8')
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex')

if (!existsSync(dist)) {
  console.error('check-seo: dist 폴더가 없습니다. 먼저 npm run build 를 실행하세요.')
  process.exit(1)
}

// 값을 바꾸면 Google 검색·비즈니스 프로필 연결이 끊긴다. 일부러 바꿀 때만 여기도 고친다.
const VERIFICATION = {
  'google-site-verification': 'bi96toGTmKCyZgDHrej-77-KNIHpt7s_xNmltMYTNlA',
  'business-profile-verification': 'c4vDDw-dAvsaBcvYtzA2Eqoyrf1JxdqcdIlxDsPt5aU',
}

// 색인·미리보기·AI 인용을 제한하는 신호. 공개 페이지에 있으면 안 된다.
const RESTRICTIVE = [
  /\bnoindex\b/i,
  /\bnofollow\b/i,
  /\bnosnippet\b/i,
  /\bnoarchive\b/i,
  /\bnoimageindex\b/i,
  /\bnotranslate\b/i,
  /\bnoai\b/i,
  /\bnoimageai\b/i,
  /max-snippet:\s*0\b/i,
  /max-image-preview:\s*(none|standard)\b/i,
  /max-video-preview:\s*0\b/i,
  /unavailable_after/i,
]

const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? null
const tags = (html, re) => html.match(re) || []
const metaByName = (html, name) =>
  tags(html, /<meta\b[^>]*>/g).filter((t) => attr(t, 'name') === name)
const metaByProp = (html, prop) =>
  tags(html, /<meta\b[^>]*>/g).filter((t) => attr(t, 'property') === prop)

function exactlyOne(list, label, where) {
  if (list.length !== 1) fail(`${where}: ${label} 이(가) ${list.length}개입니다(1개여야 함).`)
  return list[0] ?? ''
}

function checkVerification(html, where) {
  for (const [name, value] of Object.entries(VERIFICATION)) {
    const found = metaByName(html, name)
    if (found.length !== 1 || attr(found[0], 'content') !== value) {
      fail(`${where}: 소유권 확인 메타 ${name} 이 없거나 값이 바뀌었습니다.`)
    }
  }
}

function checkHead(html, where) {
  const title = exactlyOne(tags(html, /<title>[^<]*<\/title>/g), '<title>', where)
  const desc = exactlyOne(metaByName(html, 'description'), 'meta description', where)
  const robots = exactlyOne(metaByName(html, 'robots'), 'meta robots', where)
  return {
    title: title.replace(/<\/?title>/g, ''),
    description: attr(desc, 'content') || '',
    robots: attr(robots, 'content') || '',
    canonicals: tags(html, /<link\b[^>]*rel="canonical"[^>]*>/g),
    ogUrl: metaByProp(html, 'og:url').map((t) => attr(t, 'content')),
  }
}

// ── 1~3. 주소별 페이지 ─────────────────────────────────────────────
const seenTitle = new Map()
const seenDesc = new Map()
for (const page of PAGES) {
  const rel = `${page.path.slice(1)}index.html`
  const where = `${page.path} (${rel})`
  if (!existsSync(resolve(dist, rel))) {
    fail(`${where}: 파일이 없습니다.`)
    continue
  }
  const html = read(rel)
  const head = checkHead(html, where)
  checkVerification(html, where)

  if (!html.includes(`<html lang="${page.lang}">`)) fail(`${where}: <html lang> 이 ${page.lang} 가 아닙니다.`)
  if (head.title !== page.title.replace(/&/g, '&amp;')) fail(`${where}: title 이 site.js 와 다릅니다.`)
  if (head.robots !== ROBOTS_INDEX) fail(`${where}: meta robots 가 "${head.robots}" 입니다.`)
  if (head.ogUrl.length !== 1 || head.ogUrl[0] !== absoluteUrl(page.path)) {
    fail(`${where}: og:url 이 정본 주소와 다릅니다.`)
  }
  for (const prop of ['og:title', 'og:description', 'og:image', 'og:locale']) {
    if (metaByProp(html, prop).length !== 1) fail(`${where}: ${prop} 이 1개가 아닙니다.`)
  }
  if (metaByName(html, 'twitter:card').length !== 1) fail(`${where}: twitter:card 가 1개가 아닙니다.`)

  if (page.indexable) {
    if (head.canonicals.length !== 1 || attr(head.canonicals[0], 'href') !== absoluteUrl(page.path)) {
      fail(`${where}: canonical 이 자기 주소(${absoluteUrl(page.path)})가 아닙니다.`)
    }
    if (seenTitle.has(head.title)) fail(`${where}: title 이 ${seenTitle.get(head.title)} 와 같습니다.`)
    if (seenDesc.has(head.description)) fail(`${where}: description 이 ${seenDesc.get(head.description)} 와 같습니다.`)
    seenTitle.set(head.title, page.path)
    seenDesc.set(head.description, page.path)
  } else if (head.canonicals.length !== 0) {
    fail(`${where}: 색인 대상이 아닌데 canonical 이 있습니다.`)
  }

  for (const re of RESTRICTIVE) {
    if (re.test(head.robots)) fail(`${where}: meta robots 에 제한 신호(${re.source})가 있습니다.`)
  }
  for (const name of ['googlebot', 'bingbot', 'google-extended', 'GPTBot', 'ClaudeBot']) {
    if (metaByName(html, name).length) fail(`${where}: 봇 전용 메타(${name})가 있습니다.`)
  }
  if (/data-nosnippet/i.test(html)) fail(`${where}: data-nosnippet 속성이 있습니다.`)
  if (/<meta\b[^>]*name="keywords"/i.test(html)) fail(`${where}: meta keywords 는 쓰지 않습니다.`)
}

// ── 4. 404.html ────────────────────────────────────────────────────
if (!existsSync(resolve(dist, '404.html'))) {
  fail('404.html: 파일이 없습니다.')
} else {
  const html = read('404.html')
  const head = checkHead(html, '404.html')
  checkVerification(html, '404.html')
  if (!/\bnoindex\b/.test(head.robots)) fail('404.html: noindex 가 없습니다.')
  if (head.canonicals.length) fail('404.html: canonical 이 있으면 안 됩니다.')
}

// ── 5. robots.txt ──────────────────────────────────────────────────
if (!existsSync(resolve(dist, 'robots.txt'))) {
  fail('robots.txt: 파일이 없습니다.')
} else {
  const lines = read('robots.txt')
    .split('\n')
    .map((l) => l.replace(/#.*/, '').trim())
    .filter(Boolean)
  const of = (key) =>
    lines.filter((l) => l.toLowerCase().startsWith(`${key}:`)).map((l) => l.slice(key.length + 1).trim())
  const agents = of('user-agent')
  if (agents.length !== 1 || agents[0] !== '*') {
    fail(`robots.txt: User-agent 그룹은 "*" 하나만 둡니다(현재: ${agents.join(', ') || '없음'}).`)
  }
  if (of('disallow').some((v) => v !== '')) fail('robots.txt: Disallow 규칙이 있습니다(전체 허용 정책).')
  if (!of('allow').includes('/')) fail('robots.txt: Allow: / 가 없습니다.')
  if (!of('sitemap').includes(`${SITE_ORIGIN}/sitemap.xml`)) fail('robots.txt: Sitemap 선언이 없습니다.')
  const signal = of('content-signal')
  if (signal.length !== 1 || /=\s*no\b/i.test(signal[0])) {
    fail('robots.txt: Content-Signal 은 한 줄, 모두 yes 여야 합니다.')
  }
}

// ── 6. sitemap.xml ─────────────────────────────────────────────────
if (!existsSync(resolve(dist, 'sitemap.xml'))) {
  fail('sitemap.xml: 파일이 없습니다.')
} else {
  const xml = read('sitemap.xml')
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  const expected = PAGES.filter((p) => p.indexable).map((p) => absoluteUrl(p.path))
  for (const url of expected) if (!locs.includes(url)) fail(`sitemap.xml: ${url} 이 빠졌습니다.`)
  for (const url of locs) {
    if (!expected.includes(url)) fail(`sitemap.xml: 색인 대상이 아닌 ${url} 이 들어 있습니다.`)
    const rel = `${url.slice(SITE_ORIGIN.length + 1)}index.html`
    if (!existsSync(resolve(dist, rel))) fail(`sitemap.xml: ${url} 에 해당하는 파일(${rel})이 없습니다.`)
  }
  if (new Set(locs).size !== locs.length) fail('sitemap.xml: 같은 주소가 두 번 들어 있습니다.')
  for (const m of xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(m[1])) fail(`sitemap.xml: lastmod 형식이 잘못됐습니다(${m[1]}).`)
  }
}

// ── 7. 보호 자산 ───────────────────────────────────────────────────
// /go/* 와 /feed/* 는 ChatGPT Business Hub 상품 피드 검증에 묶여 있다.
// 빌드가 이 파일들을 건드리지 않았는지(원본과 바이트 단위로 같은지) 확인한다.
function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
}
let protectedCount = 0
for (const folder of ['go', 'feed']) {
  const src = resolve(root, 'public', folder)
  if (!existsSync(src)) continue
  for (const file of walk(src)) {
    if (file.endsWith('.DS_Store')) continue
    const rel = relative(resolve(root, 'public'), file)
    const out = resolve(dist, rel)
    if (!existsSync(out)) fail(`보호 자산: dist/${rel} 이 없습니다.`)
    else if (sha(out) !== sha(file)) fail(`보호 자산: dist/${rel} 이 원본과 다릅니다.`)
    protectedCount++
  }
}
for (const file of existsSync(resolve(dist, 'go')) ? walk(resolve(dist, 'go')) : []) {
  if (!file.endsWith('index.html')) continue
  const html = readFileSync(file, 'utf8')
  const rel = relative(dist, file)
  if (!/<meta http-equiv="refresh"/.test(html)) fail(`보호 자산: ${rel} 에 이동(meta refresh)이 없습니다.`)
  const canonical = attr(tags(html, /<link\b[^>]*rel="canonical"[^>]*>/g)[0] || '', 'href')
  if (!canonical || canonical.startsWith(SITE_ORIGIN)) fail(`보호 자산: ${rel} 의 canonical 이 외부 주소가 아닙니다.`)
}
const newsSrc = resolve(root, 'src/data/news.xml')
if (!existsSync(resolve(dist, 'news.xml')) || sha(resolve(dist, 'news.xml')) !== sha(newsSrc)) {
  fail('보호 자산: dist/news.xml 이 src/data/news.xml 과 다릅니다.')
}

// ── 결과 ───────────────────────────────────────────────────────────
if (errors.length) {
  console.error(`check-seo: 실패 ${errors.length}건`)
  for (const e of errors) console.error(`  ✗ ${e}`)
  process.exit(1)
}
console.log(
  `check-seo: 통과 — 페이지 ${PAGES.length}개 + 404, robots.txt, sitemap.xml, 보호 자산 ${protectedCount}개`
)
