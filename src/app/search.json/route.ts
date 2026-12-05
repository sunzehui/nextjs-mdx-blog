import { getAllPostsMeta } from '@/lib/mdx'

/** 索引随文章一起在构建期生成，运行时不读文件 */
export const dynamic = 'force-static'

/**
 * 站内搜索索引：只放列表页要显示的几个字段。
 * 247 篇约 60KB，gzip 后 15KB 左右，首次打开搜索框时才拉。
 */
export async function GET() {
  const metas = await getAllPostsMeta()

  const index = metas.map((meta) => ({
    id: meta.id,
    title: meta.title,
    desc: meta.desc,
    tags: meta.tags,
  }))

  return new Response(JSON.stringify(index), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  })
}
