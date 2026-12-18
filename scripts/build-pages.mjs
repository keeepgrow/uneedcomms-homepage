// vite build 뒤에 실행한다(npm run build 에 묶여 있음).
// dist/index.html 을 틀로 삼아 주소별 정적 페이지와 sitemap.xml 을 만든다.
//
//   dist/index.html            홈
//   dist/about/index.html      회사소개   ┐ GitHub Pages 가 이 파일들을 200 으로 내려준다.
//   dist/newsroom/index.html   뉴스룸     ┘ (예전에는 파일이 없어 404 상태로 응답했다)
//   dist/en/index.html         영문 링크 미리보기용 진입 페이지
//   dist/404.html              없는 주소용(noindex). 앱이 뜨면 "찾을 수 없음" 화면을 보여 준다.
//   dist/sitemap.xml           색인 대상 주소 목록
//
// 주소·제목·설명은 src/seo/site.js 한 곳에서만 고친다.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { PAGES, NOT_FOUND_PAGE, absoluteUrl, headOf } from '../src/seo/site.js'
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

function pageHtml(page) {
  const head = headOf(page)
  return template
    .replace(/<html lang="ko">/, `<html lang="${head.lang}">`)
    .replace(SEO_BLOCK, () => `<!-- seo:start -->\n    ${renderHead(head)}\n    <!-- seo:end -->`)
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
write('404.html', pageHtml(NOT_FOUND_PAGE))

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
    '  </url>',
  ].join('\n')
})
write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
)
