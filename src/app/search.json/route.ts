import { getSearchIndex } from '@/lib/search-index'

/** 索引随文章一起在构建期生成，运行时不读文件 */
export const dynamic = 'force-static'

/**
 * 站内搜索索引：标题 / 摘要 / 标签 / 二三级标题 / 正文纯文本。
 * 246 篇约 21 万字，原始 JSON 约 520KB、gzip 后约 210KB，
 * 只有第一次打开搜索框时才拉，之后在模块作用域里缓存。
 */
export async function GET() {
  const index = await getSearchIndex()

  return new Response(JSON.stringify(index), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
    },
  })
}
