// IndexNow: 바뀐 주소를 참여 검색엔진(Bing, Naver, Yandex 등)에 바로 알리는 공개 규약. https://www.indexnow.org
// Google 은 참여하지 않는다(Google 은 sitemap 과 Search Console 로 알린다).
//
//   node scripts/indexnow.mjs diff     빌드 결과(dist)와 지금 배포된 페이지를 비교해 달라진 주소를 출력
//   node scripts/indexnow.mjs submit   환경 변수 INDEXNOW_URLS(공백 구분)의 주소를 제출
//
// 키는 비밀이 아니다. public/<키>.txt 로 공개해 "이 사이트가 보낸 요청"임을 증명하는 용도다.
// 배포 워크플로(.github/workflows/deploy.yml)가 배포 직후 실행하며, 실패해도 배포는 막지 않는다.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { PAGES, SITE_ORIGIN, absoluteUrl } from '../src/seo/site.js'

const root = process.cwd()
const HOST = new URL(SITE_ORIGIN).host
const ENDPOINT = 'https://api.indexnow.org/indexnow'

// public/ 에서 "파일 이름 = 내용"인 32자리 16진수 키 파일을 찾는다.
function findKey() {
  for (const name of readdirSync(resolve(root, 'public'))) {
    const m = name.match(/^([0-9a-f]{32})\.txt$/)
    if (m && readFileSync(resolve(root, 'public', name), 'utf8').trim() === m[1]) return m[1]
  }
  return null
}

const sha = (text) => createHash('sha256').update(text).digest('hex')

async function diff() {
  const changed = []
  for (const page of PAGES.filter((p) => p.indexable)) {
    const file = resolve(root, 'dist', `${page.path.slice(1)}index.html`)
    if (!existsSync(file)) continue
    const url = absoluteUrl(page.path)
    try {
      const res = await fetch(url, { headers: { 'cache-control': 'no-cache' } })
      const live = res.ok ? await res.text() : ''
      if (sha(live) !== sha(readFileSync(file, 'utf8'))) changed.push(url)
    } catch {
      changed.push(url) // 비교할 수 없으면 바뀐 것으로 본다
    }
  }
  console.log(`urls=${changed.join(' ')}`)
}

async function submit() {
  const key = findKey()
  const allowed = new Set(PAGES.filter((p) => p.indexable).map((p) => absoluteUrl(p.path)))
  const urlList = (process.env.INDEXNOW_URLS || '').split(/\s+/).filter((u) => allowed.has(u))
  if (!key) throw new Error('indexnow: public/ 에 키 파일이 없습니다.')
  if (!urlList.length) {
    console.log('indexnow: 제출할 주소가 없습니다.')
    return
  }
  // 키 파일이 실제로 배포돼 있어야 검색엔진이 요청을 받아들인다.
  const keyLocation = `${SITE_ORIGIN}/${key}.txt`
  // 배포 직후에는 CDN 에 퍼지는 데 잠깐 걸릴 수 있어 몇 번 다시 확인한다.
  let ready = false
  for (let attempt = 0; attempt < 6 && !ready; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 10000))
    const check = await fetch(keyLocation).catch(() => null)
    ready = Boolean(check?.ok) && (await check.text()).trim() === key
  }
  if (!ready) throw new Error(`indexnow: ${keyLocation} 를 확인할 수 없습니다.`)
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key, keyLocation, urlList }),
  })
  console.log(`indexnow: ${urlList.length}개 주소 제출 → HTTP ${res.status}`)
  for (const u of urlList) console.log(`  ${u}`)
  if (res.status >= 400) throw new Error(`indexnow: 제출 실패(HTTP ${res.status})`)
}

const command = process.argv[2]
if (command === 'diff') await diff()
else if (command === 'submit') await submit()
else {
  console.error('사용법: node scripts/indexnow.mjs diff | submit')
  process.exit(1)
}
