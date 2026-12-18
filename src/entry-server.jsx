// 빌드 때 주소별 HTML 본문을 만드는 진입점(브라우저에서는 쓰지 않는다).
// `vite build --ssr src/entry-server.jsx` 로 묶은 뒤 scripts/build-pages.mjs 가 불러 쓴다.
import React from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import App from './App.jsx'
import { buildJsonLd } from './seo/jsonld.js'
import { buildLlmsTxt, buildRss } from './seo/feeds.js'

// url 예: '/about/', '/en/newsroom/'
export function render(url) {
  return renderToString(
    <React.StrictMode>
      <StaticRouter location={url} basename={import.meta.env.BASE_URL}>
        <App />
      </StaticRouter>
    </React.StrictMode>
  )
}

export { buildJsonLd, buildLlmsTxt, buildRss }
