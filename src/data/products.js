// 유니드컴즈가 만드는 것 — 제품 아코디언 데이터
//  name        공식 표기(화면 제목, 구조화 데이터, llms.txt 에 같은 이름을 쓴다)
//  altNames    같은 제품을 가리키는 다른 표기(한글 이름 등) — 구조화 데이터의 alternateName
//  href        화면의 "바로가기" 버튼이 여는 주소
//  publicUrl   로그인 없이 제품 소개를 볼 수 있는 대표 주소. 없으면 null
//              (구조화 데이터·llms.txt 에는 이 주소만 쓴다. 로그인 화면은 대표 주소로 쓰지 않는다)
import keepgrowLogo from '../assets/products/keepgrow-logo-w.png'
import mesionLogo from '../assets/products/mesion-logo-w.png'
import decaLogo from '../assets/products/deca-logo-w.png'
import modoLogo from '../assets/products/modo-logo-w.svg'

export const products = [
  {
    id: 'keepgrow',
    name: 'KeepGrow',
    altNames: ['킵그로우'],
    logo: keepgrowLogo,
    tagline: '누구나 고용하는 AI 마케팅 직원',
    href: 'https://keepgrow.com/',
    publicUrl: 'https://keepgrow.com/',
    description:
      'KeepGrow는 이커머스의 매출을 책임지는 AI 마케터입니다. 1초 회원가입과 1초 쿠폰으로 방문자를 고객으로 바꾸고, AI 마케팅 자동화로 재구매까지 이어지는 성장 사이클을 완성합니다.',
  },
  {
    id: 'mesion',
    name: 'Mesion',
    altNames: ['메시온'],
    logo: mesionLogo,
    tagline: '비회원까지 닿는 세일즈 캠페인 솔루션',
    // 공개 소개 페이지가 아직 없어 버튼은 서비스 로그인 화면으로 간다.
    href: 'https://app.mesion.ai/auth/login',
    publicUrl: null,
    description:
      'Mesion은 네이버 스마트 톡톡과 카카오 브랜드메시지로, 회원은 물론 네이버페이 비회원 고객까지 닿습니다. 캠페인 기획부터 타겟 선정, 문구·소재 제작, 성과 분석까지 AI 에이전트가 전담해, 총매출을 키웁니다.',
  },
  {
    id: 'deca',
    name: 'DecaGEO',
    altNames: ['DECA', '데카'],
    logo: decaLogo,
    tagline: 'See where AI ranks you',
    href: 'https://decageo.ai/',
    publicUrl: 'https://decageo.ai/',
    description:
      'DecaGEO는 순위 조회 도구가 아니라, AI 추천의 기준을 세우는 표준 랭킹입니다. ChatGPT 같은 AI가 어떤 브랜드를 왜 추천하는지 매주 편향 없이 공개하고, 경쟁 브랜드 대비 내 위치를 확인해 다음 전략을 찾게 합니다.',
  },
  {
    id: 'modoai',
    name: 'ModoAI',
    altNames: ['모도AI', '모도'],
    logo: modoLogo,
    tagline: 'AI Creative Team',
    href: 'https://modoai.io/',
    publicUrl: 'https://modoai.io/',
    description:
      '모도AI는 이미지 생성 AI가 아니라, 판매 성과(Sales Performance)를 책임지는 AI 크리에이티브 팀입니다. Zero Prompting, Zero Editing. 브랜드가 쌓아온 취향을 기억하고 무엇을 왜 만들지까지 대신 판단해, 구매자를 움직이는 컷으로 그 취향을 매출로 바꿉니다.',
  },
]
