import { useEffect } from 'react'
import { BrowserRouter, Navigate, Routes, Route, useLocation } from 'react-router-dom'
import MainPage from './pages/main/MainPage.jsx'
import AboutPage from './pages/about/AboutPage.jsx'
import NewsroomPage from './pages/newsroom/NewsroomPage.jsx'
import NotFoundPage from './pages/notfound/NotFoundPage.jsx'
import { useLang } from './i18n/LanguageContext.jsx'
import { normalizePath } from './seo/site.js'
import { useDocumentHead } from './seo/useDocumentHead.js'

// 다크 테마(검은 배경)는 홈뿐이다. 나머지(회사소개·뉴스룸·없는 주소 화면)는
// 라이트 테마(흰 배경)라 오버스크롤 영역도 흰색이어야 함
const DARK_ROUTES = ['/', '/en/']

// 라우트 이동 시: 해시가 있으면 해당 섹션으로, 없으면 최상단으로
function ScrollManager() {
  const { pathname, hash } = useLocation()
  useDocumentHead()

  // 페이지 배경(고무줄 오버스크롤 시 상단에 노출되는 색)을 라우트에 맞춤
  useEffect(() => {
    document.body.style.background = DARK_ROUTES.includes(normalizePath(pathname))
      ? ''
      : 'var(--color-white)'
    // 메인 라우트 표시 — 고무줄 제거는 CSS에서 '데스크탑(비터치)'에만 적용
    // (터치기기는 당겨서 새로고침을 위해 기본 동작 유지)
    document.documentElement.classList.toggle('main-route', pathname === '/')
  }, [pathname])

  useEffect(() => {
    if (hash) {
      const el = document.querySelector(hash)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' })
        return
      }
    }
    // 라우트 이동은 즉시 상단으로 (CSS scroll-behavior:smooth 무시 — 끌어올리는 효과 제거)
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname, hash])
  return null
}

// 영문 공유 주소(/en/) — 링크 미리보기는 빌드 때 만든 dist/en/index.html 의 영문 메타 태그가
// 담당하고, 사람이 열면 언어를 영어로 맞춘 뒤 홈으로 보낸다.
function EnglishEntry() {
  const { setLang } = useLang()
  useEffect(() => {
    setLang('en')
  }, [setLang])
  return <Navigate to="/" replace />
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <ScrollManager />
      <Routes>
        <Route path="/" element={<MainPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/newsroom" element={<NewsroomPage />} />
        <Route path="/en" element={<EnglishEntry />} />
        {/* 없는 주소 — GitHub Pages 가 404 상태로 404.html 을 내려주면 이 화면이 뜬다 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
