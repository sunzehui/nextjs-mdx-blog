import { MetadataRoute } from 'next'
import { getAllPostsMeta } from '@/lib/mdx'
import { getTags } from '@/app/feed/post'
import { absoluteUrl } from '@/lib/site'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [metas, tags] = await Promise.all([getAllPostsMeta(), getTags()])
  // metas 已按时间倒序
  const newest = metas[0]?.date ?? new Date()

  // 以前这里写的是 new Date()，每次部署都告诉爬虫全站刚改过，等于没有信号；
  // 列表类页面真正的内容日期就是最新一篇文章的日期。
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl('/'), lastModified: newest },
    { url: absoluteUrl('/post'), lastModified: newest },
    { url: absoluteUrl('/archives'), lastModified: newest },
    { url: absoluteUrl('/tags'), lastModified: newest },
    // 关于 / 友链是手写的静态内容，没有可靠的修改时间，干脆不声明
    { url: absoluteUrl('/links') },
    { url: absoluteUrl('/about') },
  ]

  const postRoutes: MetadataRoute.Sitemap = metas.map((meta) => ({
    url: absoluteUrl(`/post/${meta.id}`),
    lastModified: meta.date,
  }))

  // 标签页的日期取该标签下最新的一篇，而不是构建时间
  const tagLatest = new Map<string, Date>()
  for (const meta of metas) {
    for (const tag of meta.tags) {
      const current = tagLatest.get(tag)
      if (!current || meta.date > current) tagLatest.set(tag, meta.date)
    }
  }

  const tagRoutes: MetadataRoute.Sitemap = tags.map((tag) => ({
    url: absoluteUrl(`/tags/${encodeURIComponent(tag.name)}`),
    lastModified: tagLatest.get(tag.name) ?? newest,
  }))

  return [...staticRoutes, ...postRoutes, ...tagRoutes]
}
