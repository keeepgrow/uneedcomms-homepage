# 유니드컴즈 홈페이지 (uneedcomms-homepage)

유니드컴즈 공식 홈페이지. **React + Vite** 로 개발하고 **GitHub Pages** 에 배포합니다.

- 배포 URL: https://www.uneedcomms.com/
- 디자인(Figma): https://www.figma.com/design/6x5kQw3M8cZtFWnymppT8m/%ED%99%88%ED%8E%98%EC%9D%B4%EC%A7%80?node-id=266-463
  - 작업 기준 프레임: **Main 1-1** (`node-id=266-463`)

---

## 기술 스택

| 항목 | 내용 |
|------|------|
| 프레임워크 | React 18 |
| 빌드 도구 | Vite 6 |
| 언어 / 스타일 | JavaScript + CSS Modules |
| 폰트 | Pretendard (CDN) |
| 배포 | GitHub Pages (GitHub Actions 자동 배포) |

---

## 로컬 개발

```bash
npm install      # 최초 1회 (또는 의존성 변경 시)
npm run dev      # 개발 서버 실행
```

- 개발 서버 주소: http://localhost:5173/
  (포트를 바꾸려면 `npm run dev -- --port 5188`)
- 코드를 저장하면 브라우저에 즉시 반영됩니다(HMR).

기타 명령:

```bash
npm run build      # 프로덕션 빌드 (결과물: dist/) — 주소별 정적 페이지·sitemap·llms.txt·rss 까지 생성
npm run check:seo  # 빌드 결과가 검색엔진·AI 크롤러 정책을 지키는지 검사
npm run preview    # 빌드 결과를 로컬에서 미리보기
```

---

## 검색엔진·AI 크롤러 대응 (SEO/GEO)

- 정책: **모든 검색엔진, AI 검색, AI 모델 학습 크롤러 전체 허용** (`public/robots.txt`).
- 주소: 한국어 `/`, `/about/`, `/newsroom/` · 영어 `/en/`, `/en/about/`, `/en/newsroom/`. 끝 슬래시가 정본이고 **주소가 언어를 정합니다.**
- 빌드 때 주소마다 본문이 들어 있는 HTML 을 미리 만듭니다. 자바스크립트를 실행하지 않는 크롤러도 내용을 읽습니다.
- 제목·설명·주소 목록은 `src/seo/site.js` 한 곳에서 고칩니다.
- PR 을 올리면 `PR check` 워크플로가 빌드와 `check:seo` 를 돌립니다. 통과해야 머지하세요(main 에 합쳐지면 곧바로 배포됩니다).

자세한 내용과 페이지 추가 방법, 건드리면 안 되는 것은 [docs/SEO-운영-가이드.md](docs/SEO-운영-가이드.md) 를 보세요.

---

## 도메인 연결과 백로그

- `www.uneedcomms.com` 은 GitHub Pages, `uneedcomms.com`(www 없는 주소)은 Vercel 리디렉션을 거쳐 `www` 로 넘어갑니다. 구조와 확인 방법은 [docs/도메인-연결-가이드.md](docs/도메인-연결-가이드.md) 를 보세요.
- 나중에 처리할 일은 [backlog/](backlog/README.md) 에 모읍니다. 공개 저장소이므로 대외비는 적지 않습니다.

---

## 폴더 구조

```
scripts/
  build-pages.mjs          # 빌드 마지막 단계: 주소별 HTML·404·sitemap·llms.txt·rss 생성
  check-seo.mjs            # 빌드 결과 SEO 검사 (npm run check:seo)
  indexnow.mjs             # 배포 후 바뀐 주소를 Bing·Naver 등에 알림
src/
  App.jsx                  # 라우트 (한국어 3개 + 영어 3개 + 없는 주소)
  main.jsx                 # 브라우저 진입 (미리 그려진 HTML 에 hydrate)
  entry-server.jsx         # 빌드 때 본문 HTML 을 그리는 진입
  seo/                     # 주소·제목·설명(site.js), JSON-LD, llms.txt·RSS 내용
  pages/
    main/
      MainPage.jsx         # Main 페이지 조립
      sections/            # Main 전용 섹션
        Hero/ Products/ Partners/ Newsroom/
  components/
    layout/                # 페이지 공통 (Header, Footer)
    ui/                    # 공용 UI 조각 (ArrowButton 등)
  data/                    # 콘텐츠 데이터 (products, news, partners)
  styles/                  # tokens.css(디자인 토큰), global.css
  assets/                  # 이미지 (제품 3D 렌더, 파트너 로고 등)
```

> 이후 회사소개·뉴스룸 등 페이지가 추가되면 `pages/` 아래에 나란히 두고,
> `components/layout` 의 Header/Footer 를 그대로 재사용합니다.

### 디자인 토큰 (`src/styles/tokens.css`)

Figma 변수에서 추출한 값입니다.

| 이름 | 값 |
|------|-----|
| Uneed Blue | `#312FD8` |
| Black | `#000111` |
| Gray 00 / 01 / 02 / 05 / 07 | `#F3F3F6` / `#E5E5E7` / `#C6C6CA` / `#9999A0` / `#4A4A56` |

---

## 빌드 & 배포

`main` 브랜치에 push 하면 **GitHub Actions** 가 자동으로 빌드해서 GitHub Pages 에 배포합니다.
(워크플로우: `.github/workflows/deploy.yml`)

### 방법 1 — 배포 스크립트 (권장)

로컬 빌드로 사전 검증한 뒤 커밋·push 까지 한 번에 처리합니다.

```bash
./deploy.sh "커밋 메시지"     # 메시지 지정
./deploy.sh                   # 생략 시 타임스탬프 자동
```

스크립트 동작:
1. `main` 브랜치 확인
2. 의존성 설치(`node_modules` 없을 때만)
3. `npm run build` — **빌드 실패 시 배포 중단**
4. 변경사항 없으면 종료
5. `git add → commit → push origin main` → Actions 배포 트리거

### 방법 2 — 수동

```bash
npm run build          # 빌드 확인
git add -A
git commit -m "메시지"
git push origin main   # push 시 Actions 자동 배포
```

- 배포 진행 상황: https://github.com/keeepgrow/uneedcomms-homepage/actions

### ⚠️ 최초 1회 설정 (필수)

저장소 **Settings → Pages → Build and deployment → Source** 를
**`GitHub Actions`** 로 지정해야 합니다.
(기본값 `Deploy from a branch` 상태면 Actions 배포가 실패합니다.)
