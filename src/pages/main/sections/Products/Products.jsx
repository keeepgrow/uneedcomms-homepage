import { useState } from 'react'
import { products } from '../../../../data/products.js'
import { useLang } from '../../../../i18n/LanguageContext.jsx'
import styles from './Products.module.css'

export default function Products() {
  const { t, lang } = useLang()
  const [activeId, setActiveId] = useState(products[0].id)

  return (
    <section className={styles.section} id="products">
      <div className={`container ${styles.inner}`}>
        <div className={styles.titleWrap}>
          <h2 className={styles.title}>{t('유니드컴즈가 만드는 것')}</h2>
          <p className={styles.subtitle}>
            {t('그 지혜를 향해, 오늘의 제품을 만듭니다.')}
          </p>
        </div>

        <div className={styles.accordion}>
          {products.map((p) => {
            const active = activeId === p.id
            return (
              <div
                key={p.id}
                className={`${styles.item} ${active ? styles.itemActive : ''}`}
              >
                <h3 className={styles.heading}>
                  <button
                    type="button"
                    className={styles.head}
                    aria-expanded={active}
                    aria-controls={`product-panel-${p.id}`}
                    onClick={() => setActiveId(active ? null : p.id)}
                  >
                    <span className={styles.name}>{t(p.name)}</span>
                  </button>
                </h3>

                {/* 접힌 패널도 내용은 HTML 과 접근성 트리에 그대로 둔다(aria-hidden 을 쓰지 않는다).
                    화면에서는 높이 0 으로 접혀 있을 뿐이라, 스크린리더·검색엔진·AI 는 네 제품의 설명을
                    모두 읽는다. 키보드로 접힌 패널의 링크에 닿으면 그 패널을 펼친다. */}
                <div
                  className={styles.panelWrap}
                  id={`product-panel-${p.id}`}
                  role="region"
                  aria-label={t(p.name)}
                  onFocus={() => setActiveId(p.id)}
                >
                  <div className={styles.panelClip}>
                    <div className={styles.panel}>
                      <img
                        className={styles.logo}
                        src={p.logo}
                        loading="lazy"
                        decoding="async"
                        height="30"
                        alt={lang === 'en' ? `${t(p.name)} logo` : `${p.name} 로고`} />
                      <p className={styles.tagline}>{t(p.tagline)}</p>
                      <p className={styles.desc}>{t(p.description)}</p>
                      <a
                        href={p.href}
                        className={styles.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={
                          lang === 'en' ? `Visit site: ${t(p.name)}` : `바로가기: ${t(p.name)}`
                        }
                      >
                        {t('바로가기')}
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
