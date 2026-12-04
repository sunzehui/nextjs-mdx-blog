import { ReadTimeResults } from "reading-time"

export interface PostMeta {
  title: string
  /** 用于展示的日历日期（UTC 零点，不受构建机器时区影响） */
  date: Date
  /** 用于排序的完整时间戳 */
  timestamp: number
  desc: string
  slug: string
  id: string
  tags: string[]
  readingTime: ReadTimeResults
}

export interface PostDetail {
  mdxSource: string
  meta: PostMeta
}
