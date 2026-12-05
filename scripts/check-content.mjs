#!/usr/bin/env node
/**
 * 内容体检。只读，不写任何文件。
 *
 *   node scripts/check-content.mjs
 *
 * 检查项：
 *   error  frontmatter 缺 title / date 解析不了
 *   error  本地图片 / 视频引用在磁盘上找不到（线上就是破图）
 *   error  两篇文章标题完全相同（列表里会分不清）
 *   warn   缺 desc / tags / 二级标题
 *   warn   仅大小写不同的标签（会被拆成两个页面，macOS 上产物文件还会互相覆盖）
 *
 * 引用解析规则与 src/utils/asset.ts 的 resolveAssetSrc 保持一致：
 * 相对路径以「文章 slug 目录」为根，落在 public/images/<slug>/ 下；
 * 以 / 开头的按 public/ 下的绝对路径校验。
 */
import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'

const ROOT = process.cwd()
const POSTS_DIR = path.join(ROOT, 'posts')
const PUBLIC_DIR = path.join(ROOT, 'public')
const IMAGES_DIR = path.join(PUBLIC_DIR, 'images')

const errors = []
const warnings = []

const rel = (file) => path.relative(ROOT, file)
const addError = (file, message) => errors.push(`${rel(file)}: ${message}`)
const addWarn = (file, message) => warnings.push(`${rel(file)}: ${message}`)

/** 去掉围栏代码块和行内代码：里面的 `![](x)`、`${icon}` 都是示例，不是真引用 */
const stripCode = (source) =>
  source
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]*`/g, '')

const decode = (value) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

const REF_PATTERNS = [
  /!\[[^\]]*\]\(\s*([^)\s]+)/g, // ![alt](a.png)
  /<(?:img|Image|Video|Source)\b[^>]*?\bsrc=["']([^"']+)["']/gi,
  /<DPlayer\b[^>]*?\burl=["']([^"']+)["']/gi,
]

const collectRefs = (body) => {
  const refs = []
  const text = stripCode(body)
  for (const pattern of REF_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      refs.push(match[1])
    }
  }
  return refs
}

const existsFor = (slug, ref) => {
  const clean = decode(ref).replace(/^\.\//, '').split(/[?#]/)[0]

  // 站外链接、锚点、protocol-relative：不校验
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(clean)) {
    if (clean.startsWith('/')) {
      return fs.existsSync(path.join(PUBLIC_DIR, clean))
    }
    return true
  }

  return (
    fs.existsSync(path.join(IMAGES_DIR, slug, clean)) ||
    fs.existsSync(path.join(IMAGES_DIR, clean)) ||
    fs.existsSync(path.join(PUBLIC_DIR, clean))
  )
}

const files = fs
  .readdirSync(POSTS_DIR)
  .filter((file) => /\.mdx?$/i.test(file))
  .sort()

const titles = new Map()
/** 标签 -> 用过它的文章，用来发现仅大小写不同的重复标签 */
const tagUsage = new Map()
let refCount = 0
/** 正文里指向其他文章的链接（Markdown 或 <a href>），只做汇总，不逐篇刷屏 */
const INTERNAL_LINK = /\]\(\s*\/post\/|href=["']\/post\//
const postsWithoutInternalLink = []

for (const file of files) {
  const full = path.join(POSTS_DIR, file)
  const slug = file.replace(/\.mdx?$/i, '')
  const raw = fs.readFileSync(full, 'utf8')
  const { data, content } = matter(raw)

  const title = typeof data.title === 'string' ? data.title.trim() : ''
  if (!title) addError(full, '缺少 title')
  else if (titles.has(title)) addError(full, `标题与 ${titles.get(title)} 重复：${title}`)
  else titles.set(title, file)

  if (!data.date) addError(full, '缺少 date')
  else if (Number.isNaN(new Date(data.date).getTime())) addError(full, `date 无法解析：${data.date}`)

  if (!content.trim()) addError(full, '正文为空')
  if (!data.desc) addWarn(full, '缺少 desc（列表页与分享卡片会没有摘要）')

  const tags = Array.isArray(data.tags) ? data.tags : data.tags ? [data.tags] : []
  if (tags.length === 0) addWarn(full, '缺少 tags')
  for (const raw of tags) {
    const name = String(raw).trim()
    if (!name) continue
    if (!tagUsage.has(name)) tagUsage.set(name, new Set())
    tagUsage.get(name).add(file)
  }
  // 短文本来就没有分节，只有正文够长时「没有二级标题」才值得提醒（右侧目录会是空的）
  if (content.length > 1200 && !/^##\s/m.test(content)) {
    addWarn(full, '没有二级标题（文章页右侧目录会是空的）')
  }

  for (const ref of collectRefs(content)) {
    refCount += 1
    if (!existsFor(slug, ref)) addError(full, `引用的资源不存在：${ref}`)
  }

  // 内链是阅读深度和 SEO 都吃的便宜杠杆：只汇总数量，逐篇列出会刷屏
  if (!INTERNAL_LINK.test(content)) postsWithoutInternalLink.push(file)
}

const caseGroups = new Map()
for (const name of tagUsage.keys()) {
  const key = name.toLowerCase()
  if (!caseGroups.has(key)) caseGroups.set(key, [])
  caseGroups.get(key).push(name)
}
for (const group of caseGroups.values()) {
  if (group.length < 2) continue
  const detail = group.map((name) => `${name}(${tagUsage.get(name).size} 篇)`).join(' / ')
  warnings.push(`标签仅大小写不同，应合并成同一个：${detail}`)
}

const print = (label, list) => {
  if (list.length === 0) return
  console.log(`\n${label}（${list.length}）`)
  for (const item of list) console.log(`  ${item}`)
}

console.log(`[check] ${files.length} 篇文章，${refCount} 处本地资源引用`)
if (postsWithoutInternalLink.length > 0) {
  console.log(
    `[check] ${postsWithoutInternalLink.length}/${files.length} 篇没有指向其他文章的站内链接，可在正文里互相引用`
  )
}

// 资源目录里没人引用的文件（只在 --unused 时列出，避免刷屏）
if (process.argv.includes('--unused')) {
  const used = new Set()
  for (const file of files) {
    const slug = file.replace(/\.mdx?$/i, '')
    for (const ref of collectRefs(matter(fs.readFileSync(path.join(POSTS_DIR, file), 'utf8')).content)) {
      const clean = decode(ref).replace(/^\.\//, '')
      used.add(path.join(IMAGES_DIR, slug, clean))
      used.add(path.join(IMAGES_DIR, clean))
    }
  }
  const unused = []
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const p = path.join(dir, entry.name)
      return entry.isDirectory() ? walk(p) : [p]
    })
  for (const file of walk(IMAGES_DIR)) {
    // 分档产物（a.960.webp）是 scripts/optimize-assets.mjs 生成的，正文不会直接引用
    if (/\.\d+\.webp$/i.test(file)) continue
    if (!used.has(file)) unused.push(rel(file))
  }
  print('未被引用', unused)
}

print('错误', errors)
print('警告', warnings)

if (errors.length > 0) {
  console.log(`\n[check] 未通过：${errors.length} 个错误`)
  process.exit(1)
}
console.log('\n[check] 通过（警告不影响构建）')
