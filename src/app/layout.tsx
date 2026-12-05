import '@/assets/styles/global.scss'
import PKG from '../../package.json'
import { PropsWithChildren } from 'react'
import { Providers } from './providers'
import { Metadata, Viewport } from 'next'
import { SITE_AUTHOR, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from '@/lib/site'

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

/**
 * 移动端浏览器地址栏的配色（浅色 #fff / 暗色 #1b1b1d，与 global.scss 的 body 背景一致）。
 * 不声明的话，暗色模式下地址栏还是白的，和页面之间会有一条明显分界。
 */
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#1b1b1d' },
  ],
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
  // 之前是把一个函数 toString() 后内联，构建压缩会把函数里的 version 改名成别的标识符，
  // 页面里跑起来就是 "a is not defined"，整段横幅脚本直接抛错。改成直接拼字符串。
  const script = `var version = ${JSON.stringify(version)};
(function () {
  console.log(
    "%c hui " + version + " %c ${SITE_URL} ",
    "color: #fff; margin: 1em 0; padding: 5px 0; background: #39C5BB;",
    "margin: 1em 0; padding: 5px 0; background: #efefef;"
  );
  var motto = [
    "Written by TypeScript, Coding with Love.",
    "--------",
    "Stay hungry. Stay foolish. --Steve Jobs",
    ""
  ].join("\\n");
  if (document.firstChild && document.firstChild.nodeType !== Node.COMMENT_NODE) {
    document.prepend(document.createComment(motto));
  }
})();`

  return <script dangerouslySetInnerHTML={{ __html: script }} />
}
