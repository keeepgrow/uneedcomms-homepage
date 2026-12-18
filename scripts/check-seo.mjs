// 빌드 결과(dist)가 검색엔진·AI 크롤러 정책을 지키는지 검사한다.  npm run check:seo
// 하나라도 어긋나면 종료 코드 1 → PR 검사와 배포가 멈춘다.
//
// 검사 항목
//   1. 주소별 페이지: 파일 존재, title·description·robots·canonical 이 정확히 하나씩,
//      canonical·og:url 이 정본 주소와 일치, 페이지끼리 title·description 이 겹치지 않음
//      hreflang 이 언어별 페이지끼리 서로를 가리킴, JSON-LD 가 올바른 JSON 이고 회사 정보가 일관됨,
//      본문이 HTML 에 미리 들어 있고(자바스크립트 없이 읽힘) 언어가 주소와 맞음
//   2. 소유권 확인 메타 2종이 모든 페이지에 원래 값 그대로 있음
//   3. 색인·인용을 막는 신호(noindex, nosnippet, noarchive, data-nosnippet 등)가 섞여 들지 않음
//   4. 404.html 은 noindex
//   5. robots.txt: 그룹 하나(User-agent: *), 전체 허용, Sitemap 선언
//   6. sitemap.xml: 색인 대상 주소와 정확히 일치하고 모두 실제 파일이 있음
//   7. 보호 자산(/go/*, /feed/*, /news.xml)이 빌드 과정에서 바뀌지 않음
//   8. 부가 파일: llms.txt, rss.xml, site.webmanifest·아이콘(favicon.ico 포함), IndexNow 키 파일
//   9. 리뷰 반영 사항: 제품 대표 주소가 로그인 화면이 아님, 제품 설명이 접근성 트리에서 숨지 않음,
//      본문이 자바스크립트 없이도 보임, 건너뛰기 링크, 뉴스 목록의 언론사·날짜 표기
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { PAGES, ROBOTS_INDEX, SITE_ORIGIN, absoluteUrl, alternatesOf } from '../src/seo/site.js'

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

// ── 1-2. hreflang · JSON-LD · 본문 ────────────────────────────────
const ORG_ID = `${SITE_ORIGIN}/#organization`
const orgSeen = new Map() // lang → Organization JSON 문자열(같은 언어 페이지끼리 같아야 함)
const stripTags = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()

for (const page of PAGES.filter((p) => p.indexable)) {
  const rel = `${page.path.slice(1)}index.html`
  const where = `${page.path} (${rel})`
  if (!existsSync(resolve(dist, rel))) continue
  const html = read(rel)

  // hreflang: site.js 의 대응 주소와 같아야 하고, 상대 페이지도 이 페이지를 가리켜야 한다.
  // hreflang 이 붙은 alternate 링크는 언어별 대응 주소뿐이어야 한다(RSS 링크 등에 붙이면 안 된다).
  const found = tags(html, /<link\b[^>]*rel="alternate"[^>]*hreflang="[^"]*"[^>]*>/g).map((t) => ({
    hreflang: attr(t, 'hreflang'),
    href: attr(t, 'href'),
  }))
  const expected = alternatesOf(page)
  const key = (list) => list.map((a) => `${a.hreflang}=${a.href}`).sort().join(' ')
  if (key(found) !== key(expected)) fail(`${where}: hreflang 이 site.js 와 다릅니다(${key(found) || '없음'}).`)
  if (expected.length && !expected.some((a) => a.hreflang === page.lang && a.href === absoluteUrl(page.path))) {
    fail(`${where}: hreflang 에 자기 자신이 없습니다.`)
  }
  for (const alt of expected.filter((a) => a.hreflang !== 'x-default' && a.hreflang !== page.lang)) {
    const otherRel = `${alt.href.slice(SITE_ORIGIN.length + 1)}index.html`
    const other = existsSync(resolve(dist, otherRel)) ? read(otherRel) : ''
    if (!other.includes(`hreflang="${page.lang}" href="${absoluteUrl(page.path)}"`)) {
      fail(`${where}: ${alt.href} 가 이 페이지를 hreflang 으로 되가리키지 않습니다.`)
    }
  }

  // JSON-LD
  const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
  if (blocks.length !== 1) {
    fail(`${where}: JSON-LD 블록이 ${blocks.length}개입니다(1개여야 함).`)
  } else {
    try {
      const data = JSON.parse(blocks[0][1])
      const graph = data['@graph'] || []
      const org = graph.find((n) => n['@id'] === ORG_ID)
      const web = graph.find((n) => n['@id'] === `${absoluteUrl(page.path)}#webpage`)
      if (data['@context'] !== 'https://schema.org') fail(`${where}: JSON-LD @context 가 schema.org 가 아닙니다.`)
      if (!org || org['@type'] !== 'Organization' || !org.name || !org.url) fail(`${where}: JSON-LD 에 Organization 이 없습니다.`)
      if (!graph.some((n) => n['@type'] === 'WebSite')) fail(`${where}: JSON-LD 에 WebSite 가 없습니다.`)
      if (!web || web.url !== absoluteUrl(page.path) || web.inLanguage !== page.lang) {
        fail(`${where}: JSON-LD 의 페이지 정보(url·inLanguage)가 주소와 다릅니다.`)
      }
      if (org) {
        const text = JSON.stringify(org)
        if (orgSeen.has(page.lang) && orgSeen.get(page.lang) !== text) {
          fail(`${where}: Organization 정보가 같은 언어의 다른 페이지와 다릅니다.`)
        }
        orgSeen.set(page.lang, text)
      }
      // 화면에 없는 평점·리뷰·가격, 남의 기사를 내 기사로 표시하는 타입은 쓰지 않는다.
      const flat = JSON.stringify(data)
      for (const banned of ['aggregateRating', '"review"', '"offers"', 'NewsArticle', 'FAQPage', 'SoftwareApplication']) {
        if (flat.includes(banned)) fail(`${where}: JSON-LD 에 ${banned} 가 있습니다(화면에 없는 정보).`)
      }
      if (/"(logo|image|url)":"data:/.test(flat)) fail(`${where}: JSON-LD 에 data: 주소가 있습니다.`)

      // 제품(Brand·Service)의 대표 주소는 로그인 없이 볼 수 있는 곳이어야 한다.
      const brands = org?.brand || []
      const services = graph.filter((n) => n['@type'] === 'Service')
      if (brands.length < 1) fail(`${where}: Organization 에 brand 가 없습니다.`)
      for (const node of [...brands, ...services]) {
        if (!node['@id'] || !node.name) fail(`${where}: ${node['@type']} 에 @id 또는 name 이 없습니다.`)
        if (node.url && /(\/auth\/|\/login|\/signin|\/sign-in|^https?:\/\/app\.)/i.test(node.url)) {
          fail(`${where}: ${node.name} 의 url(${node.url})이 로그인·앱 화면입니다. 공개 소개 주소를 쓰거나 빼세요.`)
        }
      }
      const brandNames = brands.map((b) => b.name)
      if (new Set(brandNames).size !== brandNames.length) fail(`${where}: 같은 이름의 Brand 가 둘 이상입니다.`)
      if (page.id === 'home' && services.length !== brands.length) {
        fail(`${where}: 홈의 Service 수(${services.length})가 Brand 수(${brands.length})와 다릅니다.`)
      }
      for (const svc of services) {
        if (svc.provider?.['@id'] !== ORG_ID) fail(`${where}: Service ${svc.name} 의 provider 가 회사가 아닙니다.`)
      }
      if ('sameAs' in (org || {}) && !Array.isArray(org.sameAs)) fail(`${where}: sameAs 는 배열이어야 합니다.`)

      // 뉴스 목록: 다른 언론사의 기사이므로 항목마다 언론사와 날짜가 있어야 한다.
      const list = graph.find((n) => n['@type'] === 'ItemList')
      if (page.id === 'newsroom') {
        if (!list) fail(`${where}: 뉴스 목록(ItemList)이 없습니다.`)
        else {
          if (list.numberOfItems !== list.itemListElement.length) fail(`${where}: ItemList 의 numberOfItems 가 실제 항목 수와 다릅니다.`)
          if (!list.description) fail(`${where}: ItemList 에 설명(전체 중 몇 건인지, 제3자 기사임)이 없습니다.`)
          for (const li of list.itemListElement) {
            const it = li.item || {}
            if (!it.url || !it.name || !it.publisher?.name || !/^\d{4}-\d{2}-\d{2}$/.test(it.datePublished || '')) {
              fail(`${where}: 뉴스 항목 ${li.position} 에 주소·제목·언론사·날짜 중 빠진 것이 있습니다.`)
            }
            if (/유니드컴즈|UneedComms/i.test(it.publisher?.name || '')) fail(`${where}: 뉴스 항목 ${li.position} 의 발행자가 유니드컴즈로 돼 있습니다.`)
          }
        }
      }
    } catch (e) {
      fail(`${where}: JSON-LD 가 올바른 JSON 이 아닙니다(${e.message}).`)
    }
  }

  // 본문: 자바스크립트 없이도 읽혀야 한다.
  const rootStart = html.indexOf('<div id="root">')
  const body = rootStart === -1 ? '' : html.slice(rootStart, html.lastIndexOf('</body>'))
  const text = stripTags(body)
  const h1 = body.match(/<h1\b/g) || []
  if (text.length < 300) fail(`${where}: 본문이 HTML 에 없습니다(글자 수 ${text.length}).`)
  // h1 은 <main> 안에 있어야 하고, 본문으로 건너뛰는 링크와 그 대상이 있어야 한다.
  const mainStart = body.search(/<main\b/)
  if (mainStart === -1 || body.indexOf('<h1') < mainStart) fail(`${where}: <h1> 이 <main> 밖에 있습니다.`)
  if (!/<a\b[^>]*class="skip-link"[^>]*href="#main"/.test(body)) fail(`${where}: 본문으로 건너뛰기 링크가 없습니다.`)
  if (!/<main\b[^>]*id="main"/.test(body)) fail(`${where}: <main id="main"> 이 없습니다.`)
  // 같은 id 가 두 번 나오면 안 된다(로고 clipPath 등).
  const ids = [...body.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i)
  if (dup.length) fail(`${where}: 중복된 id 가 있습니다(${[...new Set(dup)].join(', ')}).`)
  // 홈: 제품 설명 패널을 aria-hidden 으로 숨기면 안 된다(스크린리더·AI 가 설명을 못 읽는다).
  if (page.id === 'home') {
    const panels = body.match(/<div\b[^>]*id="product-panel-[^"]*"[^>]*>/g) || []
    if (panels.length < 1) fail(`${where}: 제품 패널을 찾지 못했습니다.`)
    for (const tag of panels) {
      if (/aria-hidden="true"/.test(tag)) fail(`${where}: 제품 패널이 aria-hidden 으로 숨어 있습니다.`)
    }
    if (/<a\b[^>]*tabindex="-1"[^>]*target="_blank"/.test(body)) fail(`${where}: 제품 링크에 tabindex="-1" 이 있습니다.`)
    if (!/<h3\b[^>]*><button\b/.test(body)) fail(`${where}: 제품명이 제목(h3)으로 돼 있지 않습니다.`)
    // 히어로 정지 이미지(약 670KB)를 preload 하면 작은 레이어 이미지들이 밀려 첫 화면이 오히려 늦어진다(실측).
    if (/<link rel="preload" as="image"/.test(html)) fail(`${where}: 이미지 preload 가 있습니다(히어로 레이어 로딩을 늦춘다).`)
    if (/<video\b[^>]*\ssrc=/.test(body)) fail(`${where}: 히어로 영상에 src 가 미리 들어 있습니다(바로 내려받게 됨).`)
  }
  // 영문 페이지의 RSS 링크는 한국어 피드임을 밝혀야 한다.
  if (page.lang === 'en' && !/<link rel="alternate" type="application\/rss\+xml"[^>]*title="[^"]*Korean[^"]*"/.test(html)) {
    fail(`${where}: 영문 페이지의 RSS 링크 제목에 한국어 피드라는 표기가 없습니다.`)
  }
  if (h1.length !== 1) fail(`${where}: <h1> 이 ${h1.length}개입니다(1개여야 함).`)
  if (!/<main\b/.test(body)) fail(`${where}: <main> 이 없습니다.`)
  const hangul = (text.match(/[가-힣]/g) || []).length
  if (page.lang === 'en' && hangul / text.length > 0.02) {
    fail(`${where}: 영문 페이지인데 한글이 ${hangul}자 섞여 있습니다(번역 누락 의심).`)
  }
  if (page.lang === 'ko' && hangul / text.length < 0.2) fail(`${where}: 한국어 페이지인데 한글이 거의 없습니다.`)
  // 내부 링크는 끝 슬래시가 붙은 정본 주소여야 하고 실제 파일이 있어야 한다.
  for (const m of body.matchAll(/<a\b[^>]*href="(\/[^"#]*)(#[^"]*)?"/g)) {
    const href = m[1]
    if (!href.endsWith('/')) fail(`${where}: 내부 링크 ${href} 에 끝 슬래시가 없습니다.`)
    else if (!existsSync(resolve(dist, `${href.slice(1)}index.html`))) fail(`${where}: 내부 링크 ${href} 의 페이지가 없습니다.`)
  }
  for (const m of body.matchAll(/<img\b[^>]*>/g)) {
    if (!/\balt=/.test(m[0])) fail(`${where}: alt 가 없는 이미지가 있습니다.`)
  }
}

// ── 4. 404.html ────────────────────────────────────────────────────
if (!existsSync(resolve(dist, '404.html'))) {
  fail('404.html: 파일이 없습니다.')
} else {
  const html = read('404.html')
  const head = checkHead(html, '404.html')
  checkVerification(html, '404.html')
  if (!/\bnoindex\b/.test(head.robots)) fail('404.html: noindex 가 없습니다.')
  if (!/Page not found/.test(head.title) || !/찾을 수 없습니다/.test(head.title)) fail('404.html: 제목이 한·영 병기가 아닙니다.')
  if (!/<div id="root" data-fallback="404">[\s\S]*lang="ko"[\s\S]*lang="en"/.test(html)) fail('404.html: 한·영 병기 안내문이 없습니다.')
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

// ── 8. 부가 파일 ───────────────────────────────────────────────────
if (!existsSync(resolve(dist, 'llms.txt'))) {
  fail('llms.txt: 파일이 없습니다.')
} else {
  const txt = read('llms.txt')
  if (!txt.startsWith('# ')) fail('llms.txt: 첫 줄이 "# 제목" 이 아닙니다.')
  for (const page of PAGES.filter((p) => p.indexable)) {
    if (!txt.includes(absoluteUrl(page.path))) fail(`llms.txt: ${absoluteUrl(page.path)} 링크가 없습니다.`)
  }
  for (const m of txt.matchAll(/\]\((https:\/\/www\.uneedcomms\.com\/[^)]*)\)/g)) {
    const rel = m[1].slice(SITE_ORIGIN.length + 1)
    const file = rel === '' || rel.endsWith('/') ? `${rel}index.html` : rel
    if (!existsSync(resolve(dist, file))) fail(`llms.txt: ${m[1]} 에 해당하는 파일이 없습니다.`)
  }
}

if (!existsSync(resolve(dist, 'rss.xml'))) {
  fail('rss.xml: 파일이 없습니다.')
} else {
  const rss = read('rss.xml')
  const items = rss.match(/<item>/g) || []
  if (!rss.startsWith('<?xml') || !/<rss version="2\.0"/.test(rss)) fail('rss.xml: RSS 2.0 형식이 아닙니다.')
  if (items.length === 0) fail('rss.xml: 기사가 없습니다.')
  if ((rss.match(/<\/item>/g) || []).length !== items.length) fail('rss.xml: item 태그 짝이 맞지 않습니다.')
  if (/&(?!amp;|lt;|gt;|quot;|apos;|#)/.test(rss)) fail('rss.xml: 이스케이프되지 않은 & 가 있습니다.')
  // 다른 언론사의 기사이므로 유니드컴즈를 글쓴이로 표시하지 않는다.
  if (/<(author|dc:creator)>[^<]*(유니드컴즈|UneedComms)[^<]*</i.test(rss)) fail('rss.xml: 글쓴이가 유니드컴즈로 표시된 기사가 있습니다.')
  for (const page of PAGES) {
    const rel = `${page.path.slice(1)}index.html`
    if (existsSync(resolve(dist, rel)) && !/<link rel="alternate" type="application\/rss\+xml"[^>]*href="\/rss\.xml"/.test(read(rel))) {
      fail(`${page.path}: RSS 링크(<link rel="alternate" type="application/rss+xml">)가 없습니다.`)
    }
  }
}

if (!existsSync(resolve(dist, 'site.webmanifest'))) {
  fail('site.webmanifest: 파일이 없습니다.')
} else {
  try {
    const manifest = JSON.parse(read('site.webmanifest'))
    if (!manifest.name || !Array.isArray(manifest.icons) || !manifest.icons.length) fail('site.webmanifest: name 또는 icons 가 없습니다.')
    for (const icon of manifest.icons || []) {
      if (!existsSync(resolve(dist, icon.src.slice(1)))) fail(`site.webmanifest: 아이콘 ${icon.src} 파일이 없습니다.`)
    }
  } catch (e) {
    fail(`site.webmanifest: 올바른 JSON 이 아닙니다(${e.message}).`)
  }
}
for (const file of ['apple-touch-icon.png', 'favicon.svg', 'favicon.ico']) {
  if (!existsSync(resolve(dist, file))) fail(`${file}: 파일이 없습니다.`)
}

// llms.txt 의 제품 링크도 로그인 화면이면 안 된다.
if (existsSync(resolve(dist, 'llms.txt'))) {
  const products = read('llms.txt').split('## Products')[1]?.split('\n## ')[0] || ''
  for (const m of products.matchAll(/\]\((https?:\/\/[^)]+)\)/g)) {
    if (/(\/auth\/|\/login|^https?:\/\/app\.)/i.test(m[1])) fail(`llms.txt: 제품 링크 ${m[1]} 가 로그인·앱 화면입니다.`)
  }
}

// CSS: 스크롤 등장 효과(.reveal)의 기본 상태가 투명이면 자바스크립트가 실패할 때 본문이 안 보인다.
const cssDir = resolve(dist, 'assets')
for (const name of existsSync(cssDir) ? readdirSync(cssDir).filter((n) => n.endsWith('.css')) : []) {
  const css = readFileSync(resolve(cssDir, name), 'utf8')
  const m = css.match(/\._reveal_[\w-]+\{([^}]*)\}/)
  if (!m) fail(`assets/${name}: .reveal 규칙을 찾지 못했습니다.`)
  else if (/opacity:0(?![.\d])/.test(m[1])) fail(`assets/${name}: .reveal 의 기본 상태가 투명(opacity:0)입니다.`)
}

// IndexNow 키 파일: 이름과 내용이 같은 32자리 16진수 키가 정확히 하나 있어야 한다.
const keyFiles = readdirSync(dist).filter((n) => /^[0-9a-f]{32}\.txt$/.test(n))
if (keyFiles.length !== 1) fail(`IndexNow: 키 파일이 ${keyFiles.length}개입니다(1개여야 함).`)
else if (read(keyFiles[0]).trim() !== keyFiles[0].replace('.txt', '')) fail('IndexNow: 키 파일의 내용이 파일 이름과 다릅니다.')

// ── 결과 ───────────────────────────────────────────────────────────
if (errors.length) {
  console.error(`check-seo: 실패 ${errors.length}건`)
  for (const e of errors) console.error(`  ✗ ${e}`)
  process.exit(1)
}
console.log(
  `check-seo: 통과 — 페이지 ${PAGES.length}개 + 404, robots.txt, sitemap.xml, llms.txt, rss.xml, 매니페스트, 보호 자산 ${protectedCount}개`
)
