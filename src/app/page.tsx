import { Metadata } from 'next'
import style from '@/assets/styles/home.module.scss'
import Link from 'next/link'
import { ReactNode } from 'react'
import { SITE_AUTHOR, SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from '@/lib/site'

export const metadata: Metadata = {
  title: '首页',
  description: SITE_DESCRIPTION,
  alternates: { canonical: '/' }
}

/**
 * 图标内联成 SVG。之前用的是 iconfont 字体，为两个图形要把整个
 * @font-face 从 //at.alicdn.com 拉下来（CSS 里还内联了 8KB base64），
 * 既多一次跨域请求，也不受主题控制。
 */
const iconClassName = 'mx-auto block h-6 w-6'

const BlogIcon = () => (
  <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
    strokeLinecap="round" strokeLinejoin="round" className={iconClassName}>
    <path d="M5 4.5h9.5L19 9v10.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1Z" />
    <path d="M14 4.5V9h4.5M7.5 12.5h8M7.5 16h5" />
  </svg>
)

const SmileIcon = () => (
  <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
    strokeLinecap="round" strokeLinejoin="round" className={iconClassName}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8.6 14.2a4.2 4.2 0 0 0 6.8 0" />
    <path d="M9 9.6h.01M15 9.6h.01" strokeWidth="2.2" />
  </svg>
)

const listItems: Array<{ title: string; icon: ReactNode; path: string }> = [
  { title: 'blog', icon: <BlogIcon />, path: 'post/' },
  { title: 'archives', icon: <SmileIcon />, path: 'archives/' },
]

/**
 * 站点级结构化数据：WebSite + Person。
 * 文章页有自己的 BlogPosting，这里只描述「这个站是谁的」，两边用 @id 串起来。
 */
const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_TITLE,
      description: SITE_DESCRIPTION,
      inLanguage: 'zh-Hans',
      publisher: { '@id': `${SITE_URL}/#person` },
    },
    {
      '@type': 'Person',
      '@id': `${SITE_URL}/#person`,
      name: SITE_AUTHOR,
      url: SITE_URL,
    },
  ],
}

export default async function Page() {
  return (
    <div className={style['page']}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className={style['card-inner']}>
        <header>
          <h1 >Sunzehui</h1>
          <h2>think input & output</h2>
        </header>
        <ul className="list">
          {
            listItems.map((item) => {
              return (
                <li key={item.title}>
                  <Link href={item.path}>
                    {item.icon}
                    <span>
                      {item.title}
                    </span>
                  </Link>
                </li>
              )
            })
          }
        </ul>
      </div>
    </div>
  )
}
