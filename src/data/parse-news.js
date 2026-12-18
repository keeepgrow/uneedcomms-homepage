// news.xml 문자열을 기사 배열로 바꾼다.
// 브라우저(DOMParser)에 기대지 않는 순수 함수라 빌드 스크립트(Node)에서도 같이 쓴다.
// news.xml 은 article 아래에 단순 텍스트 태그만 두는 고정 형식이다.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

function decode(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return Number.isFinite(n) ? String.fromCodePoint(n) : m
    }
    return ENTITIES[code.toLowerCase()] ?? m
  })
}

function field(block, tag) {
  const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))
  return m ? decode(m[1].trim()) : ''
}

export function parseNews(xmlString) {
  const body = xmlString.replace(/<!--[\s\S]*?-->/g, '')
  const blocks = body.match(/<article>[\s\S]*?<\/article>/g) || []
  return blocks.map((block) => {
    const item = {
      source: field(block, 'source'),
      sourceEn: field(block, 'source_en'),
      date: field(block, 'date'),
      title: field(block, 'title'),
      titleEn: field(block, 'title_en'),
    }
    const href = field(block, 'href')
    if (href) item.href = href
    return item
  })
}
