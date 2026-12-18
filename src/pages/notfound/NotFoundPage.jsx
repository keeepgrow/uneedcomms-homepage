import { Link } from 'react-router-dom'
import Header from '../../components/layout/Header/Header.jsx'
import Footer from '../../components/layout/Footer/Footer.jsx'
import { useLang } from '../../i18n/LanguageContext.jsx'
import styles from './NotFoundPage.module.css'

// 없는 주소로 들어왔을 때 보여 주는 화면.
// GitHub Pages 가 404 상태 코드와 함께 404.html 을 내려주고, 앱이 뜨면 이 화면이 나온다.
export default function NotFoundPage() {
  const { lang, lp } = useLang()
  const en = lang === 'en'
  return (
    <>
      <Header bordered />
      <main id="main" tabIndex={-1} className={styles.page}>
        <div className={`container ${styles.inner}`}>
          <p className={styles.code}>// 404</p>
          <h1 className={styles.title}>
            {en ? 'Page not found' : '페이지를 찾을 수 없습니다'}
          </h1>
          <p className={styles.desc}>
            {en
              ? 'The address may have changed or the page may have been removed.'
              : '주소가 바뀌었거나 삭제된 페이지일 수 있습니다.'}
          </p>
          <nav className={styles.links} aria-label={en ? 'Main pages' : '주요 페이지'}>
            <Link to={lp('/')} className={styles.link}>
              {en ? 'Home' : '홈'}
            </Link>
            <Link to={lp('/about/')} className={styles.link}>
              {en ? 'About' : '회사소개'}
            </Link>
            <Link to={lp('/newsroom/')} className={styles.link}>
              {en ? 'Newsroom' : '뉴스룸'}
            </Link>
          </nav>
        </div>
      </main>
      <Footer sitemap={false} />
    </>
  )
}
