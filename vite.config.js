import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { copyFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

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

// 주소별 정적 페이지(dist/about/index.html 등)와 404.html, sitemap.xml 은
// vite build 뒤에 scripts/build-pages.mjs 가 만든다(package.json 의 build 스크립트).
// 로컬·배포 모두 루트('/')로 서빙. 라우팅·애셋 경로는 이 base를 따르므로
// 서브경로 배포가 필요하면 이 값만 바꾸면 된다(소스에 경로 하드코딩 없음).
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), newsXmlDownload()],
  base: '/',
  // 본문 렌더링용 번들(dist-ssr)에는 public/ 파일을 복사하지 않는다(배포물은 dist 하나).
  build: { copyPublicDir: !isSsrBuild },
}))