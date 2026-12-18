// 빌드 마지막 단계(npm run build 에 묶여 있음):
//   1) vite build                         → dist/ (브라우저용 번들과 틀이 되는 index.html)
//   2) vite build --ssr src/entry-server  → dist-ssr/ (본문을 문자열로 그리는 번들)
//   3) 이 스크립트                         → 주소별 정적 페이지와 sitemap.xml
//
//   dist/index.html, about/, newsroom/          한국어 3개 주소
//   dist/en/index.html, en/about/, en/newsroom/ 영어 3개 주소
//   dist/404.html                               없는 주소용(noindex, 본문은 브라우저에서 그림)
//   dist/sitemap.xml                            색인 대상 주소 목록(+언어별 대응 주소)
//   dist/llms.txt                               AI 어시스턴트용 회사 요약
//   dist/rss.xml                                뉴스룸 기사 목록(RSS)
//
// 각 페이지에는 head(제목·설명·canonical·hreflang·JSON-LD)와 함께 본문 HTML 이 미리 들어간다.
// 자바스크립트를 실행하지 않는 검색엔진·AI 크롤러도 내용을 읽을 수 있고,
// 브라우저에서는 React 가 그 HTML 위에 이벤트만 연결한다(hydrate, src/main.jsx).
// 주소·제목·설명은 src/seo/site.js 한 곳에서만 고친다.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { PAGES, NOT_FOUND_PAGE, absoluteUrl, alternatesOf, headOf } from '../src/seo/site.js'
import { renderHead } from '../src/seo/render-head.js'
import { parseNews } from '../src/data/parse-news.js'

const root = process.cwd()
const dist = resolve(root, 'dist')
const template = readFileSync(resolve(dist, 'index.html'), 'utf8')

const SEO_BLOCK = /<!-- seo:start[\s\S]*?<!-- seo:end -->/
if (!SEO_BLOCK.test(template)) {
  throw new Error('build-pages: index.html 에 seo:start ~ seo:end 블록이 없습니다.')
}
if (!/<html lang="ko">/.test(template)) {
  throw new Error('build-pages: index.html 의 <html lang="ko"> 를 찾지 못했습니다.')
}

const ROOT_EMPTY = '<div id="root"></div>'
if (!template.includes(ROOT_EMPTY)) {
  throw new Error('build-pages: index.html 에 빈 <div id="root"></div> 가 없습니다.')
}

// 본문을 그리는 번들(2단계 산출물). 제품·뉴스 데이터와 번역이 이 안에 들어 있다.
const ssrEntry = resolve(root, 'dist-ssr/entry-server.js')
const { render, buildJsonLd, buildLlmsTxt, buildRss } = await import(pathToFileURL(ssrEntry).href)

function pageHtml(page, { body = true } = {}) {
  const head = headOf(page)
  let html = template
    .replace(/<html lang="ko">/, `<html lang="${head.lang}">`)
    .replace(
      SEO_BLOCK,
      () => `<!-- seo:start -->\n    ${renderHead(head, buildJsonLd(page))}\n    <!-- seo:end -->`
    )
  if (body) {
    const markup = render(page.path)
    if (!markup || markup.length < 500) {
      throw new Error(`build-pages: ${page.path} 본문 렌더링 결과가 비어 있습니다.`)
    }
    html = html.replace(ROOT_EMPTY, () => `<div id="root">${markup}</div>`)
  }
  return html
}

function write(relPath, content) {
  const file = resolve(dist, relPath)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content)
  console.log(`build-pages: ${relPath}`)
}

for (const page of PAGES) {
  write(`${page.path.slice(1)}index.html`, pageHtml(page))
}
// 404.html 은 어떤 주소(/en/... 포함)에서 뜰지 알 수 없으므로 본문을 미리 그리지 않는다.
write('404.html', pageHtml(NOT_FOUND_PAGE, { body: false }))

// sitemap.xml — lastmod 는 정확히 아는 경우(뉴스룸 = 가장 최근 기사 날짜)에만 넣는다.
const news = parseNews(readFileSync(resolve(root, 'src/data/news.xml'), 'utf8'))
const latestNewsDate = news.map((n) => n.date).sort().at(-1)
const lastmodOf = (page) =>
  page.id === 'newsroom' && /^\d{4}-\d{2}-\d{2}$/.test(latestNewsDate || '') ? latestNewsDate : null

const urls = PAGES.filter((p) => p.indexable).map((page) => {
  const lastmod = lastmodOf(page)
  return [
    '  <url>',
    `    <loc>${absoluteUrl(page.path)}</loc>`,
    ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
    ...alternatesOf(page).map(
      (alt) => `    <xhtml:link rel="alternate" hreflang="${alt.hreflang}" href="${alt.href}" />`
    ),
    '  </url>',
  ].join('\n')
})
write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`
)

// AI 어시스턴트용 요약과 뉴스룸 RSS — 화면과 같은 데이터에서 만든다(src/seo/feeds.js).
write('llms.txt', buildLlmsTxt())
write('rss.xml', buildRss())
