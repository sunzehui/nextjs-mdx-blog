import { cache } from 'react'
import { getAllPostsMeta } from '@/lib/mdx'
import { PostMeta } from '@/types/post'
import { Tag } from '@/types/tag'

export const DEFAULT_PAGE_SIZE = 10
const MAX_PAGE_SIZE = 50

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

/**
 * 全站文章（可按标签筛选），同一请求内只读取一次。
 * 参数用基础类型而不是对象，react cache 靠 Object.is 比较参数，传对象会一直 miss。
 */
export const getList = cache(async (tag?: string): Promise<PostMeta[]> => {
  const metas = await getAllPostsMeta()
  return tag ? metas.filter(meta => meta.tags.includes(tag)) : metas
})

export interface Pagination {
  /** 当前页（已被夹取到合法区间） */
  page: number
  pageCount: number
  pageSize: number
  /** 文章总数 */
  postCount: number
}

export interface QueryPostsResult {
  posts: PostMeta[]
  pagination: Pagination
}

export const getListWithPagination = async ({
  page = 1,
  size = DEFAULT_PAGE_SIZE,
}: {
  page?: number
  size?: number
} = {}): Promise<QueryPostsResult> => {
  const allPosts = await getList()
  const pageSize = Number.isFinite(size)
    ? clamp(Math.trunc(size), 1, MAX_PAGE_SIZE)
    : DEFAULT_PAGE_SIZE
  const postCount = allPosts.length
  const pageCount = Math.max(1, Math.ceil(postCount / pageSize))
  const currentPage = Number.isFinite(page) ? clamp(Math.trunc(page), 1, pageCount) : 1

  const start = (currentPage - 1) * pageSize

  return {
    posts: allPosts.slice(start, start + pageSize),
    pagination: { page: currentPage, pageCount, pageSize, postCount },
  }
}

export interface Archives {
  [year: string]: PostMeta[]
}

export const getArchives = cache(async (): Promise<Archives> => {
  const metas = await getAllPostsMeta()

  return metas.reduce<Archives>((acc, post) => {
    const year = String(post.date.getUTCFullYear())
    ;(acc[year] ??= []).push(post)
    return acc
  }, {})
})

/**
 * 把路由里的标签参数还原成 frontmatter 里真实存在的标签名。
 *
 * 预渲染（generateStaticParams）阶段 Next 传给页面的是 percent-encoded 的字符串：
 * `/tags/算法` 拿到的 params.tag 是 `%E7%AE%97%E6%B3%95`，直接拿去比对 meta.tags
 * 永远匹配不到，中文标签页因此会在构建期被判成 404 并静态缓存下来。
 * 运行时拿到的则是解码后的原文，所以两种形态都要认。
 */
export const resolveTag = (raw: string, tags: Tag[]): string | null =>
  tags.find((tag) => tag.name === raw)?.name ??
  tags.find((tag) => encodeURIComponent(tag.name) === raw)?.name ??
  null

export const getTags = cache(async (): Promise<Tag[]> => {
  const metas = await getAllPostsMeta()
  const counter = new Map<string, number>()

  for (const meta of metas) {
    for (const tag of meta.tags) {
      counter.set(tag, (counter.get(tag) ?? 0) + 1)
    }
  }

  return [...counter.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
})
