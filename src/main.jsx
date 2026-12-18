import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import App from './App.jsx'
import './styles/global.css'

const container = document.getElementById('root')
const app = (
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
    </BrowserRouter>
  </React.StrictMode>
)

// 배포본의 주소별 페이지는 빌드 때 본문까지 그려 둔 HTML 이다(scripts/build-pages.mjs).
// 본문이 이미 있으면 그 위에 이벤트만 연결하고(hydrate),
// 비어 있거나(개발 서버) 임시 안내문만 들어 있으면(404.html, data-fallback) 처음부터 그린다.
if (container.hasChildNodes() && !container.dataset.fallback) {
  ReactDOM.hydrateRoot(container, app)
} else {
  ReactDOM.createRoot(container).render(app)
}
