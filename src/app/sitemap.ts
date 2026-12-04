import { MetadataRoute } from 'next'
import { getAllPostsMeta } from '@/lib/mdx'
import { getTags } from '@/app/feed/post'
import { absoluteUrl } from '@/lib/site'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [metas, tags] = await Promise.all([getAllPostsMeta(), getTags()])
  const now = new Date()

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl('/'), lastModified: now },
    { url: absoluteUrl('/post'), lastModified: now },
    { url: absoluteUrl('/archives'), lastModified: now },
    { url: absoluteUrl('/tags'), lastModified: now },
    { url: absoluteUrl('/links'), lastModified: now },
    { url: absoluteUrl('/about'), lastModified: now },
  ]

  const postRoutes: MetadataRoute.Sitemap = metas.map((meta) => ({
    url: absoluteUrl(`/post/${meta.id}`),
    lastModified: meta.date,
  }))

  const tagRoutes: MetadataRoute.Sitemap = tags.map((tag) => ({
    url: absoluteUrl(`/tags/${encodeURIComponent(tag.name)}`),
    lastModified: now,
  }))

  return [...staticRoutes, ...postRoutes, ...tagRoutes]
}
