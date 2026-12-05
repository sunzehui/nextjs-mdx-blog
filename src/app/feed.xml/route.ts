import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import { marked } from 'marked'
import { getAllPostsMeta } from '@/lib/mdx'
import { resolveAssetSrc } from '@/utils/asset'
import { absoluteUrl, SITE_AUTHOR, SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from '@/lib/site'

export const dynamic = 'force-static'

const postsDirectory = path.join(process.cwd(), 'posts')

const ESCAPES: Record<string, string> = {
  '<': '&lt;',
  '>': '&gt;',
  '&': '&amp;',
  "'": '&apos;',
  '"': '&quot;',
}

const escapeXml = (value: string) => value.replace(/[<>&'"]/g, char => ESCAPES[char])

/** CDATA 里的 `]]>` 必须拆开，否则整个文档结构会被撑破 */
const cdata = (value: string) => `<![CDATA[${value.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`

const readBody = (slug: string) => {
  for (const ext of ['.md', '.mdx']) {
    const file = path.join(postsDirectory, `${slug}${ext}`)
    if (fs.existsSync(file)) return matter(fs.readFileSync(file, 'utf8')).content
  }
  return ''
}

/**
 * 把正文转成阅读器能直接渲染的 HTML。
 *
 * - 相对图片（`a.png` / `文章名/a.png`）在 feed 里没有「当前目录」可参照，先解析成绝对地址；
 * - 同步脚本把部分 `<img>` 改写成了 `<Image>` 组件，这里换个标签直接落地；
 * - 视频 / 播放器 / 内嵌页面在阅读器里只是空白，丢掉标签本身（里面的文字保留）。
 */
const renderBody = (markdown: string, slug: string) => {
  const prepared = markdown
    .replace(/(!\[[^\]]*\]\(\s*)(<?)([^)\s>]+)/g, (whole, head: string, bracket: string, src: string) => {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src)) return whole
      const resolved = resolveAssetSrc(src, slug)
      return resolved ? `${head}${bracket}${absoluteUrl(resolved)}` : whole
    })
    .replace(/<Image\b[^>]*?\bsrc=["']([^"']+)["'][^>]*?\/?>/gi, (_, src: string) => {
      const resolved = resolveAssetSrc(src, slug)
      return resolved ? `<p><img src="${absoluteUrl(resolved)}" alt="" /></p>` : ''
    })
    .replace(/<\/?(?:Video|Source|DPlayer|Iframe)\b[^>]*>/gi, '')

  return marked.parse(prepared, { async: false, gfm: true, breaks: false }) as string
}

/** 只给最近这么多篇附全文：246 篇全带正文会把 feed 撑到 1MB+，订阅者其实只看新的 */
const FULL_CONTENT_LIMIT = 30

export async function GET() {
  const metas = await getAllPostsMeta()

  const items = metas
    .map((meta, index) => {
      const url = absoluteUrl(`/post/${meta.id}`)
      const body =
        index < FULL_CONTENT_LIMIT
          ? `\n      <content:encoded>${cdata(renderBody(readBody(meta.slug), meta.slug))}</content:encoded>`
          : ''
      return `    <item>
      <title>${escapeXml(meta.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${meta.date.toUTCString()}</pubDate>
      <description>${escapeXml(meta.desc)}</description>
${meta.tags.map(tag => `      <category>${escapeXml(tag)}</category>`).join('\n')}${body}
    </item>`
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escapeXml(SITE_TITLE)}</title>
    <link>${absoluteUrl('/')}</link>
    <description>${escapeXml(SITE_DESCRIPTION)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${(metas[0]?.date ?? new Date()).toUTCString()}</lastBuildDate>
    <atom:link href="${absoluteUrl('/feed.xml')}" rel="self" type="application/rss+xml" />
    <dc:creator>${escapeXml(SITE_AUTHOR)}</dc:creator>
    <image>
      <url>${SITE_URL}/favicon.ico</url>
      <title>${escapeXml(SITE_TITLE)}</title>
      <link>${absoluteUrl('/')}</link>
    </image>
${items}
  </channel>
</rss>`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  })
}
