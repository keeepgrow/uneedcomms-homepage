import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { findPage, headOf, notFoundPageFor } from './site.js'
import { buildJsonLd } from './jsonld.js'

// 처음 받은 HTML 의 head 는 빌드 때 주소별로 만들어진다(scripts/build-pages.mjs).
// 이 훅은 앱 안에서 페이지를 옮길 때(새로고침 없이) head 를 그 주소에 맞게 바꾼다.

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

function setAlternates(alternates) {
  // RSS 링크(type 이 있는 alternate)는 건드리지 않는다.
  document.head
    .querySelectorAll('link[rel="alternate"][hreflang]:not([type])')
    .forEach((el) => el.remove())
  for (const alt of alternates) {
    const el = document.createElement('link')
    el.setAttribute('rel', 'alternate')
    el.setAttribute('hreflang', alt.hreflang)
    el.setAttribute('href', alt.href)
    document.head.appendChild(el)
  }
}

function setJsonLd(data) {
  let el = document.getElementById('seo-jsonld')
  if (!data) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('script')
    el.type = 'application/ld+json'
    el.id = 'seo-jsonld'
    document.head.appendChild(el)
  }
  el.textContent = JSON.stringify(data)
}

export function useDocumentHead() {
  const { pathname } = useLocation()
  useEffect(() => {
    const page = findPage(pathname) || notFoundPageFor(pathname)
    const head = headOf(page)
    document.title = head.title
    setMeta('meta[name="description"]', head.description)
    setMeta('meta[name="robots"]', head.robots)
    setCanonical(head.canonical)
    setAlternates(head.alternates)
    setMeta('meta[property="og:site_name"]', head.siteName)
    setMeta('meta[property="og:url"]', head.ogUrl)
    setMeta('meta[property="og:title"]', head.title)
    setMeta('meta[property="og:description"]', head.description)
    setMeta('meta[property="og:image"]', head.ogImage)
    setMeta('meta[property="og:image:alt"]', head.ogImageAlt)
    setMeta('meta[property="og:locale"]', head.ogLocale)
    setMeta('meta[property="og:locale:alternate"]', head.ogLocaleAlternate)
    setMeta('meta[name="twitter:title"]', head.title)
    setMeta('meta[name="twitter:description"]', head.description)
    setMeta('meta[name="twitter:image"]', head.ogImage)
    setJsonLd(buildJsonLd(page))
  }, [pathname])
}
