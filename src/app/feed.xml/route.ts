import { getAllPostsMeta } from '@/lib/mdx'
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE } from '@/lib/site'

export const dynamic = 'force-static'

const ESCAPES: Record<string, string> = {
  '<': '&lt;',
  '>': '&gt;',
  '&': '&amp;',
  "'": '&apos;',
  '"': '&quot;',
}

const escapeXml = (value: string) => value.replace(/[<>&'"]/g, char => ESCAPES[char])

export async function GET() {
  const metas = await getAllPostsMeta()

  const items = metas
    .map((meta) => {
      const url = absoluteUrl(`/post/${meta.id}`)
      return `    <item>
      <title>${escapeXml(meta.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${meta.date.toUTCString()}</pubDate>
      <description>${escapeXml(meta.desc)}</description>
${meta.tags.map(tag => `      <category>${escapeXml(tag)}</category>`).join('\n')}
    </item>`
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE_TITLE)}</title>
    <link>${absoluteUrl('/')}</link>
    <description>${escapeXml(SITE_DESCRIPTION)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${(metas[0]?.date ?? new Date()).toUTCString()}</lastBuildDate>
    <atom:link href="${absoluteUrl('/feed.xml')}" rel="self" type="application/rss+xml" />
    <managingEditor>${escapeXml(SITE_NAME)}</managingEditor>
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
