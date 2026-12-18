import { createContext, useCallback, useContext, useEffect, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { translations } from './translations.js'
import { basePath, findPage, langOfPath, localePath } from '../seo/site.js'

// 사용자가 마지막으로 고른 언어를 기억하는 키. 화면 언어를 정하지는 않는다(주소가 정한다).
export const LANG_STORAGE_KEY = 'uneed-lang'

const LanguageContext = createContext({
  lang: 'ko',
  setLang: () => {},
  t: (ko) => ko,
  lp: (path) => path,
  switchPath: (lang) => (lang === 'en' ? '/en/' : '/'),
})

// 언어는 주소가 정한다: /en/ 아래는 영어, 나머지는 한국어.
//  - 같은 주소는 누가 열어도 같은 언어로 보인다(검색엔진·AI 크롤러·링크 미리보기 포함).
//    예전처럼 브라우저 언어에 따라 자동으로 바꾸지 않는다.
//  - 미리 만들어 둔 HTML(빌드 때 서버 렌더링)과 브라우저가 그리는 화면이 항상 같다.
// 라우터 안쪽에 두어야 한다(useLocation 사용).
export function LanguageProvider({ children }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const lang = langOfPath(pathname)

  // 지금 페이지의 다른 언어 주소. 예) /about/ ↔ /en/about/
  // 없는 주소(찾을 수 없음 화면)에서는 그 언어의 홈으로 보낸다.
  const switchPath = useCallback(
    (next) => localePath(findPage(pathname) ? basePath(pathname) : '/', next),
    [pathname]
  )

  // 언어 전환 = 같은 페이지의 그 언어 주소로 이동 + 선택 기억
  const setLang = useCallback(
    (next) => {
      try {
        localStorage.setItem(LANG_STORAGE_KEY, next)
      } catch {
        /* ignore */
      }
      if (next !== lang) navigate(switchPath(next))
    },
    [lang, navigate, switchPath]
  )

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  // 번역이 없으면 한글 원문을 그대로 반환(폴백) — 영어 텍스트는 translations.js 에 채워짐
  const t = useCallback(
    (ko) => (lang === 'en' && translations[ko] != null ? translations[ko] : ko),
    [lang]
  )

  // 내부 링크용: 기준 경로('/about/')를 현재 언어의 주소로 바꾼다.
  const lp = useCallback((path) => localePath(path, lang), [lang])

  const value = useMemo(
    () => ({ lang, setLang, t, lp, switchPath }),
    [lang, setLang, t, lp, switchPath]
  )
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

// 링크를 그냥 눌렀을 때만 앱 안에서 이동시키고, 새 탭으로 열려는 클릭
// (Ctrl/Cmd/Shift/Alt + 클릭, 가운데 버튼)은 브라우저 기본 동작에 맡긴다.
export function isPlainClick(e) {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey
}

export function useLang() {
  return useContext(LanguageContext)
}
