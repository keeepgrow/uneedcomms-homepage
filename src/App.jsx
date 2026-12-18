import { useEffect, useRef } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import MainPage from './pages/main/MainPage.jsx'
import AboutPage from './pages/about/AboutPage.jsx'
import NewsroomPage from './pages/newsroom/NewsroomPage.jsx'
import NotFoundPage from './pages/notfound/NotFoundPage.jsx'
import LangSuggest from './components/layout/LangSuggest/LangSuggest.jsx'
import { LanguageProvider, useLang } from './i18n/LanguageContext.jsx'
import { basePath, findPage } from './seo/site.js'
import { useDocumentHead } from './seo/useDocumentHead.js'

// 라우트 이동 시: 해시가 있으면 해당 섹션으로, 없으면 최상단으로
function ScrollManager() {
  const { pathname, hash } = useLocation()
  const firstRender = useRef(true)
  useDocumentHead()

  // 페이지 배경(고무줄 오버스크롤 시 상단에 노출되는 색)을 라우트에 맞춤
  useEffect(() => {
    // 다크 테마(검은 배경)는 홈(/, /en/)뿐이다. 나머지(회사소개·뉴스룸·없는 주소 화면)는
    // 라이트 테마(흰 배경)라 오버스크롤 영역도 흰색이어야 함
    const isHome = Boolean(findPage(pathname)) && basePath(pathname) === '/'
    document.body.style.background = isHome ? '' : 'var(--color-white)'
    // 메인 라우트 표시 — 고무줄 제거는 CSS에서 '데스크탑(비터치)'에만 적용
    // (터치기기는 당겨서 새로고침을 위해 기본 동작 유지)
    document.documentElement.classList.toggle('main-route', isHome)
  }, [pathname])

  useEffect(() => {
    const isFirst = firstRender.current
    firstRender.current = false
    if (hash) {
      let el = null
      try {
        el = document.querySelector(hash)
      } catch {
        /* 선택자로 쓸 수 없는 해시 */
      }
      if (el) {
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' })
        return
      }
    }
    // 처음 열렸을 때는 스크롤을 건드리지 않는다. 미리 그려진 화면을 읽다가 스크립트가 늦게 붙어도
    // 맨 위로 튀지 않고, 뒤로 가기·새로고침 때 브라우저가 되돌려 준 위치도 그대로 둔다.
    if (isFirst) return
    // 앱 안에서 페이지를 옮기면 즉시 상단으로 (CSS scroll-behavior:smooth 무시 — 끌어올리는 효과 제거)
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname, hash])
  return null
}

// 키보드·스크린리더 사용자가 헤더 메뉴를 건너뛰고 본문(<main id="main">)으로 바로 가는 링크.
// 평소에는 화면 밖에 있다가 Tab 으로 포커스가 오면 왼쪽 위에 나타난다(src/styles/global.css).
function SkipLink() {
  const { lang } = useLang()
  return (
    <a
      className="skip-link"
      href="#main"
      onClick={(e) => {
        const main = document.getElementById('main')
        if (!main) return
        e.preventDefault()
        main.focus({ preventScroll: true })
        main.scrollIntoView({ behavior: 'auto' })
      }}
    >
      {lang === 'en' ? 'Skip to main content' : '본문으로 건너뛰기'}
    </a>
  )
}

// 라우터(브라우저: BrowserRouter, 빌드 때 서버 렌더링: StaticRouter)는 바깥에서 감싼다.
//  - 브라우저 진입: src/main.jsx
//  - 빌드 때 주소별 HTML 생성: src/entry-server.jsx
// 한국어는 루트, 영어는 /en/ 아래에 같은 구조로 둔다(주소 목록은 src/seo/site.js).
export default function App() {
  return (
    <LanguageProvider>
      <SkipLink />
      <ScrollManager />
      <Routes>
        <Route path="/" element={<MainPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/newsroom" element={<NewsroomPage />} />
        <Route path="/en" element={<MainPage />} />
        <Route path="/en/about" element={<AboutPage />} />
        <Route path="/en/newsroom" element={<NewsroomPage />} />
        {/* 없는 주소 — GitHub Pages 가 404 상태로 404.html 을 내려주면 이 화면이 뜬다 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <LangSuggest />
    </LanguageProvider>
  )
}
