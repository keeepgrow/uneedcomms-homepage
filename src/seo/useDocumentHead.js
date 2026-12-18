import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { NOT_FOUND_PAGE, findPage, headOf } from './site.js'

// 처음 받은 HTML 의 head 는 빌드 때 주소별로 만들어진다(scripts/build-pages.mjs).
// 이 훅은 앱 안에서 페이지를 옮길 때(새로고침 없이) 제목·설명·canonical 을 그 주소에 맞게 바꾼다.

function setMeta(selector, value) {
  const el = document.head.querySelector(selector)
  if (el && value != null) el.setAttribute('content', value)
}

function setCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]')
  if (!href) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

export function useDocumentHead() {
  const { pathname } = useLocation()
  useEffect(() => {
    const page = findPage(pathname) || NOT_FOUND_PAGE
    // 영문 진입 주소(/en/)는 곧바로 홈으로 넘어가므로 건드리지 않는다.
    if (page.legacyEntry) return
    const head = headOf(page)
    document.title = head.title
    setMeta('meta[name="description"]', head.description)
    setMeta('meta[name="robots"]', head.robots)
    setCanonical(head.canonical)
    setMeta('meta[property="og:url"]', head.ogUrl)
    setMeta('meta[property="og:title"]', head.title)
    setMeta('meta[property="og:description"]', head.description)
    setMeta('meta[name="twitter:title"]', head.title)
    setMeta('meta[name="twitter:description"]', head.description)
  }, [pathname])
}
