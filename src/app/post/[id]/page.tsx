// KaTeX 的样式只服务于文章正文里的公式，挂在这一层而不是根布局，
// 列表 / 归档 / 标签这些没有公式的页面就不用下载它（含 20 多套数学字体声明）
// 用的是 scripts/katex-fonts.mjs 生成的精简版：只挂 woff2，字体直接从 public 出
import '@/assets/styles/katex.css'
import { getPost, getPostIds } from '@/lib/mdx';
import { notFound } from 'next/navigation'
import { MDXLayoutRenderer } from '@/components/layout/mdx-renderer';
import { Metadata } from 'next'
import { absoluteUrl, SITE_AUTHOR, SITE_NAME, SITE_URL } from '@/lib/site';
import { isoDate } from '@/utils/time';
import IMAGE_SIZES from '@/data/image-sizes.json';
import type { ImageSizes } from '@/components/markdown/Image';

/**
 * 只把当前文章用到的图片尺寸发给客户端，用于补 width/height 消除 CLS。
 * 尺寸表在服务端读（scripts/optimize-assets.mjs 生成），不占客户端包体。
 */
const sizesOf = (slug: string): ImageSizes => {
  const prefix = `/images/${slug}/`
  return Object.fromEntries(
    Object.entries(IMAGE_SIZES).filter(([key]) => key.startsWith(prefix))
  ) as ImageSizes
}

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
  const { meta, mdxSource, cover } = postPayload

  const url = absoluteUrl(`/post/${meta.id}`)
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        headline: meta.title,
        description: meta.desc || undefined,
        keywords: meta.tags.join(','),
        datePublished: isoDate(meta.date),
        dateModified: isoDate(meta.date),
        inLanguage: 'zh-Hans',
        author: { '@id': `${SITE_URL}/#person` },
        publisher: { '@id': `${SITE_URL}/#person` },
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntityOfPage: url,
      },
      {
        // 面包屑让搜索结果里的层级更清楚：首页 > 文章 > 当前标题
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首页', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: '文章', item: absoluteUrl('/post') },
          { '@type': 'ListItem', position: 3, name: meta.title, item: url },
        ],
      },
    ],
  }

  return (
    <div className="w-full break-words whitespace-normal markdown-body">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <MDXLayoutRenderer
        mdxSource={mdxSource}
        base={meta.slug}
        sizes={sizesOf(meta.slug)}
        prioritySrc={cover}
      />

    </div>
  )
}
