import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import { getAllPostsMeta } from './mdx'
import type { SearchDoc } from './search-rank'

/**
 * 站内搜索索引的构建。只在构建期跑一次（`/search.json` 是静态产物），
 * 所以这里可以放心地做逐行正则，不必考虑运行时开销。
 */

const POSTS_DIR = path.join(process.cwd(), 'posts')
const POST_EXT = /\.(md|mdx)$/i

const FENCED_CODE = [/```[\s\S]*?```/g, /~~~[\s\S]*?~~~/g] as const
const FENCE = /(?:```|~~~)[^\n]*\n([\s\S]*?)(?:```|~~~)/g

const stripFencedCode = (source: string) => FENCED_CODE.reduce((acc, pattern) => acc.replace(pattern, ' '), source)

/** 围栏代码块里的内容（不含围栏行），只给「几乎没有正文」的纯代码文章兜底用 */
const extractFencedCode = (source: string): string => {
  const chunks: string[] = []
  for (const match of source.matchAll(FENCE)) chunks.push(match[1])
  return chunks.join(' ')
}

const ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
}

/**
 * 正文短于这个长度时，认为文章本身就是一个代码片段，把围栏代码也收进索引。
 * 不这么做的话「JavaScript去除对象中的假值」这类几百字节的纯代码文章，
 * 去掉代码块之后正文是空的，除了标题以外一个字都搜不到。
 */
const MIN_PROSE_CHARS = 200

/**
 * 压成可检索的纯文本。
 *
 * 只去掉围栏代码块，行内代码（`useEffect`）反向保留——技术文章里 API 名大多写在
 * 行内代码里，去掉的话「搜 API 名搜不到」这个核心场景就废了。围栏代码块体积大、
 * 噪声多（缩进、括号、大段样板），把它们算进来索引会膨胀到三倍以上。
 */
const clean = (source: string): string =>
  stripFencedCode(source)
    .replace(/<!--[\s\S]*?-->/g, ' ')
    // 实体先还原再删标签：`&lt;canvas&gt;` 若是放到最后还原，删过的标签又回来了
    .replace(/&(?:nbsp|amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity] ?? ' ')
    // 引用式链接的定义行 `[id]: https://...` 只剩 URL，没有检索价值
    .replace(/^\s*\[[^\]]+\]:\s*\S+.*$/gm, ' ')
    // 图片整个丢掉，链接只留文字
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    // 老文章里 `[标题]((url))` 这类残缺链接上一步清不干净，这里去掉 URL 和残渣
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\]\(|\)\s*\]|\]\)/g, ' ')
    .replace(/<\/?[A-Za-z][^>]*>/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, ' ')
    .replace(/^\s*\d+[.)]\s+/gm, ' ')
    // 表格分隔行 `| --- | :---: |` 和水平分割线
    .replace(/^\s*\|?[\s:|-]+\|[\s:|-]*$/gm, ' ')
    .replace(/^[-=*_]{3,}\s*$/gm, ' ')
    // 强调符、表格竖线、行内代码的反引号都去掉，文字本身留着
    .replace(/[|*_`~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export const toSearchText = (source: string): string => {
  const prose = clean(source)
  if (prose.length >= MIN_PROSE_CHARS) return prose

  const code = extractFencedCode(source)
    .replace(/\/\/[^\n]*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  return [prose, code].filter(Boolean).join(' ')
}

/** 标题行里的行内标记要单独清一遍，否则索引里会出现 `## **标题**` 这种脏串 */
const cleanHeading = (raw: string): string =>
  raw
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<\/?[A-Za-z][^>]*>/g, ' ')
    .replace(/[*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * 提取二三级标题，拼成一行。
 * 标题是读者最可能的检索入口（「虚拟列表」「防抖」这类小节名），
 * 单独存一份既能加权，也能直接当命中片段展示。
 */
const collectHeadings = (source: string): string => {
  const body = stripFencedCode(source)
  const headings: string[] = []

  for (const match of body.matchAll(/^#{2,3}\s+(.+)$/gm)) {
    const text = cleanHeading(match[1])
    if (text) headings.push(text)
  }

  return headings.join(' · ')
}

const fileBySlug = (): Map<string, string> => {
  const map = new Map<string, string>()
  for (const file of fs.readdirSync(POSTS_DIR)) {
    if (!POST_EXT.test(file)) continue
    map.set(file.replace(POST_EXT, ''), path.join(POSTS_DIR, file))
  }
  return map
}

let indexCache: SearchDoc[] | null = null

/**
 * 246 篇正文约 21 万字，原始 JSON 约 520KB、gzip 后约 210KB，
 * 与一张普通配图同量级；而且只有第一次打开搜索框时才下载。
 * 如果哪天文章量翻倍，这条注释和 `/search.json` 的体积需要一起复核。
 */
export const getSearchIndex = async (): Promise<SearchDoc[]> => {
  if (indexCache) return indexCache

  const metas = await getAllPostsMeta()
  const files = fileBySlug()

  const docs: SearchDoc[] = []

  for (const meta of metas) {
    const file = files.get(meta.slug)
    if (!file) continue

    const { content } = matter(fs.readFileSync(file, 'utf8'))

    docs.push({
      id: meta.id,
      title: meta.title,
      desc: meta.desc,
      tags: meta.tags,
      headings: collectHeadings(content),
      text: toSearchText(content),
      ts: meta.timestamp,
    })
  }

  // 与 mdx.ts 保持一致：生产环境缓存，开发模式每次重算，改文章后不必重启
  if (process.env.NODE_ENV === 'production') indexCache = docs
  return docs
}
