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
// indexable: sitemap 에 넣고 canonical 을 붙이는 페이지.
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
  // 영문 링크 미리보기용 진입 주소. 사람이 열면 언어를 영어로 맞춘 뒤 홈으로 보낸다
  // (src/App.jsx 의 EnglishEntry). 독립된 영문 페이지가 아니므로 색인 대상에서 뺀다.
  {
    id: 'home',
    lang: 'en',
    path: '/en/',
    indexable: false,
    legacyEntry: true,
    title: 'UneedComms',
    description:
      'We build wise AI agents that expand the breadth and depth of what one person can accomplish.',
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
}

export const absoluteUrl = (path) => `${SITE_ORIGIN}${path}`

// '/about' → '/about/' 처럼 끝 슬래시를 붙인 정본 경로로 바꾼다.
export function normalizePath(pathname) {
  if (!pathname) return '/'
  return pathname.endsWith('/') ? pathname : `${pathname}/`
}

export function findPage(pathname) {
  const path = normalizePath(pathname)
  return PAGES.find((p) => p.path === path) || null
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
    ogUrl: url,
    siteName: SITE_NAME[page.lang],
    ogImage: og.url,
    ogImageAlt: og.alt,
    ogLocale: OG_LOCALE[page.lang],
    ogLocaleAlternate: OG_LOCALE[otherLang],
  }
}
