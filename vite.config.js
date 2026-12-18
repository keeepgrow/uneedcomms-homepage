import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

// GitHub Pages는 SPA 라우트(/about, /newsroom)를 서버에서 알지 못해
// 새로고침·딥링크 시 404를 반환한다. index.html을 404.html로 복사해
// 404 응답 시에도 index.html이 로드되어 클라이언트 라우팅이 동작하게 한다.
function spaFallback() {
  return {
    name: 'spa-404-fallback',
    apply: 'build',
    closeBundle() {
      const dir = resolve(process.cwd(), 'dist')
      copyFileSync(resolve(dir, 'index.html'), resolve(dir, '404.html'))
    },
  }
}

// news.xml 을 정적 파일로 노출 → URL 로 직접 열기/다운로드 가능.
// (원본은 src/data/news.xml 하나 — 앱은 ?raw 로 번들에 포함해 사용,
//  이 플러그인은 dev 서버 서빙 + 빌드 시 dist/news.xml 복사만 담당)
function newsXmlDownload() {
  const srcPath = () => resolve(process.cwd(), 'src/data/news.xml')
  return {
    name: 'news-xml-download',
    configureServer(server) {
      server.middlewares.use('/news.xml', (_req, res) => {
        res.setHeader('Content-Type', 'application/xml; charset=utf-8')
        res.setHeader('Content-Disposition', 'attachment; filename="news.xml"')
        res.end(readFileSync(srcPath()))
      })
    },
    closeBundle() {
      copyFileSync(srcPath(), resolve(process.cwd(), 'dist/news.xml'))
    },
  }
}

// 영문 링크 미리보기용 정적 진입 페이지(dist/en/index.html)를 만든다.
// 언어 전환이 클라이언트 방식이라 크롤러(슬랙·카카오톡·페이스북 등)는 자바스크립트를
// 실행하지 않고 index.html 의 한글 메타 태그만 읽는다. GitHub Pages 는 정적 호스팅이라
// 요청 언어에 따라 응답을 바꿀 수도 없으므로, 영문 메타 태그를 담은 별도 주소(/en/)를 둔다.
// 사람이 /en/ 을 열면 앱이 언어를 영어로 맞춘 뒤 홈('/')으로 보낸다(src/App.jsx 의 EnglishEntry).
const EN_META = {
  title: 'UneedComms',
  description:
    'We build wise AI agents that expand the breadth and depth of what one person can accomplish.',
  url: 'https://www.uneedcomms.com/en/',
  image: 'https://www.uneedcomms.com/og-image-en.png',
}
function englishOgPage() {
  return {
    name: 'english-og-page',
    apply: 'build',
    closeBundle() {
      const dir = resolve(process.cwd(), 'dist')
      let html = readFileSync(resolve(dir, 'index.html'), 'utf8')
      // 치환 대상이 index.html 에서 사라지면 조용히 한글 태그가 남지 않도록 빌드를 실패시킨다.
      const swap = (pattern, replacement) => {
        if (!pattern.test(html)) throw new Error(`english-og-page: 치환 대상 없음 ${pattern}`)
        html = html.replace(pattern, replacement)
      }
      const content = (attr, key, value) =>
        swap(
          new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(")`),
          (_m, head, tail) => head + value + tail
        )
      swap(/<html lang="ko">/, '<html lang="en">')
      swap(/<title>[^<]*<\/title>/, `<title>${EN_META.title}</title>`)
      content('name', 'description', EN_META.description)
      content('property', 'og:site_name', EN_META.title)
      content('property', 'og:url', EN_META.url)
      content('property', 'og:title', EN_META.title)
      content('property', 'og:description', EN_META.description)
      content('property', 'og:image', EN_META.image)
      content('property', 'og:image:alt', EN_META.description)
      content('property', 'og:locale', 'en_US')
      content('property', 'og:locale:alternate', 'ko_KR')
      content('name', 'twitter:title', EN_META.title)
      content('name', 'twitter:description', EN_META.description)
      content('name', 'twitter:image', EN_META.image)
      mkdirSync(resolve(dir, 'en'), { recursive: true })
      writeFileSync(resolve(dir, 'en/index.html'), html)
    },
  }
}

// 로컬·배포 모두 루트('/')로 서빙. 라우팅·애셋 경로는 이 base를 따르므로
// 서브경로 배포가 필요하면 이 값만 바꾸면 된다(소스에 경로 하드코딩 없음).
export default defineConfig({
  plugins: [react(), spaFallback(), newsXmlDownload(), englishOgPage()],
  base: '/',
})