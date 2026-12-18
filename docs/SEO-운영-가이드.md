# SEO/GEO 운영 가이드

검색엔진과 AI(ChatGPT, Claude, Perplexity, Gemini 등)가 유니드컴즈 홈페이지를 읽고 인용할 수 있게 해 둔 장치와, 홈페이지를 고칠 때 지켜야 할 것을 정리한 문서입니다. (2026-12-19 적용)

## 1. 기본 정책

**모든 검색엔진, AI 검색, AI 모델 학습 크롤러를 허용합니다.**

- `public/robots.txt` 는 그룹 하나(`User-agent: *`, `Allow: /`)만 둡니다. 봇 이름으로 그룹을 따로 만들지 마세요. 이름이 붙은 그룹이 있으면 그 봇은 `*` 그룹을 읽지 않아, 나중에 규칙을 넣을 때 빠뜨리기 쉽습니다.
- `Content-Signal: search=yes, ai-input=yes, ai-train=yes` 는 "검색·AI 답변·AI 학습 모두 허용"을 기계가 읽을 수 있게 적은 줄입니다(아직 실험 단계의 규약).
- 공개 페이지의 robots 메타는 `index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1` 입니다. `noindex`, `nosnippet`, `noarchive`, `data-nosnippet` 처럼 인용을 막는 신호는 넣지 않습니다.

## 2. 주소 체계

| 페이지 | 한국어 | 영어 |
|---|---|---|
| 홈 | `/` | `/en/` |
| 회사소개 | `/about/` | `/en/about/` |
| 뉴스룸 | `/newsroom/` | `/en/newsroom/` |

- 끝 슬래시가 붙은 주소가 정본입니다. 내부 링크도 끝 슬래시로 씁니다(`/about` 은 `/about/` 로 301 이동).
- **주소가 언어를 정합니다.** 같은 주소는 누가 열어도 같은 언어입니다. 브라우저 언어를 보고 화면을 자동으로 바꾸지 않습니다(검색엔진 크롤러의 브라우저 언어는 영어라, 자동 전환을 하면 한국어 주소가 영어로 색인됩니다). 영어 사용자에게는 화면 아래에 "View in English" 안내만 뜹니다.
- 컴포넌트에서 내부 링크를 걸 때는 `const { lp } = useLang()` 의 `lp('/about/')` 를 쓰세요. 현재 언어의 주소로 바꿔 줍니다.

## 3. 빌드가 만드는 것

`npm run build` 는 세 단계입니다.

1. `vite build` → `dist/` (브라우저용 번들)
2. `vite build --ssr src/entry-server.jsx` → `dist-ssr/` (본문을 문자열로 그리는 번들)
3. `node scripts/build-pages.mjs` → 아래 파일들

| 파일 | 내용 |
|---|---|
| `dist/**/index.html` 6개 | 주소별 head(제목·설명·canonical·hreflang·OG·JSON-LD)와 **본문 HTML** |
| `dist/404.html` | 없는 주소용. `noindex` |
| `dist/sitemap.xml` | 6개 주소와 언어별 대응 주소. 뉴스룸만 `lastmod`(최신 기사 날짜) |
| `dist/llms.txt` | AI 어시스턴트용 회사 요약(제품·연혁·파트너·최근 기사) |
| `dist/rss.xml` | 뉴스룸 기사 목록(RSS). 글쓴이는 각 언론사 |

본문이 HTML 에 미리 들어 있어서 자바스크립트를 실행하지 않는 크롤러도 내용을 읽습니다. 브라우저에서는 React 가 그 HTML 위에 이벤트만 연결합니다(hydrate).

### 컴포넌트를 고칠 때 주의

빌드 때(Node)와 브라우저에서 **처음 그리는 결과가 같아야** 합니다.

- `window`, `document`, `localStorage`, `navigator` 는 `useEffect` 안이나 이벤트 핸들러에서만 쓰세요. 컴포넌트 본문에서 바로 쓰면 빌드가 실패합니다.
- 처음 그릴 때 `Date.now()`, `Math.random()`, 화면 크기에 따라 내용이 달라지면 안 됩니다. 필요하면 `useEffect` 에서 상태를 바꾸세요.
- **자바스크립트가 없어도 본문이 보여야 합니다.** 스크롤 등장 효과(`Reveal`)의 기본 상태는 "보임"이고, 브라우저에서 관찰이 시작된 뒤에만 숨겼다 나타냅니다. 기본 상태를 `opacity: 0` 으로 바꾸면 검사에서 실패합니다.
- 내용을 `aria-hidden` 으로 숨기지 마세요(장식 이미지는 예외). 접힌 아코디언 패널도 내용은 HTML 과 접근성 트리에 그대로 둡니다.
- 히어로 하늘 영상(`src/assets/hero-v2/clouds.webm`)은 VP9 로 다시 인코딩한 약 3.4MB 파일입니다. 교체할 때도 수 MB 이하로 맞춰 주세요(예: `ffmpeg -i 원본 -c:v libvpx-vp9 -b:v 0 -crf 38 -an clouds.webm`).

## 4. 자주 하는 작업

### 제목·설명 고치기
`src/seo/site.js` 의 `PAGES` 에서 고칩니다. head, sitemap, 페이지 이동 시 제목이 모두 여기서 나옵니다. 페이지끼리 제목·설명이 같으면 검사에서 실패합니다.

### 뉴스 기사 추가
`src/data/news.xml` 만 고치면 됩니다([뉴스룸 업데이트 가이드](뉴스룸-업데이트-가이드.md)). 화면, sitemap 의 뉴스룸 날짜, RSS, llms.txt, JSON-LD 에 자동으로 반영됩니다.

### 페이지 추가
1. `src/pages/` 에 컴포넌트를 만들고 `src/App.jsx` 에 한국어·영어 라우트를 둘 다 추가합니다.
2. `src/seo/site.js` 의 `PAGES` 에 한국어·영어 항목을 추가합니다(같은 `id`).
3. 영어 번역을 `src/i18n/translations.js` 에 넣습니다. 영문 페이지에 한글이 2% 넘게 남으면 검사에서 실패합니다. 영문 내용을 준비할 수 없으면 영어 항목을 만들지 마세요.
4. `src/seo/jsonld.js` 의 `PAGE_TYPE`, `CRUMB` 에 항목을 추가합니다.

### 링크 미리보기 이미지 다시 만들기
`scripts/generate-og-image.mjs` 로 만든 뒤 용량을 줄여 주세요(현재 파일은 256색 팔레트 PNG, 약 280KB).

### 구조화 데이터(JSON-LD)
`src/seo/jsonld.js`. **화면에 보이는 사실만** 넣습니다.

- 넣지 않는 것: 평점·리뷰·가격(화면에 없음), `SoftwareApplication`(가격·평점 없이는 경고만 생김), FAQ, 뉴스룸 기사에 `NewsArticle`(다른 언론사의 글).
- 제품 4종은 회사(Organization)의 `brand` 로 연결돼 있고, 홈에서는 `Service` 로도 적습니다. 제품을 추가하면 `src/data/products.js` 만 고치면 됩니다.
- 제품 이름은 `name`(공식 표기) 하나로 통일하고, 한글 이름 같은 다른 표기는 `altNames` 에 넣습니다.
- 제품의 대표 주소는 `publicUrl` 입니다. **로그인 없이 소개를 볼 수 있는 주소만** 넣으세요. 로그인 화면이나 `app.` 주소를 넣으면 검사에서 실패합니다. 공개 소개 페이지가 없으면 `null` 로 둡니다(현재 Mesion). 소개 페이지가 생기면 `publicUrl` 과 `href` 를 그 주소로 바꾸세요.
- 뉴스룸 목록(ItemList)은 항목마다 언론사와 날짜를 붙입니다. 다른 언론사의 기사가 유니드컴즈의 발표문으로 읽히지 않게 하기 위해서입니다.
- 공식 SNS·채널이 생기면 Organization 에 `sameAs` 로 추가하세요(홈페이지에 실제로 링크된 것만).

## 5. 검사 (`npm run check:seo`)

PR 을 올리면 `PR check` 워크플로가, main 에 합쳐지면 배포 워크플로가 실행합니다. 실패하면 배포되지 않습니다.

검사하는 것: 주소별 파일·제목·설명·canonical·hreflang 상호 참조·JSON-LD·본문 존재·언어 일치·내부 링크·이미지 alt, 소유권 확인 메타, 인용 제한 신호 유입, 404 의 noindex, robots.txt, sitemap.xml, llms.txt, rss.xml, 매니페스트, 보호 자산.

## 6. 건드리면 안 되는 것

| 대상 | 이유 |
|---|---|
| `index.html` 의 `google-site-verification`, `business-profile-verification` 메타 | Google 검색·비즈니스 프로필 소유권 확인. 값이 바뀌면 연결이 끊깁니다(검사에 값이 고정돼 있음) |
| `public/go/*`, `public/feed/*` | ChatGPT Business Hub 상품 피드 검증에 묶여 있습니다([상품피드 관리 가이드](상품피드-관리-가이드.md)). sitemap 에 넣지 않고 robots 로도 막지 않습니다 |
| `public/<32자리>.txt` | IndexNow 키 파일. 지우면 제출이 거부됩니다 |
| `index.html` 의 `<!-- seo:start -->` ~ `<!-- seo:end -->` 표식 | 빌드가 이 블록을 주소별 값으로 바꿉니다 |

## 7. 배포 후 자동으로 일어나는 일

- 배포 워크플로가 지금 배포된 페이지와 달라진 주소만 골라 **IndexNow** 로 알립니다(Bing, Naver, Yandex 등 참여 엔진). 실패해도 배포는 성공으로 처리됩니다.
- Google 은 IndexNow 에 참여하지 않습니다. `sitemap.xml` 을 주기적으로 다시 읽습니다.

## 8. 아직 사람이 해야 하는 일

계정 소유자만 할 수 있어서 코드로는 처리하지 않은 것들입니다.

| 할 일 | 어디서 | 메모 |
|---|---|---|
| sitemap 제출 | Google Search Console | 소유권 메타는 이미 있음. `https://www.uneedcomms.com/sitemap.xml` 제출 |
| 사이트 등록 | Naver 서치어드바이저 | 발급받은 `naver-site-verification` 메타를 `index.html` 의 소유권 메타 옆에 추가. RSS(`/rss.xml`)와 sitemap 제출 |
| 사이트 등록 | Bing Webmaster Tools | Google Search Console 에서 가져오기 가능. 필요하면 `msvalidate.01` 메타 추가 |
| `uneedcomms.com`(www 없는 주소) 정리 | DNS(Route 53) | 예전 호스팅(Wix)을 가리키고 있고 인증서가 2026-12-15 에 만료됐습니다. GitHub Pages 로 옮기면 www 로 자동 이동합니다 |
| 보안 헤더(HSTS·CSP), 캐시 정책 | CDN 도입 시 | GitHub Pages 는 응답 헤더를 바꿀 수 없습니다 |
