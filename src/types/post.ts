import { ReadTimeResults } from "reading-time"

export interface PostMeta {
  title: string
  /** 用于展示的日历日期（UTC 零点，不受构建机器时区影响） */
  date: Date
  /** 用于排序的完整时间戳 */
  timestamp: number
  desc: string
  /** 摘要就是正文开头那一段，文章页不必再渲染一次 */
  descInBody: boolean
  slug: string
  id: string
  tags: string[]
  readingTime: ReadTimeResults
  /** 不进入列表 / 归档 / 标签 / sitemap / feed，但仍可通过直链访问 */
  hidden: boolean
  /** 是否启用 remark-math：正文里成对的 `$` 会被当公式，PHP/价格类文章必须关掉 */
  math: boolean
}

export interface PostDetail {
  mdxSource: string
  meta: PostMeta
  /** 正文第一张图（已解析成 public 下的绝对地址），文章页用它给首图开 LCP 提示 */
  cover?: string
}
