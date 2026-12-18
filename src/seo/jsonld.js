// 구조화 데이터(JSON-LD, schema.org). 화면에 실제로 보이는 사실만 담는다.
//  - 평점·리뷰·가격처럼 화면에 없는 값은 넣지 않는다.
//  - 뉴스룸 기사는 다른 언론사의 글이므로 NewsArticle 로 표시하지 않고 링크 목록(ItemList)으로만 둔다.
//  - 제품 4종은 회사(Organization)의 브랜드(Brand)로 연결하고, 홈에서는 서비스(Service)로도 적는다.
//  - 제품 주소는 로그인 없이 소개를 볼 수 있는 대표 주소(products.js 의 publicUrl)만 쓴다.
//    로그인 화면은 대표 주소로 쓰지 않는다(없으면 url 을 뺀다).
//  - sameAs(공식 SNS·채널)는 홈페이지에 실제로 링크된 것이 생기면 그때 넣는다. 지금은 없다.
// 빌드 때는 src/entry-server.jsx 를 거쳐, 브라우저에서는 페이지를 옮길 때 useDocumentHead 가 쓴다.
import { products } from '../data/products.js'
import { news, latestNews } from '../data/news.js'
import { translations } from '../i18n/translations.js'
import { PAGES, SITE_ORIGIN, absoluteUrl, headOf } from './site.js'

const ORG_ID = `${SITE_ORIGIN}/#organization`
const SITE_ID = `${SITE_ORIGIN}/#website`

const tr = (lang, ko) => (lang === 'en' && translations[ko] != null ? translations[ko] : ko)
const brandId = (p) => `${SITE_ORIGIN}/#brand-${p.id}`
const serviceId = (p) => `${SITE_ORIGIN}/#service-${p.id}`

// 제품 이름은 언어와 상관없이 공식 표기 하나(products.js 의 name)를 쓰고,
// 한글 이름 등 다른 표기는 alternateName 으로 묶는다.
function brand(p, lang) {
  return {
    '@type': 'Brand',
    '@id': brandId(p),
    name: p.name,
    alternateName: p.altNames,
    slogan: tr(lang, p.tagline),
    description: tr(lang, p.description),
    ...(p.publicUrl ? { url: p.publicUrl } : {}),
  }
}

function service(p, lang) {
  return {
    '@type': 'Service',
    '@id': serviceId(p),
    name: p.name,
    alternateName: p.altNames,
    description: tr(lang, p.description),
    provider: { '@id': ORG_ID },
    brand: { '@id': brandId(p) },
    ...(p.publicUrl ? { url: p.publicUrl } : {}),
  }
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
    brand: products.map((p) => brand(p, lang)),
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

// 뉴스룸 목록. 다른 언론사가 쓴 기사이므로 항목마다 언론사(publisher)와 날짜를 붙여
// 유니드컴즈의 발표문으로 읽히지 않게 한다. 전체 중 최신 몇 건인지도 밝힌다.
function newsList(page) {
  const en = page.lang === 'en'
  const items = latestNews(NEWSROOM_VISIBLE).filter((n) => n.href)
  return {
    '@type': 'ItemList',
    '@id': `${absoluteUrl(page.path)}#news`,
    name: en ? 'Press coverage of UneedComms' : '유니드컴즈 관련 언론 보도',
    description: en
      ? `The ${items.length} most recent of ${news.length} press articles listed in the newsroom. Each article is written and published by the named third-party media outlet, not by UneedComms.`
      : `뉴스룸에 실린 언론 보도 ${news.length}건 중 최신 ${items.length}건입니다. 각 기사는 표시된 언론사가 작성·발행한 글이며 유니드컴즈가 쓴 글이 아닙니다.`,
    numberOfItems: items.length,
    itemListOrder: 'https://schema.org/ItemListOrderDescending',
    itemListElement: items.map((n, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'WebPage',
        '@id': n.href,
        url: n.href,
        name: en && n.titleEn ? n.titleEn : n.title,
        datePublished: n.date,
        inLanguage: 'ko',
        publisher: { '@type': 'Organization', name: en && n.sourceEn ? n.sourceEn : n.source },
      },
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
  // 홈에는 제품 소개가 있으므로 서비스 4종을 함께 적는다.
  if (page.id === 'home') graph.push(...products.map((p) => service(p, page.lang)))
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
