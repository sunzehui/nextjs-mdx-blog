import { getPost, getPostIds } from '@/lib/mdx';
import { notFound } from 'next/navigation'
import { MDXLayoutRenderer } from '@/components/layout/mdx-renderer';
import { Metadata } from 'next'
import { absoluteUrl, SITE_AUTHOR, SITE_NAME } from '@/lib/site';
import { isoDate } from '@/utils/time';

interface PageParams {
  id: string
}

interface PageProps {
  // Next 15+ 起动态路由参数为 Promise
  params: Promise<PageParams>
}

/** 兼容旧版博客的 .html 后缀 */
const normalizeId = (id: string) => (id.endsWith('.html') ? id.slice(0, -5) : id)

export async function generateStaticParams() {
  const ids = await getPostIds()
  return ids.map(id => ({ id }))
}

export async function generateMetadata(
  { params }: PageProps
): Promise<Metadata> {
  const { id } = await params

  try {
    const { meta } = await getPost(normalizeId(id))
    const url = absoluteUrl(`/post/${meta.id}`)
    const description = meta.desc || undefined

    return {
      title: meta.title,
      description,
      keywords: meta.tags,
      authors: [{ name: SITE_AUTHOR }],
      alternates: { canonical: url },
      openGraph: {
        type: 'article',
        title: meta.title,
        description,
        url,
        siteName: SITE_NAME,
        locale: 'zh_CN',
        publishedTime: isoDate(meta.date),
        tags: meta.tags,
      },
      twitter: {
        card: 'summary',
        title: meta.title,
        description,
      },
    }
  } catch (e) {
    return {
      title: '文章不存在',
      description: 'not found'
    }
  }
}

export default async function PagePostDetail({ params }: PageProps) {
  const { id } = await params
  const postPayload = await getPost(normalizeId(id)).catch(() => notFound())
  const { meta, mdxSource } = postPayload

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: meta.title,
    description: meta.desc || undefined,
    keywords: meta.tags.join(','),
    datePublished: isoDate(meta.date),
    dateModified: isoDate(meta.date),
    author: { '@type': 'Person', name: SITE_AUTHOR },
    publisher: { '@type': 'Person', name: SITE_AUTHOR },
    mainEntityOfPage: absoluteUrl(`/post/${meta.id}`),
  }

  return (
    <div className="w-full break-words whitespace-normal markdown-body">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <MDXLayoutRenderer mdxSource={mdxSource} base={meta.slug} />
    </div>
  )
}
