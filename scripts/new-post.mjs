#!/usr/bin/env node
/**
 * 新建文章，对标 `hexo new post`：
 *
 *   pnpm new "用 Astro 重写博客"                          # 最常用
 *   pnpm new "标题" -t JavaScript,coding -d "一句话摘要"
 *   pnpm new "标题" --assets --open                      # 顺手建好图片目录并打开编辑器
 *   pnpm new                                             # 不带标题时进入交互模式
 *   pnpm new --help
 *
 * 只做三件事：
 *   1. 生成 posts/<slug>.md，frontmatter 与 src/lib/mdx.ts 的读取逻辑对齐；
 *   2. 可选创建 public/images/<slug>/（正文里写相对路径就走这里）；
 *   3. 打印文章地址 /post/<crc32(slug)>，顺手做几条本地体的检查。
 *
 * 约定见 README「文章约定」：
 *   - 文件名即 slug，slug 决定 URL（crc32），改名等于换链接；
 *   - date 只取日历日期，但仍写成完整时间；
 *   - 标签大小写敏感，语言/框架用专有名词（JavaScript / React），其余小写。
 */
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline/promises'
import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import matter from 'gray-matter'
import crc32 from 'crc/crc32'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const POSTS_DIR = path.join(ROOT, 'posts')
const IMAGES_DIR = path.join(ROOT, 'public', 'images')

const HELP = `
新建文章（类似 hexo new post）

用法
  pnpm new [标题] [选项]

选项
  -t, --tags <a,b>     标签，逗号分隔（中文逗号也行），可重复
  -d, --desc <文本>     摘要，列表页与分享卡片都用它
  -s, --slug <name>    文件名，默认由标题生成
      --date <时间>     发布时间，YYYY-MM-DD 或 "YYYY-MM-DD HH:mm:ss"，默认当前时间
      --hidden         加 hidden: true，不进列表 / 归档 / 标签 / sitemap / feed，直链仍可访问
      --math           加 math: true，正文里的 $...$ 才按 LaTeX 渲染
  -a, --assets         同时创建 public/images/<slug>/
  -o, --open           创建后打开编辑器（$EDITOR，未设置则用系统默认程序）
      --force          标题 / 文件名重复时仍然写入（覆盖已有文件）
  -h, --help           显示这份帮助

示例
  pnpm new "React Server Components 笔记" -t React,coding -d "RSC 的渲染边界在哪"
  pnpm new "图片扫光效果" --assets --open
`

const die = (message) => {
  console.error(`\n[new] ${message}\n`)
  process.exit(1)
}

const pad = (n) => String(n).padStart(2, '0')
const formatDate = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
  `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`

/* ---------------------------------- 参数 ---------------------------------- */

const opts = {
  title: '',
  tags: [],
  desc: '',
  slug: '',
  date: '',
  hidden: false,
  math: false,
  assets: false,
  open: false,
  force: false,
}

const argv = process.argv.slice(2)
const rest = []

for (let i = 0; i < argv.length; i += 1) {
  const arg = argv[i]
  const eq = arg.indexOf('=')
  const flag = arg.startsWith('--') && eq > 2 ? arg.slice(0, eq) : arg
  const inline = arg.startsWith('--') && eq > 2 ? arg.slice(eq + 1) : undefined

  const value = () => {
    if (inline !== undefined) return inline
    const next = argv[i + 1]
    if (next === undefined) die(`${flag} 需要一个值`)
    i += 1
    return next
  }

  switch (flag) {
    case '-h':
    case '--help':
      console.log(HELP.trim())
      process.exit(0)
    case '-t':
    case '--tags':
      opts.tags.push(...value().split(/[,，]/))
      break
    case '-d':
    case '--desc':
      opts.desc = value()
      break
    case '-s':
    case '--slug':
      opts.slug = value()
      break
    case '--date':
      opts.date = value()
      break
    case '--hidden':
      opts.hidden = true
      break
    case '--math':
      opts.math = true
      break
    case '-a':
    case '--assets':
      opts.assets = true
      break
    case '-o':
    case '--open':
      opts.open = true
      break
    case '--force':
      opts.force = true
      break
    default:
      if (arg.startsWith('-')) die(`不认识的选项：${arg}（用 --help 看用法）`)
      rest.push(arg)
  }
}

opts.title = rest.join(' ').trim()

/* -------------------------------- 现有内容 -------------------------------- */

const toArray = (value) => {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean)
  if (typeof value === 'string' && value.trim()) return [value.trim()]
  return []
}

/** 读已有文章：查重标题、统计标签，用来保持标签大小写一致 */
const scanPosts = () => {
  const files = fs.readdirSync(POSTS_DIR).filter((file) => /\.mdx?$/i.test(file))
  const titles = new Map()
  const tagCount = new Map()

  for (const file of files) {
    const { data } = matter(fs.readFileSync(path.join(POSTS_DIR, file), 'utf8'))
    const title = typeof data.title === 'string' ? data.title.trim() : ''
    if (title) titles.set(title, file)
    for (const tag of toArray(data.tags)) tagCount.set(tag, (tagCount.get(tag) ?? 0) + 1)
  }

  // 小写 -> 出现最多的那种写法，用来把 `javascript` 归到 `JavaScript`
  const canonical = new Map()
  for (const [tag, count] of [...tagCount].sort((a, b) => b[1] - a[1])) {
    const key = tag.toLowerCase()
    if (!canonical.has(key)) canonical.set(key, tag)
  }

  return { files, titles, tagCount, canonical }
}

const existing = scanPosts()

/* -------------------------------- 交互模式 -------------------------------- */

const ask = async () => {
  if (!process.stdin.isTTY) die('没有标题，且当前不是终端，无法交互输入。用法：pnpm new "标题"')
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  try {
    console.log('\n新建文章（直接回车跳过可选项）\n')
    while (!opts.title) {
      opts.title = (await rl.question('标题：')).trim()
      if (!opts.title) console.log('  标题不能为空')
    }
    if (opts.tags.length === 0) {
      const answer = (await rl.question('标签（逗号分隔）：')).trim()
      if (answer) opts.tags.push(...answer.split(/[,，]/))
    }
    if (!opts.desc) opts.desc = (await rl.question('摘要：')).trim()
  } catch (error) {
    // Ctrl+C / Ctrl+D：干净退出，别把栈打给用户看
    if (error?.code === 'ABORT_ERR' || error?.name === 'AbortError') {
      console.log('\n[new] 已取消，没有写任何文件')
      process.exit(130)
    }
    throw error
  } finally {
    rl.close()
  }
}

/* --------------------------------- slug ---------------------------------- */

/**
 * 标题 -> 文件名。仓库里的 slug 都不带空格（中文连写或用 `-` 连接），
 * 文件系统不允许的字符一律替换掉，避免建出一个 commit 不进去的名字。
 */
const slugify = (title) =>
  title
    .trim()
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, '-')
    .replace(/\s+/g, '-')
    .split('-')
    .filter(Boolean)
    .join('-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 120)

/* --------------------------------- YAML ---------------------------------- */

/**
 * 尽量写裸标量（和现有文章风格一致），只在会被 YAML 误解析时才加引号：
 * 空串、特殊开头、`冒号+空格`、`空格+井号`、看起来像布尔/数字/日期。
 */
const yamlScalar = (value) => {
  const text = String(value)
  const needsQuote =
    text === '' ||
    /^[\s\-?:,[\]{}#&*!|>'"%@`]/.test(text) ||
    /\s$/.test(text) ||
    /:\s/.test(text) ||
    /\s#/.test(text) ||
    /:$/.test(text) ||
    /^(?:true|false|null|yes|no|on|off|~)$/i.test(text) ||
    /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(text) ||
    /^\d{4}-\d{1,2}-\d{1,2}/.test(text)

  return text === '' ? "''" : needsQuote ? JSON.stringify(text) : text
}

/* --------------------------------- 主流程 --------------------------------- */

const main = async () => {
  if (!opts.title) await ask()

  const title = opts.title.trim()
  if (!title) die('标题不能为空')

  const slug = opts.slug.trim() || slugify(title)
  if (!slug) die('标题里没有可用的文件名字符，请用 --slug 指定')

  const file = path.join(POSTS_DIR, `${slug}.md`)
  const url = `/post/${crc32(slug).toString(16)}`

  // 标题重复会让列表页出现两条一样的文章，check:content 会直接报错
  const dupTitle = existing.titles.get(title)
  if (dupTitle && !opts.force) die(`标题已存在：${dupTitle}（要覆盖就加 --force）`)
  if (fs.existsSync(file) && !opts.force) die(`文件已存在：posts/${slug}.md（要覆盖就加 --force）`)

  // 标签：去掉空白、去重；大小写不一致时归到现有的写法上
  const notes = []
  const tags = []
  for (const raw of opts.tags) {
    const tag = raw.trim()
    if (!tag) continue
    const canonical = existing.canonical.get(tag.toLowerCase())
    const name = canonical ?? tag
    if (canonical && canonical !== tag) notes.push(`标签 ${tag} 已归一为 ${canonical}`)
    if (!tags.includes(name)) tags.push(name)
  }

  const newTags = tags.filter((tag) => !existing.canonical.has(tag.toLowerCase()))

  // date：只写日历日期也能用，但补全成时间便于以后排序
  let date = formatDate(new Date())
  if (opts.date) {
    const matched = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/.exec(
      opts.date.trim()
    )
    if (!matched) die(`--date 只支持 YYYY-MM-DD 或 "YYYY-MM-DD HH:mm:ss"，收到：${opts.date}`)
    const [, y, mo, d, h = '0', mi = '0', s = '0'] = matched
    const parsed = new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s))
    if (
      Number.isNaN(parsed.getTime()) ||
      parsed.getMonth() !== Number(mo) - 1 ||
      parsed.getDate() !== Number(d)
    ) {
      die(`--date 不是一个合法日期：${opts.date}`)
    }
    date = formatDate(parsed)
  }

  const frontmatter = [
    '---',
    `title: ${yamlScalar(title)}`,
    `date: ${date}`,
    `desc: ${yamlScalar(opts.desc)}`,
    tags.length > 0
      ? `tags:\n${tags.map((tag) => `  - ${yamlScalar(tag)}`).join('\n')}`
      : 'tags: []',
    ...(opts.hidden ? ['hidden: true'] : []),
    ...(opts.math ? ['math: true'] : []),
    '---',
  ]

  const body = '{/* 正文从这里开始，这行注释可以直接删掉 */}\n'

  if (!fs.existsSync(POSTS_DIR)) fs.mkdirSync(POSTS_DIR, { recursive: true })
  fs.writeFileSync(file, `${frontmatter.join('\n')}\n\n${body}`, 'utf8')

  if (opts.assets) {
    const dir = path.join(IMAGES_DIR, slug)
    fs.mkdirSync(dir, { recursive: true })
  }

  /* -------------------------------- 输出 -------------------------------- */

  console.log('')
  console.log(`[new] 已创建  posts/${slug}.md`)
  console.log(`[new] 文章地址 ${url}`)
  console.log(`[new] 发布时间 ${date}`)
  if (tags.length > 0) console.log(`[new] 标签    ${tags.join(' / ')}`)
  if (opts.assets) console.log(`[new] 图片目录 public/images/${slug}/  正文写相对路径即可`)
  for (const note of notes) console.log(`[new] ${note}`)
  if (newTags.length > 0) {
    console.log(`[new] 新标签 ${newTags.join(' / ')} 不在现有标签里，先看能不能挂到已有标签上`)
  }
  if (!opts.desc) console.log('[new] 没写摘要（desc），列表页与分享卡片会没有摘要')
  console.log('')
  console.log('[new] 下一步：pnpm dev 预览，写完跑 pnpm check:content')

  if (opts.open) {
    const editor = process.env.VISUAL || process.env.EDITOR || 'open'
    const [command, ...args] = editor.split(/\s+/)
    execFile(command, [...args, file], (error) => {
      if (error) console.error(`[new] 打开编辑器失败：${error.message}`)
    })
  }
}

main().catch((error) => die(error?.message ?? String(error)))
