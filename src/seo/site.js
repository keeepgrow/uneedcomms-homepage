// 검색엔진·AI 크롤러용 정보의 단일 소스.
// 여기 값으로 (1) 빌드 때 주소별 index.html 의 head, (2) sitemap.xml,
// (3) 브라우저에서 페이지를 옮길 때의 title·canonical 을 모두 만든다.
// 순수 자바스크립트만 쓴다(Node 빌드 스크립트와 브라우저 앱이 같이 불러온다).

export const SITE_ORIGIN = 'https://www.uneedcomms.com'

// 공개 페이지에 붙이는 robots 메타 — 색인·미리보기·AI 인용을 제한하지 않는다.
export const ROBOTS_INDEX =
  'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1'
export const ROBOTS_NOINDEX = 'noindex, follow'

const OG_IMAGE = {
  ko: {
    url: `${SITE_ORIGIN}/og-image.png`,
    alt: '한 사람이 해낼 수 있는 일의 넓이와 깊이를 바꾸는, 지혜로운 AI 에이전트를 만듭니다.',
  },
  en: {
    url: `${SITE_ORIGIN}/og-image-en.png`,
    alt: 'We build wise AI agents that expand the breadth and depth of what one person can accomplish.',
  },
}

const SITE_NAME = { ko: '유니드컴즈', en: 'UneedComms' }
const OG_LOCALE = { ko: 'ko_KR', en: 'en_US' }

// path 는 항상 끝 슬래시가 붙은 정본 주소다(GitHub Pages 디렉터리 방식).
// 한국어는 루트, 영어는 /en/ 아래에 같은 구조로 둔다. 주소가 곧 언어다.
// 같은 id 끼리 서로의 번역본(hreflang)이 된다.
export const PAGES = [
  {
    id: 'home',
    lang: 'ko',
    path: '/',
    indexable: true,
    title: '유니드컴즈 | UNEEDCOMMS',
    description:
      '한 사람이 해낼 수 있는 일의 최대치. 커머스 특화 AI로 성장을 만드는 유니드컴즈.',
  },
  {
    id: 'about',
    lang: 'ko',
    path: '/about/',
    indexable: true,
    title: '회사소개 | 유니드컴즈',
    description:
      '유니드컴즈는 지금 이 상황에 맞게 스스로 판단하는, 지혜로운 AI 에이전트를 만듭니다. 플라이휠로 나아가는 방식과 한끗이 있는 사람들이 일하는 원칙을 소개합니다.',
  },
  {
    id: 'newsroom',
    lang: 'ko',
    path: '/newsroom/',
    indexable: true,
    title: '뉴스룸 | 유니드컴즈',
    description:
      '언론 속의 유니드컴즈. 유니드컴즈와 킵그로우·메시온·데카·모도 관련 언론 보도를 최신순으로 모았습니다.',
  },
  {
    id: 'home',
    lang: 'en',
    path: '/en/',
    indexable: true,
    title: 'UneedComms',
    description:
      'We build wise AI agents that expand the breadth and depth of what one person can accomplish.',
  },
  {
    id: 'about',
    lang: 'en',
    path: '/en/about/',
    indexable: true,
    title: 'About | UneedComms',
    description:
      'UneedComms builds wise AI agents that judge for themselves what fits the situation at hand. Meet the flywheel we run on and the principles we work by.',
  },
  {
    id: 'newsroom',
    lang: 'en',
    path: '/en/newsroom/',
    indexable: true,
    title: 'Newsroom | UneedComms',
    description:
      'UneedComms in the press. Coverage of UneedComms and its products KeepGrow, Mesion, DecaGEO and ModoAI, newest first. Articles are in Korean.',
  },
]

// 없는 주소에서 보여 주는 페이지(404.html). 색인하지 않는다.
export const NOT_FOUND_PAGE = {
  id: 'notfound',
  lang: 'ko',
  path: null,
  indexable: false,
  title: '페이지를 찾을 수 없습니다 | 유니드컴즈',
  description: '요청하신 주소의 페이지를 찾을 수 없습니다.',
  // 404.html 파일에만 쓰는 한·영 병기 제목(어느 언어 주소에서 뜰지 모른다)
  staticTitle: '페이지를 찾을 수 없습니다 · Page not found | 유니드컴즈 UneedComms',
  staticDescription:
    '요청하신 주소의 페이지를 찾을 수 없습니다. The page you requested could not be found.',
}
const NOT_FOUND_PAGE_EN = {
  ...NOT_FOUND_PAGE,
  lang: 'en',
  title: 'Page not found | UneedComms',
  description: 'The page you requested could not be found.',
}

export const LANGS = ['ko', 'en']
export const DEFAULT_LANG = 'ko'

export const absoluteUrl = (path) => `${SITE_ORIGIN}${path}`

// '/about' → '/about/' 처럼 끝 슬래시를 붙인 정본 경로로 바꾼다.
export function normalizePath(pathname) {
  if (!pathname) return '/'
  return pathname.endsWith('/') ? pathname : `${pathname}/`
}

// 주소의 언어. /en 또는 /en/... 이면 영어, 나머지는 한국어.
export function langOfPath(pathname) {
  return /^\/en(\/|$)/.test(pathname || '') ? 'en' : 'ko'
}

// 언어 접두사를 뗀 경로. '/en/about/' → '/about/', '/en' → '/'
export function basePath(pathname) {
  const path = normalizePath(pathname)
  return langOfPath(path) === 'en' ? path.slice(3) || '/' : path
}

// 기준 경로('/about/')를 그 언어의 주소로 바꾼다. 해시(#history)는 그대로 둔다.
export function localePath(path, lang) {
  if (lang !== 'en') return path
  return path === '/' ? '/en/' : `/en${path}`
}

export function findPage(pathname) {
  const path = normalizePath(pathname)
  return PAGES.find((p) => p.path === path) || null
}

// 주소에 해당하는 페이지가 없을 때 쓰는 "찾을 수 없음" 정보(주소의 언어를 따른다).
export function notFoundPageFor(pathname) {
  return langOfPath(pathname) === 'en' ? NOT_FOUND_PAGE_EN : NOT_FOUND_PAGE
}

// 같은 내용의 언어별 주소 목록(hreflang). x-default 는 한국어 주소.
export function alternatesOf(page) {
  if (!page.indexable) return []
  const siblings = PAGES.filter((p) => p.id === page.id && p.indexable)
  if (siblings.length < 2) return []
  const list = siblings.map((p) => ({ hreflang: p.lang, href: absoluteUrl(p.path) }))
  const def = siblings.find((p) => p.lang === DEFAULT_LANG)
  if (def) list.push({ hreflang: 'x-default', href: absoluteUrl(def.path) })
  return list
}

// 한 페이지의 head 에 들어갈 값 묶음(문자열이 아닌 데이터).
export function headOf(page) {
  const og = OG_IMAGE[page.lang]
  const otherLang = page.lang === 'ko' ? 'en' : 'ko'
  const url = page.path ? absoluteUrl(page.path) : null
  return {
    lang: page.lang,
    title: page.title,
    description: page.description,
    robots: page.id === 'notfound' ? ROBOTS_NOINDEX : ROBOTS_INDEX,
    canonical: page.indexable ? url : null,
    alternates: alternatesOf(page),
    ogUrl: url,
    siteName: SITE_NAME[page.lang],
    ogImage: og.url,
    ogImageAlt: og.alt,
    ogLocale: OG_LOCALE[page.lang],
    ogLocaleAlternate: OG_LOCALE[otherLang],
  }
}
