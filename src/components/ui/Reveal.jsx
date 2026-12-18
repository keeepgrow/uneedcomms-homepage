import { useEffect, useRef, useState } from 'react'
import styles from './Reveal.module.css'

// 스크롤 방향에 따라: 뷰포트 진입 시 나타나고(내릴 때), 이탈 시 사라짐(올릴 때)
// ⚠ 관찰(IntersectionObserver) 요소에는 transform을 걸지 않는다.
//   변환을 걸면 요소가 이동→관찰 경계를 다시 넘어→토글→이동... 무한 깜빡임(피드백 루프) 발생.
//   따라서 바깥 div(위치 고정)를 관찰하고, 안쪽 div에만 애니메이션을 적용한다.
//
// 기본 상태는 "보임"이다. 미리 만들어 둔 HTML 에서도, 자바스크립트가 실패하거나 늦게 붙어도
// 본문이 그대로 보인다. 브라우저에서 관찰이 시작된 뒤(armed)에만 화면 밖 섹션을 숨겼다가 나타낸다.
export default function Reveal({ children, className = '' }) {
  const ref = useRef(null)
  const [armed, setArmed] = useState(false)
  const [inView, setInView] = useState(true)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    // 접근성: 모션 최소화 설정이면 항상 보임(토글 안 함)
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    if (typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => setInView(entry.isIntersecting))
        setArmed(true)
      },
      { threshold: 0.14, rootMargin: '0px 0px -8% 0px' }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div ref={ref} className={className}>
      <div className={`${styles.reveal} ${armed && !inView ? styles.out : ''}`}>
        {children}
      </div>
    </div>
  )
}
