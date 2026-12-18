import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LANG_STORAGE_KEY, isPlainClick, useLang } from '../../../i18n/LanguageContext.jsx'
import styles from './LangSuggest.module.css'

// 영어를 쓰는 방문자가 한국어 주소에 들어왔을 때 띄우는 작은 안내.
// 예전에는 브라우저 언어를 보고 화면을 자동으로 영어로 바꿨지만, 이제 언어는 주소가 정한다
// (같은 주소는 검색엔진·AI 크롤러에게도 항상 같은 언어로 보여야 한다).
// 그래서 자동으로 옮기지 않고 영문 페이지가 있다는 것만 알려 준다.
const DISMISS_KEY = 'uneed-lang-suggest-dismissed'

function prefersEnglish() {
  try {
    // 한 번 닫았으면 다시 띄우지 않는다(영어를 골랐던 사람이라도).
    if (localStorage.getItem(DISMISS_KEY)) return false
    const stored = localStorage.getItem(LANG_STORAGE_KEY)
    if (stored === 'ko') return false
    if (stored === 'en') return true
  } catch {
    /* ignore */
  }
  const prefs =
    navigator.languages && navigator.languages.length
      ? navigator.languages
      : [navigator.language || '']
  for (const code of prefs) {
    const c = code.toLowerCase()
    if (c.startsWith('ko')) return false
    if (c.startsWith('en')) return true
  }
  return false
}

export default function LangSuggest() {
  const { lang, setLang, switchPath } = useLang()
  // 처음 그릴 때는 항상 숨긴다(미리 만들어 둔 HTML 과 같아야 한다). 브라우저에서 뜬 뒤에 판단.
  const [show, setShow] = useState(false)

  useEffect(() => {
    setShow(lang === 'ko' && prefersEnglish())
  }, [lang])

  if (!show) return null

  const dismiss = () => {
    setShow(false)
    try {
      localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      /* ignore */
    }
  }

  return (
    <aside className={styles.bar} lang="en" role="status" aria-label="Language suggestion">
      <span className={styles.text}>This page is available in English.</span>
      <Link
        to={switchPath('en')}
        hrefLang="en"
        className={styles.go}
        onClick={(e) => {
          if (!isPlainClick(e)) return
          e.preventDefault()
          setLang('en')
        }}
      >
        View in English
      </Link>
      <button type="button" className={styles.close} onClick={dismiss} aria-label="Dismiss">
        ×
      </button>
    </aside>
  )
}
