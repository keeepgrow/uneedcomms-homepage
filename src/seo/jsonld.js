// 구조화 데이터(JSON-LD, schema.org). 화면에 실제로 보이는 사실만 담는다.
//  - 평점·리뷰·가격처럼 화면에 없는 값은 넣지 않는다.
//  - 뉴스룸 기사는 다른 언론사의 글이므로 NewsArticle 로 표시하지 않고 링크 목록(ItemList)으로만 둔다.
//  - 제품 4종은 회사(Organization)의 브랜드(Brand)로 연결한다.
// 빌드 때는 src/entry-server.jsx 를 거쳐, 브라우저에서는 페이지를 옮길 때 useDocumentHead 가 쓴다.
import { products } from '../data/products.js'
import { latestNews } from '../data/news.js'
import { translations } from '../i18n/translations.js'
import { PAGES, SITE_ORIGIN, absoluteUrl, headOf } from './site.js'

const ORG_ID = `${SITE_ORIGIN}/#organization`
const SITE_ID = `${SITE_ORIGIN}/#website`

const tr = (lang, ko) => (lang === 'en' && translations[ko] != null ? translations[ko] : ko)
// 작은 이미지는 빌드 때 data: 주소로 묶여 들어간다. 그런 것은 주소로 쓸 수 없으니 뺀다.
const imageUrl = (url) => {
  if (!url || url.startsWith('data:')) return undefined
  return /^https?:\/\//.test(url) ? url : `${SITE_ORIGIN}${url}`
}

// 뉴스룸 첫 화면(최신순 10건)과 같은 목록
const NEWSROOM_VISIBLE = 10

function organization(lang) {
  const en = lang === 'en'
  return {
    '@type': 'Organization',
    '@id': ORG_ID,
    name: en ? 'UneedComms' : '유니드컴즈',
    legalName: tr(lang, '(주) 유니드컴즈'),
    alternateName: en ? ['UNEEDCOMMS', '유니드컴즈'] : ['UNEEDCOMMS', 'UneedComms'],
    url: `${SITE_ORIGIN}/`,
    logo: { '@type': 'ImageObject', url: `${SITE_ORIGIN}/icon-512.png`, width: 512, height: 512 },
    image: headOf(PAGES.find((p) => p.id === 'home' && p.lang === lang)).ogImage,
    slogan: en ? 'Beyond Knowledge, Toward Wisdom' : '지식을 넘어, 지혜로',
    description: tr(
      lang,
      '한 사람이 해낼 수 있는 일의 넓이와 깊이를 바꾸는,\n지혜로운 AI 에이전트를 만듭니다.'
    ).replace(/\n/g, ' '),
    // 메인 "유니드컴즈가 걸어온 길" 의 2014년 항목(㈜유니드컴즈 설립)
    foundingDate: '2014',
    email: 'public@uneedcomms.com',
    taxID: '220-88-93926',
    address: {
      '@type': 'PostalAddress',
      streetAddress: en
        ? 'L105, L1, FastFive Hapjeong, 81 Yanghwa-ro'
        : '양화로 81, L1층 L105호(서교동, 패스트파이브 합정점)',
      addressLocality: en ? 'Mapo-gu' : '마포구',
      addressRegion: en ? 'Seoul' : '서울특별시',
      addressCountry: 'KR',
    },
    brand: products.map((p) => ({
      '@type': 'Brand',
      name: tr(lang, p.name),
      slogan: tr(lang, p.tagline),
      description: tr(lang, p.description),
      url: p.href,
      logo: imageUrl(p.logo),
    })),
  }
}

function website(lang) {
  return {
    '@type': 'WebSite',
    '@id': SITE_ID,
    url: `${SITE_ORIGIN}/`,
    name: lang === 'en' ? 'UneedComms' : '유니드컴즈',
    alternateName: 'UNEEDCOMMS',
    inLanguage: ['ko', 'en'],
    publisher: { '@id': ORG_ID },
  }
}

const PAGE_TYPE = { home: 'WebPage', about: 'AboutPage', newsroom: 'CollectionPage' }
const CRUMB = {
  home: { ko: '홈', en: 'Home' },
  about: { ko: '회사소개', en: 'About' },
  newsroom: { ko: '뉴스룸', en: 'Newsroom' },
}

function breadcrumb(page) {
  const home = PAGES.find((p) => p.id === 'home' && p.lang === page.lang)
  return {
    '@type': 'BreadcrumbList',
    '@id': `${absoluteUrl(page.path)}#breadcrumb`,
    itemListElement: [home, page].map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: CRUMB[p.id][p.lang],
      item: absoluteUrl(p.path),
    })),
  }
}

function newsList(page) {
  const en = page.lang === 'en'
  return {
    '@type': 'ItemList',
    '@id': `${absoluteUrl(page.path)}#news`,
    itemListOrder: 'https://schema.org/ItemListOrderDescending',
    itemListElement: latestNews(NEWSROOM_VISIBLE)
      .filter((n) => n.href)
      .map((n, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: en && n.titleEn ? n.titleEn : n.title,
        url: n.href,
      })),
  }
}

// 한 페이지의 JSON-LD(@graph). 색인 대상이 아니면 null.
export function buildJsonLd(page) {
  if (!page?.indexable) return null
  const url = absoluteUrl(page.path)
  const webPage = {
    '@type': PAGE_TYPE[page.id] || 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: page.title,
    description: page.description,
    inLanguage: page.lang,
    isPartOf: { '@id': SITE_ID },
    about: { '@id': ORG_ID },
    primaryImageOfPage: { '@type': 'ImageObject', url: headOf(page).ogImage },
  }
  const graph = [organization(page.lang), website(page.lang), webPage]
  if (page.id !== 'home') {
    const crumbs = breadcrumb(page)
    webPage.breadcrumb = { '@id': crumbs['@id'] }
    graph.push(crumbs)
  }
  if (page.id === 'newsroom') {
    const list = newsList(page)
    webPage.mainEntity = { '@id': list['@id'] }
    graph.push(list)
  }
  return { '@context': 'https://schema.org', '@graph': graph }
}
