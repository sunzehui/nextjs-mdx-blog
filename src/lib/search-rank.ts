/**
 * 站内搜索的排序与片段提取。
 *
 * 刻意不写 import、不依赖 React：这样既能被客户端组件直接引用，
 * 也能用 `node --experimental-strip-types` 单独跑命中测试（见 README 里的验证命令）。
 */

export interface SearchDoc {
  id: string
  title: string
  desc: string
  tags: string[]
  /** 二三级标题拼成的一行，用 ` · ` 分隔：既能参与匹配，也能直接展示 */
  headings: string
  /** 正文纯文本（已去掉围栏代码块），用来做全文匹配与片段截取 */
  text: string
  /** 发布时间戳，仅用于同分时的排序 */
  ts: number
}

export interface SearchHit {
  doc: SearchDoc
  score: number
  /** 命中位置前后截取的一段正文，没有正文命中时为空串 */
  excerpt: string
  /** 片段来自哪里，用于在 UI 上标注「正文」还是「小节」 */
  excerptLabel: string
}

/** 各字段的权重：标题命中最值钱，正文命中保证「搜得到」但不抢标题的位置 */
const WEIGHT = {
  title: 10,
  tags: 6,
  heading: 5,
  desc: 3,
  text: 2,
}

/** 片段左右各多截多少字 */
const EXCERPT_BEFORE = 28
const EXCERPT_AFTER = 42

/** 正文里同一关键词出现多次时，给一点加分，但封顶避免长文碾压短文 */
const MAX_FREQUENCY_BONUS = 5

export const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * 按空白切词。中文不分词：直接做子串匹配，
 * 输入「响应式」能命中标题里的同一串，输入「响应式 布局」则是「都要命中」。
 */
export const splitTerms = (query: string): string[] =>
  query
    .toLowerCase()
    .split(/\s+/)
    .map((term) => term.trim())
    .filter(Boolean)

const countOf = (haystack: string, needle: string, limit: number): number => {
  let count = 0
  let from = 0
  while (count < limit) {
    const index = haystack.indexOf(needle, from)
    if (index === -1) break
    count += 1
    from = index + needle.length
  }
  return count
}

interface Scored {
  doc: SearchDoc
  score: number
}

/**
 * 给单篇打分。requireAll 为 true 时，任意一个词在所有字段里都找不到就直接丢弃（AND 语义）。
 * 返回 null 表示这篇不参与排序。
 */
const scoreDoc = (doc: SearchDoc, terms: string[], requireAll: boolean): Scored | null => {
  const title = doc.title.toLowerCase()
  const desc = doc.desc.toLowerCase()
  const tags = doc.tags.join(' ').toLowerCase()
  const headings = doc.headings.toLowerCase()
  // 正文同样要小写：索引里存的是原文（保留原大小写给片段展示），
  // 少这一步 `useEffect` 搜不到正文里的 `useEffect`
  const text = doc.text.toLowerCase()

  let score = 0
  let matched = 0

  for (const term of terms) {
    let hit = 0
    if (title.includes(term)) hit += WEIGHT.title
    if (tags.includes(term)) hit += WEIGHT.tags
    if (headings.includes(term)) hit += WEIGHT.heading
    if (desc.includes(term)) hit += WEIGHT.desc

    // 正文单独统计出现次数：只有正文命中时也要能排上来，且相关性靠频次区分
    const frequency = countOf(text, term, MAX_FREQUENCY_BONUS)
    if (frequency > 0) hit += WEIGHT.text + frequency

    if (hit === 0) {
      if (requireAll) return null
      continue
    }
    matched += 1
    score += hit
  }

  if (matched === 0) return null

  // 整句就是标题时（读者直接把标题粘进来）直接顶到第一
  if (title === terms.join(' ')) score += 100

  return { doc, score }
}

/** 从已折叠空白的文本里截一段，尽量在空格处断开，避免片段从半个词开始 */
const sliceAround = (text: string, index: number, length: number): string => {
  let start = Math.max(0, index - EXCERPT_BEFORE)
  let end = Math.min(text.length, index + length + EXCERPT_AFTER)

  // 往前找空格：只在离得足够近时调整，否则中文长句会被砍掉半截
  const spaceBefore = text.lastIndexOf(' ', index)
  if (spaceBefore !== -1 && index - spaceBefore <= 12) start = spaceBefore + 1

  const spaceAfter = text.indexOf(' ', end)
  if (spaceAfter !== -1 && spaceAfter - end <= 12) end = spaceAfter

  const snippet = text.slice(start, end).trim()
  return `${start > 0 ? '…' : ''}${snippet}${end < text.length ? '…' : ''}`
}

/**
 * 命中片段：优先在小节标题里截（信息密度最高），其次正文。
 * 标题命中不放片段——标题本身已经在结果里了。
 */
const excerptOf = (doc: SearchDoc, terms: string[]): { excerpt: string; excerptLabel: string } => {
  const headings = doc.headings.toLowerCase()
  for (const term of terms) {
    const index = headings.indexOf(term)
    if (index === -1) continue
    const start = Math.max(0, index - 12)
    const end = Math.min(headings.length, index + term.length + 18)
    return {
      excerpt: `${start > 0 ? '…' : ''}${doc.headings.slice(start, end).trim()}${end < headings.length ? '…' : ''}`,
      excerptLabel: '小节',
    }
  }

  const text = doc.text.toLowerCase()
  for (const term of terms) {
    const index = text.indexOf(term)
    if (index === -1) continue
    return { excerpt: sliceAround(doc.text, index, term.length), excerptLabel: '正文' }
  }

  return { excerpt: '', excerptLabel: '' }
}

const collect = (docs: SearchDoc[], terms: string[], requireAll: boolean, limit: number): SearchHit[] => {
  const scored: Scored[] = []
  for (const doc of docs) {
    const result = scoreDoc(doc, terms, requireAll)
    if (result) scored.push(result)
  }

  return scored
    .sort((a, b) => b.score - a.score || b.doc.ts - a.doc.ts)
    .slice(0, limit)
    .map(({ doc, score }) => ({ doc, score, ...excerptOf(doc, terms) }))
}

/**
 * 主入口。先按「每个词都要命中」查；一个都没有时退回「命中任意一个」，
 * 否则多打一个词就变成 0 结果，读者会以为搜索坏了。
 */
export const rankSearch = (docs: SearchDoc[], query: string, limit = 12): SearchHit[] => {
  const terms = splitTerms(query)
  if (terms.length === 0) return []

  const strict = collect(docs, terms, true, limit)
  if (strict.length > 0) return strict

  return terms.length > 1 ? collect(docs, terms, false, limit) : []
}

export interface TextPart {
  text: string
  hit: boolean
}

/** 把文本按关键词切成若干段，供 UI 用 <mark> 包住命中部分 */
export const highlight = (text: string, terms: string[]): TextPart[] => {
  if (!text) return []
  if (terms.length === 0) return [{ text, hit: false }]

  // 长词优先，避免「响应式」被短的「响应」抢先切开
  const pattern = [...terms].sort((a, b) => b.length - a.length).map(escapeRegExp).join('|')
  const matcher = new RegExp(pattern, 'gi')

  const parts: TextPart[] = []
  let last = 0

  for (const match of text.matchAll(matcher)) {
    const index = match.index ?? 0
    if (index > last) parts.push({ text: text.slice(last, index), hit: false })
    parts.push({ text: match[0], hit: true })
    last = index + match[0].length
  }

  if (last < text.length) parts.push({ text: text.slice(last), hit: false })
  return parts
}
