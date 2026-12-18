// headOf() 의 값으로 index.html 의 SEO 블록(HTML 문자열)을 만든다. 빌드 스크립트 전용.
const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

export function renderHead(head, jsonLd = null) {
  const lines = [
    `<title>${esc(head.title)}</title>`,
    `<meta name="description" content="${esc(head.description)}" />`,
    `<meta name="robots" content="${esc(head.robots)}" />`,
  ]
  if (head.canonical) lines.push(`<link rel="canonical" href="${esc(head.canonical)}" />`)
  for (const alt of head.alternates || []) {
    lines.push(`<link rel="alternate" hreflang="${esc(alt.hreflang)}" href="${esc(alt.href)}" />`)
  }
  lines.push(
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${esc(head.siteName)}" />`
  )
  if (head.ogUrl) lines.push(`<meta property="og:url" content="${esc(head.ogUrl)}" />`)
  lines.push(
    `<meta property="og:title" content="${esc(head.title)}" />`,
    `<meta property="og:description" content="${esc(head.description)}" />`,
    `<meta property="og:image" content="${esc(head.ogImage)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(head.ogImageAlt)}" />`,
    `<meta property="og:locale" content="${esc(head.ogLocale)}" />`,
    `<meta property="og:locale:alternate" content="${esc(head.ogLocaleAlternate)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(head.title)}" />`,
    `<meta name="twitter:description" content="${esc(head.description)}" />`,
    `<meta name="twitter:image" content="${esc(head.ogImage)}" />`
  )
  if (jsonLd) {
    // </script> 가 데이터에 섞여도 태그가 닫히지 않게 < 를 이스케이프한다.
    const json = JSON.stringify(jsonLd).replace(/</g, '\\u003c')
    lines.push(`<script type="application/ld+json" id="seo-jsonld">${json}</script>`)
  }
  return lines.join('\n    ')
}
