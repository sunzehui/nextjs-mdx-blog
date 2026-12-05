import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import readingTime from 'reading-time'
import crc32 from 'crc/crc32'
import { bundleMDX } from 'mdx-bundler'
import remarkMath from 'remark-math'
import remarkGfm from 'remark-gfm'
import rehypeKatex from 'rehype-katex'
import rehypePrismPlus from 'rehype-prism-plus'
import rehypeSlug from 'rehype-slug'
import rehypeAutolinkHeadings from 'rehype-autolink-headings'
import { cache } from 'react'
import { PostDetail, PostMeta } from '@/types/post'
import { resolveAssetSrc } from '@/utils/asset'

const root = process.cwd()
const postsDirectory = path.join(root, 'posts')
const SUPPORTED_EXT = /\.(md|mdx)$/i
/** frontmatter 里写的日历日期（形如 2023-07-24），优先于 YAML 解析出的时间点 */
const DATE_LITERAL = /^date\s*:\s*['"]?(\d{4}-\d{1,2}-\d{1,2})/m
/** 文章头部的 YAML 区块，只在这里面找 date，避免命中正文里的同名行 */
const FRONTMATTER_BLOCK = /^---\r?\n([\s\S]*?)\r?\n---/

const isSupportPost = (file: string) => SUPPORTED_EXT.test(file)
const slugOf = (file: string) => file.replace(SUPPORTED_EXT, '')
/** 保持历史 URL 不变：id 由文件名的 crc32 决定 */
export const idOf = (slug: string) => crc32(slug).toString(16)

const listPostFiles = () => fs.readdirSync(postsDirectory).filter(isSupportPost)

const toCalendarDate = (value: unknown): Date | null => {
  // YAML 会把 date 解析成 Date，此时必须用 ISO 串，toString() 的本地格式匹配不到
  const text = value instanceof Date ? value.toISOString() : String(value ?? '')
  const matched = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text)
  if (!matched) return null

  const [, year, month, day] = matched
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  return Number.isNaN(date.getTime()) ? null : date
}

const toStringArray = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.map(String).filter(Boolean)
  if (typeof value === 'string' && value.trim()) return [value.trim()]
  return []
}

/** 压成纯文本，只用来判断摘要和正文开头是不是同一段话 */
const toPlainText = (text: string) =>
  text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/[#>*`_\-[\]()]/g, ' ')
    .replace(/\s+/g, '')

/**
 * 只读取 frontmatter 和正文字数，不做 MDX 编译。
 * 「读 meta」和「渲染正文」是两条路径，列表页不应该触发 esbuild。
 */
const readPostMeta = (file: string): PostMeta => {
  const raw = fs.readFileSync(path.join(postsDirectory, file), 'utf8')
  const { data, content } = matter(raw)
  const slug = slugOf(file)

  const title = typeof data.title === 'string' ? data.title.trim() : ''
  if (!title) throw new Error(`[blog] 文章 ${file} 缺少 title 字段`)

  // 以作者写下的日期为准：YAML 会把「无时区的时间」当 UTC，直接展示可能整体偏移一天
  const dateLiteral = DATE_LITERAL.exec(FRONTMATTER_BLOCK.exec(raw)?.[1] ?? '')?.[1]
  const date = toCalendarDate(dateLiteral ?? data.date)
  if (!date) throw new Error(`[blog] 文章 ${file} 的 date 无法解析`)

  const desc = typeof data.desc === 'string' ? data.desc : ''
  // hexo 的摘要是正文开头那一段，正文里同样有，文章页再渲染一遍就重复了
  const descHead = toPlainText(desc.replace(/…$/, '')).slice(0, 20)

  return {
    title,
    date,
    timestamp: data.date instanceof Date ? data.date.getTime() : date.getTime(),
    desc,
    descInBody: descHead.length >= 12 && toPlainText(content).startsWith(descHead),
    slug,
    id: idOf(slug),
    tags: toStringArray(data.tags),
    readingTime: readingTime(content),
    hidden: data.hidden === true,
    math: data.math === true || data.mathjax === true,
  }
}

let allMetaCache: PostMeta[] | null = null

/**
 * 含 hidden 在内的全量 meta。构建期内容不变，生产环境缓存；
 * 开发模式下每次重新读取，避免新增文章后必须重启 dev server。
 */
const getAllMetas = async (): Promise<PostMeta[]> => {
  if (allMetaCache) return allMetaCache

  const metas = listPostFiles()
    .map(readPostMeta)
    .sort((a, b) => b.timestamp - a.timestamp || a.slug.localeCompare(b.slug))

  if (process.env.NODE_ENV === 'production') allMetaCache = metas
  return metas
}

/** 对外只暴露"可见"的文章：列表、归档、标签云、sitemap、feed 都走这里 */
export const getAllPostsMeta = async (): Promise<PostMeta[]> => {
  const metas = await getAllMetas()
  return metas.some(meta => meta.hidden) ? metas.filter(meta => !meta.hidden) : metas
}

/** 正文里第一张图的写法：Markdown 语法，或同步脚本改写的 <Image>/<img> */
const COVER_PATTERNS = [
  /!\[[^\]]*\]\(\s*<?([^)\s>]+)/,
  /<(?:img|Image)\b[^>]*?\bsrc=["']([^"']+)["']/i,
]

/**
 * 找正文第一张图，给文章页当 LCP 提示用（跳过懒加载 + 提高优先级）。
 * 只认站内 /images 下的图：外链图不在尺寸表里，也不该替别人的域名抢带宽。
 */
const findCover = (content: string, slug: string): string | undefined => {
  // 代码块里的 `![](a.png)` 只是示例，不算正文配图
  const body = content.replace(/```[\s\S]*?```/g, '')
  for (const pattern of COVER_PATTERNS) {
    const matched = pattern.exec(body)
    if (!matched) continue
    const src = resolveAssetSrc(matched[1], slug)
    if (src?.startsWith('/images/')) return src
  }
  return undefined
}

export const getPostBySlug = cache(async (slug: string): Promise<PostDetail> => {
  const file = listPostFiles().find(item => slugOf(item) === slug)
  if (!file) throw new Error(`[blog] 找不到文章 ${slug}`)

  const meta = (await getAllMetas()).find(item => item.slug === slug)
  if (!meta) throw new Error(`[blog] 找不到文章 ${slug}`)

  const fileContent = fs.readFileSync(path.join(postsDirectory, file), { encoding: 'utf8' })

  const { code, frontmatter } = await bundleMDX({
    source: fileContent,
    // mdx-bundler 解析相对路径的基准目录
    cwd: path.join(root, 'src'),
    mdxOptions(options) {
      // mdx-bundler 依赖 unified 10，而部分插件（rehype-slug / autolink-headings）
      // 是按 unified 11 发布的类型，运行时等价、类型不兼容，这里统一放开
      options.remarkPlugins = [
        ...(options.remarkPlugins ?? []),
        // 只在声明了 math 的文章里开公式：否则正文里成对的 `$`（PHP 变量、价格）
        // 会被整段吞成数学模式，KaTeX 还会报一堆 Unicode 警告
        ...(meta.math ? [remarkMath] : []),
        remarkGfm,
      ] as typeof options.remarkPlugins
      options.rehypePlugins = [
        ...(options.rehypePlugins ?? []),
        // strict: false —— 正文里 `\\` 换行、混排中文的写法在老文章里很常见，
        // 默认的 'warn' 会在构建时刷出上百行 KaTeX 警告，淹没真正的错误
        [rehypeKatex, { strict: false }],
        [rehypePrismPlus, { ignoreMissing: true }],
        rehypeSlug,
        [
          rehypeAutolinkHeadings,
          {
            // 把标题文字包进锚点，样式由 .markdown-body .anchor 控制
            behavior: 'wrap',
            properties: {
              className: ['anchor'],
              ariaLabel: '本文锚点链接',
            },
          },
        ],
      ] as typeof options.rehypePlugins
      return options
    },
    esbuildOptions: (options) => {
      options.loader = {
        ...options.loader,
        '.js': 'jsx',
      }
      return options
    },
  })

  return {
    // frontmatter 里的额外字段（如 cover）透传，但以规范化后的 meta 为准
    meta: { ...(frontmatter as Partial<PostMeta>), ...meta },
    mdxSource: code,
    cover: findCover(fileContent, meta.slug),
  } as PostDetail
})

export const getPost = cache(async (id: string): Promise<PostDetail> => {
  // 直链可以访问 hidden 文章，所以这里查全量
  const metas = await getAllMetas()
  // 兼容旧版博客的 .html 后缀
  const meta = metas.find(item => item.id === id.replace(/\.html$/, ''))
  if (!meta) throw new Error('not found')
  return getPostBySlug(meta.slug)
})

/** 给 generateStaticParams 用：直接返回站内实际使用的 /post/<id> */
export const getPostIds = async () => {
  const metas = await getAllPostsMeta()
  return metas.map(meta => meta.id)
}
