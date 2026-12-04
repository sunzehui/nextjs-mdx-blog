import '@/assets/styles/global.scss'
import PKG from '../../package.json'
import { config } from '@fortawesome/fontawesome-svg-core'
import '@fortawesome/fontawesome-svg-core/styles.css'
import { PropsWithChildren } from 'react'
import { Providers } from './providers'
import { Metadata } from 'next'
import { SITE_AUTHOR, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from '@/lib/site'

config.autoAddCss = false

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_TITLE,
  authors: [{ name: SITE_AUTHOR, url: SITE_URL }],
  creator: SITE_AUTHOR,
  keywords: ['孙泽辉', '博客', '前端', 'Next.js', 'TypeScript'],
  alternates: {
    types: {
      'application/rss+xml': '/feed.xml',
    },
  },
  icons: {
    icon: '/favicon.ico',
  },
  openGraph: {
    type: 'website',
    locale: 'zh_CN',
    url: SITE_URL,
    siteName: SITE_TITLE,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: 'summary',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
}

export default async function RootLayout({
  children,
}: PropsWithChildren) {

  return (
      <html lang="zh-Hans" className='noise' suppressHydrationWarning>
      <head>
        <SayHi />
      </head>
      <body className="scroll-smooth antialiased" >
        <Providers>
          {children}
        </Providers>
      </body>
    </html>

  )
}


const SayHi = () => {
  const { version } = PKG
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `var version = "${version}";
    (${function () {
            console.log(
              `%c hui ${version} %c https://hui.zone `,
              'color: #fff; margin: 1em 0; padding: 5px 0; background: #39C5BB;',
              'margin: 1em 0; padding: 5px 0; background: #efefef;',
            )

            const motto = `
Written by TypeScript, Coding with Love.
--------
Stay hungry. Stay foolish. --Steve Jobs
`

            if (document.firstChild?.nodeType !== Node.COMMENT_NODE) {
              document.prepend(document.createComment(motto))
            }
          }.toString()})();`,
      }}
    />
  )
}
