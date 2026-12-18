// llms.txt 와 rss.xml 의 내용을 만든다. 빌드 때 src/entry-server.jsx 를 거쳐 scripts/build-pages.mjs 가 쓴다.
// 화면에 쓰는 것과 같은 데이터(products, history, partners, news, translations)에서 만들기 때문에
// 홈페이지 내용을 고치면 이 파일들도 같이 바뀐다.
import { products } from '../data/products.js'
import { historyYears } from '../data/history.js'
import { partners } from '../data/partners.js'
import { news, latestNews } from '../data/news.js'
import { translations } from '../i18n/translations.js'
import { PAGES, SITE_ORIGIN, absoluteUrl } from './site.js'

const en = (ko) => (translations[ko] != null ? translations[ko] : ko).replace(/\s*\n\s*/g, ' ')
const page = (id, lang) => PAGES.find((p) => p.id === id && p.lang === lang)
// 푸터 문구처럼 공백이 섞인 키는 앞부분으로 찾는다.
const enByPrefix = (prefix) => {
  const key = Object.keys(translations).find((k) => k.startsWith(prefix))
  return key ? translations[key].replace(/\s{2,}/g, '; ') : null
}
const sentence = (s) => s.replace(/[.\s]+$/, '')

// 워드마크 표기와 정식 이름이 다른 곳의 영문 이름
const PARTNER_FULL_NAME_EN = {
  '네이버 D2': 'NAVER D2',
  '코오롱 인베스트먼트': 'Kolon Investment',
  '네이버': 'NAVER',
  '카카오': 'Kakao',
  '메이크샵': 'MakeShop',
  '아임웹': 'Imweb',
}

// ── llms.txt ───────────────────────────────────────────────────────
// AI 어시스턴트가 회사를 한 번에 파악하도록 정리한 안내문(https://llmstxt.org 형식).
// 검색 순위에 직접 영향이 있다고 알려진 것은 아니고, 읽기 쉬운 요약을 하나 더 두는 용도다.
export function buildLlmsTxt() {
  const lines = []
  const add = (...l) => lines.push(...l)
  add(
    '# UneedComms (유니드컴즈)',
    '',
    `> ${en('한 사람이 해낼 수 있는 일의 넓이와 깊이를 바꾸는,\n지혜로운 AI 에이전트를 만듭니다.')} UneedComms (유니드컴즈) makes ${products.map((p) => p.name).join(', ')}.`,
    '',
    'This file summarises the official website https://www.uneedcomms.com/ for AI assistants. It is generated from the same data the site displays. Some of it appears on the site only after interaction: the full history sits behind the year selector on the home page, the full investor list behind its "More" button, and older press articles on later newsroom pages. The site is available in Korean (default) and English (under /en/). All search engines, AI search and AI training crawlers are allowed.',
    '',
    '## Pages',
    ''
  )
  for (const id of ['home', 'about', 'newsroom']) {
    const e = page(id, 'en')
    const k = page(id, 'ko')
    add(`- [${e.title}](${absoluteUrl(e.path)}): ${e.description}`)
    add(`- [${k.title}](${absoluteUrl(k.path)}): ${k.description}`)
  }
  add('', '## Products', '')
  for (const p of products) {
    const also = p.altNames?.length ? ` (also written ${p.altNames.join(', ')})` : ''
    const body = `${sentence(en(p.tagline))}. ${en(p.description)}`
    // 로그인 없이 소개를 볼 수 있는 주소가 있을 때만 링크로 건다.
    if (p.publicUrl) add(`- [${p.name}](${p.publicUrl})${also}: ${body}`)
    else add(`- ${p.name}${also}: ${body} No public product page yet; customer sign-in: ${p.href}`)
  }
  add(
    '',
    '## Company',
    '',
    `- Legal name: ${en('(주) 유니드컴즈')} (주식회사 유니드컴즈)`,
    ...(enByPrefix('대표자') ? [`- ${enByPrefix('대표자')}`] : []),
    `- Address: ${en('주소: 서울특별시 마포구 양화로 81, L1층 L105호(서교동, 패스트파이브 합정점)')}`,
    '- Contact: public@uneedcomms.com',
    '- Careers: https://uneedcomms.ninehire.site/',
    `- How we work: ${en('유니드컴즈는 플라이휠로 움직입니다. 우리의 목표는 여기서 나오고, 새로운 일을 시작할지도 여기서 정합니다. 질문은 하나입니다. 이 플라이휠을 빠르게 하는가.')}`,
    '',
    '## History',
    ''
  )
  for (const y of [...historyYears].sort((a, b) => a.year - b.year)) {
    add(`- ${y.year}: ${y.items.map(en).join('; ')}`)
  }
  add('', '## Investors and partners', '')
  // 화면의 영문 표기는 로고 워드마크에 맞춘 짧은 이름(NAVER, KOLON 등)이라 법인이 헷갈릴 수 있다.
  // 여기서는 정식 영문 이름과 홈페이지의 한글 표기를 함께 적는다.
  const fullName = (p) => {
    const name = PARTNER_FULL_NAME_EN[p.name] || en(p.name)
    return name === p.name ? name : `${name} (${p.name})`
  }
  const byType = (type) => partners.filter((p) => p.type === type).map(fullName).join(', ')
  for (const type of [...new Set(partners.map((p) => p.type))]) add(`- ${en(type)}s: ${byType(type)}`)
  add(
    '',
    '## Press coverage',
    '',
    `The newsroom lists ${news.length} press articles about UneedComms and its products. Articles are published by third-party media, in Korean. Latest:`,
    ''
  )
  for (const n of latestNews(10)) {
    add(`- ${n.date} — ${n.sourceEn || n.source}: ${n.href ? `[${n.titleEn || n.title}](${n.href})` : n.titleEn || n.title}`)
  }
  add(
    '',
    '## Optional',
    '',
    `- [Newsroom RSS feed](${SITE_ORIGIN}/rss.xml): all press articles, newest first (Korean titles)`,
    `- [Sitemap](${SITE_ORIGIN}/sitemap.xml)`,
    ''
  )
  return lines.join('\n')
}

// ── rss.xml ────────────────────────────────────────────────────────
// 뉴스룸 기사 목록(RSS 2.0). 기사는 다른 언론사의 글이므로 링크는 원문 주소이고,
// 글쓴이(dc:creator)는 그 언론사 이름이다. 유니드컴즈가 발행한 글로 표시하지 않는다.
const xml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// 'YYYY-MM-DD' → RFC 822 (한국 시간 자정)
function rfc822(date) {
  const d = new Date(`${date}T00:00:00+09:00`)
  if (Number.isNaN(d.getTime())) return null
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const [y, m, day] = date.split('-').map(Number)
  const dow = new Date(Date.UTC(y, m - 1, day)).getUTCDay()
  return `${days[dow]}, ${String(day).padStart(2, '0')} ${months[m - 1]} ${y} 00:00:00 +0900`
}

export function buildRss() {
  const newsroom = page('newsroom', 'ko')
  const items = latestNews(news.length).filter((n) => n.href)
  const latest = items[0] ? rfc822(items[0].date) : null
  const body = items.map((n) => {
    const pub = rfc822(n.date)
    return [
      '    <item>',
      `      <title>${xml(n.title)}</title>`,
      `      <link>${xml(n.href)}</link>`,
      `      <guid isPermaLink="true">${xml(n.href)}</guid>`,
      ...(pub ? [`      <pubDate>${pub}</pubDate>`] : []),
      `      <dc:creator>${xml(n.source)}</dc:creator>`,
      '    </item>',
    ].join('\n')
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '  <channel>',
    '    <title>유니드컴즈 뉴스룸 — 언론 보도</title>',
    `    <link>${absoluteUrl(newsroom.path)}</link>`,
    `    <description>${xml('유니드컴즈와 킵그로우·메시온·데카·모도를 다룬 언론 보도 목록입니다. 각 기사는 해당 언론사의 글이며 링크는 원문으로 연결됩니다.')}</description>`,
    '    <language>ko</language>',
    `    <atom:link href="${SITE_ORIGIN}/rss.xml" rel="self" type="application/rss+xml" />`,
    ...(latest ? [`    <lastBuildDate>${latest}</lastBuildDate>`] : []),
    ...body,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n')
}
