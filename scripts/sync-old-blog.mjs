/**
 * 把旧博客（blog.foggy.shop，hexo-volantis 的**构建产物**）同步到本仓库。
 *
 * 和 sync-hexo 的区别：那边有 markdown 源码，这边只有渲染后的 HTML，
 * 所以要多一步 HTML → Markdown 反推。已知的坑都写在下面对应位置。
 *
 * 用法：
 *   pnpm sync:old            # 实跑：写 posts/ 与 public/images/，图片压缩
 *   pnpm sync:old --dry      # 只出报告，不落盘
 *   pnpm sync:old --prune    # 顺带清掉自己上轮产出、这轮没再生成的文件
 *   pnpm sync:old --no-compress
 */
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { parse } from 'node-html-parser'

const ROOT = process.cwd()
const argv = process.argv.slice(2)
const has = (flag) => argv.includes(flag)
const DRY = has('--dry')
const PRUNE = has('--prune')
const COMPRESS = !has('--no-compress')

const OLD_ROOT = process.env.OLD_BLOG_ROOT || '/Users/sunzehui/Documents/study/old-blog'
const SRC_DIR = path.join(OLD_ROOT, 'archives')
const POSTS_DIR = path.join(ROOT, 'posts')
const IMAGES_DIR = path.join(ROOT, 'public/images')
const MANIFEST_PATH = path.join(ROOT, '.sync-old-manifest.json')
const REPORT_PATH = path.join(ROOT, '.sync-old-report.json')

const COMPRESSIBLE = /\.(jpe?g|png)$/i

/** 老站的默认脚手架文章，新站已有对应的 helloworld.md，不重复迁 */
const SKIP_TITLES = new Set(['Hello World'])

// ---------------------------------------------------------------------------
// CP866 乱码还原
//
// 老站是用 Windows 打包上传的，中文文件名被按 cp866 解码后写进了仓库：
// 磁盘上叫 `чОпхвГхПШщЗП.png`，HTML 里引用的却是 `%E7%8E%AF...`（正常的 UTF-8）。
// 反向换算 = 用 cp866 把字符编回字节、再按 UTF-8 解码。
// ---------------------------------------------------------------------------
const CP866_HIGH =
  'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдежзийклмноп' +
  '░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀' +
  'рстуфхцчшщъыьэюяЁёЄєЇїЎў°∙·√№¤■\u00a0'

const cp866Encode = (text) => {
  const bytes = []
  for (const char of text) {
    const code = char.codePointAt(0)
    if (code < 0x80) {
      bytes.push(code)
      continue
    }
    const index = CP866_HIGH.indexOf(char)
    if (index < 0) return null
    bytes.push(0x80 + index)
  }
  return Buffer.from(bytes)
}

/** 把磁盘上的 cp866 乱码名还原成真实文件名；还原不出来（含替换符）就原样返回 */
const restoreName = (name) => {
  const bytes = cp866Encode(name)
  if (!bytes) return name
  const decoded = bytes.toString('utf8')
  return decoded.includes('\uFFFD') ? name : decoded
}

// ---------------------------------------------------------------------------
// 小工具
// ---------------------------------------------------------------------------
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" }

const decode = (text) =>
  String(text ?? '').replace(/&(#[xX][0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]*);/g, (match, body) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : Number(body.slice(1))
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    return ENTITIES[body.toLowerCase()] ?? match
  })

/** 正文里这些字符会让 MDX 误会：`{` 起表达式、`<` 起标签 */
const escapeText = (text) => text.replace(/[{}]/g, (c) => (c === '{' ? '&#123;' : '&#125;')).replace(/</g, '&lt;')

/**
 * 但公式里的花括号是语法本身，必须还原成原字符：
 * remark-math 会把 `$...$` 整段吃掉，不会再当成 JSX 表达式。
 */
const restoreMath = (markdown) =>
  markdown.replace(/(\$\$[\s\S]*?\$\$|\$[^$\n]*\$)/g, (span) =>
    span
      .replace(/&#123;/g, '{')
      .replace(/&#125;/g, '}')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
  )

/** 文件名里的特殊字符在 MDX / markdown 链接里会断，统一换下划线 */
const UNSAFE_NAME = /[^\p{L}\p{N}._-]+/gu
const sanitizeName = (name) => {
  const ext = path.extname(name)
  const stem = name.slice(0, name.length - ext.length)
  const safe = stem.replace(UNSAFE_NAME, '_').replace(/^_+|_+$/g, '')
  return `${safe || 'file'}${ext}`
}

const slugify = (title) =>
  title
    .replace(/[\\/:*?"<>|#%&{}[\]]/g, ' ')
    .replace(/\s+/g, '')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 90)

const safeDecode = (value) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

const tagOf = (node) => (node.rawTagName || '').toLowerCase()
const classOf = (node) => node.getAttribute('class') || ''
const isEl = (node) => node.nodeType === 1
const isText = (node) => node.nodeType === 3

const collapse = (text) => text.replace(/[ \t\r\n]+/g, ' ')

// ---------------------------------------------------------------------------
// 报告
// ---------------------------------------------------------------------------
const report = {
  generatedAt: new Date().toISOString(),
  source: SRC_DIR,
  posts: { total: 0, written: 0, skipped: [], failed: [] },
  assets: { files: 0, missing: [], broken: [], bytesBefore: 0, bytesAfter: 0, compressed: 0 },
  transforms: { code: 0, image: 0, gallery: 0, note: 0, table: 0, details: 0, iframe: 0, katex: 0, renamed: 0 },
  warnings: [],
}

// ---------------------------------------------------------------------------
// HTML → Markdown
// ---------------------------------------------------------------------------
const BLOCK_TAGS = new Set(['p', 'div', 'ul', 'ol', 'pre', 'blockquote', 'table', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'figure', 'details', 'hr'])

const makeConverter = (ctx) => {
  const assetIndex = (dir) => {
    if (ctx.assetIndexCache.has(dir)) return ctx.assetIndexCache.get(dir)
    const index = new Map()
    const abs = path.join(SRC_DIR, dir)
    if (fs.existsSync(abs)) {
      for (const name of fs.readdirSync(abs)) {
        index.set(name, name)
        const restored = restoreName(name)
        if (restored !== name) index.set(restored, name)
      }
    }
    ctx.assetIndexCache.set(dir, index)
    return index
  }

  /** 把一个 `/archives/<abbrlink>/<file>` 引用换成本站 `slug/文件` 的相对路径 */
  const resolveImage = (src) => {
    const clean = String(src || '').trim().replace(/[?#].*$/, '')
    if (!clean) return ''
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(clean)) return clean // 外链原样保留
    if (clean.startsWith('data:')) return ''

    const match = /^\/?archives\/([^/]+)\/(.+)$/.exec(clean)
    if (!match) return clean

    const [, dir, rawName] = match
    const name = safeDecode(rawName)
    const index = assetIndex(dir)
    const disk = index.get(name) ?? index.get(safeDecode(restoreName(name)))
    if (!disk) {
      report.assets.missing.push({ slug: ctx.slug, ref: clean })
      return ''
    }

    const abs = path.join(SRC_DIR, dir, disk)
    if (BROKEN_ASSETS.has(abs)) {
      report.assets.broken.push({ slug: ctx.slug, file: abs })
      return ''
    }

    const safe = sanitizeName(name)
    ctx.assets.push({ from: abs, name: safe })
    return `${ctx.slug}/${safe}`
  }

  const imageMd = (node) => {
    // 懒加载：src 是灰色占位图，真地址在 data-original / data-srcset
    const src =
      node.getAttribute('data-original') ||
      node.getAttribute('data-src') ||
      node.getAttribute('src') ||
      ''
    if (!src || /placeholder|^data:/i.test(src)) return ''
    const relative = resolveImage(src)
    if (!relative) return ''
    const alt = (node.getAttribute('alt') || '').replace(/[[\]{}]/g, ' ').replace(/\s+/g, ' ').trim()
    report.transforms.image += 1
    return `![${alt}](${relative})`
  }

  const codeText = (el) => decode(el.rawText.replace(/<span[^>]*>/gi, '').replace(/<\/span>/gi, ''))

  const codeFence = (pre) => {
    const raw = pre.rawText
    const langMatch = /<code[^>]*class=["']([^"']*)["']/i.exec(raw)
    const lang = langMatch ? (langMatch[1].split(/\s+/).find((c) => c && c !== 'hljs') || '').replace(/^language-/, '') : ''
    let body = raw.replace(/^<code[^>]*>/i, '').replace(/<\/code>\s*$/i, '')
    body = decode(body.replace(/<span[^>]*>/gi, '').replace(/<\/span>/gi, '')).replace(/\s+$/, '')
    if (!body) return ''
    const fence = body.includes('```') ? '````' : '```'
    report.transforms.code += 1
    return `${fence}${lang}\n${body}\n${fence}`
  }

  const tableMd = (table) => {
    const rows = table
      .querySelectorAll('tr')
      .map((tr) =>
        tr.childNodes
          .filter((cell) => isEl(cell) && /^t[hd]$/i.test(tagOf(cell)))
          .map((cell) => collapse(inlineAll(cell.childNodes)).replace(/\|/g, '\\|').trim())
      )
      .filter((cells) => cells.length > 0)
    if (!rows.length) return ''
    const width = Math.max(...rows.map((r) => r.length))
    const pad = (cells) => [...cells, ...Array(width - cells.length).fill('')]
    const lines = [`| ${pad(rows[0]).join(' | ')} |`, `| ${Array(width).fill('---').join(' | ')} |`]
    for (const cells of rows.slice(1)) lines.push(`| ${pad(cells).join(' | ')} |`)
    report.transforms.table += 1
    return lines.join('\n')
  }

  const listBlock = (list, depth = 0) => {
    const ordered = tagOf(list) === 'ol'
    const start = Number(list.getAttribute('start') || 1)
    const items = list.childNodes.filter((node) => isEl(node) && tagOf(node) === 'li')
    const lines = []

    items.forEach((li, index) => {
      const marker = ordered ? `${start + index}. ` : '- '
      const indent = ' '.repeat(marker.length)
      const inlineParts = []
      const nested = []

      for (const child of li.childNodes) {
        const childTag = isEl(child) ? tagOf(child) : ''
        if (childTag === 'ul' || childTag === 'ol') {
          nested.push(child)
          continue
        }
        if (childTag === 'p') {
          const text = inlineAll(child.childNodes).trim()
          if (text) inlineParts.push(text)
          continue
        }
        if (childTag && BLOCK_TAGS.has(childTag)) {
          const chunk = block(child).trim()
          if (chunk) inlineParts.push(chunk)
          continue
        }
        if (isText(child)) {
          const text = escapeText(collapse(decode(child.rawText))).trim()
          if (text) inlineParts.push(text)
          continue
        }
        const text = inlineAll([child]).trim()
        if (text) inlineParts.push(text)
      }

      const body = inlineParts.join('\n\n') || ''
      const [first, ...rest] = body.split('\n')
      let chunk = `${marker}${first ?? ''}`
      for (const line of rest) chunk += `\n${line ? indent + line : ''}`
      lines.push(chunk)

      for (const child of nested) {
        lines.push(
          listBlock(child, depth + 1)
            .split('\n')
            .map((line) => indent + line)
            .join('\n')
        )
      }
    })

    return lines.join('\n')
  }

  const prefixLines = (text, prefix) =>
    text
      .split('\n')
      .map((line) => (line ? prefix + line : prefix.trimEnd()))
      .join('\n')

  const detailsMd = (node) => {
    const summary = node.querySelector('summary')
    const summaryText = summary ? inlineAll(summary.childNodes).trim() : ''
    const rest = node.childNodes.filter((child) => child !== summary)
    report.transforms.details += 1
    return ['<details>', `<summary>${summaryText}</summary>`, '', blockAll(rest), '', '</details>']
      .filter((line) => line !== undefined)
      .join('\n')
  }

  const iframeMd = (node) => {
    const src = node.getAttribute('src')
    if (!src) return ''
    report.transforms.iframe += 1
    return `<Iframe src="${src}" />`
  }

  const katexTex = (node) => {
    const annotation = node.querySelector('annotation[encoding="application/x-tex"]')
    if (!annotation) return ''
    report.transforms.katex += 1
    return normalizeTex(decode(annotation.rawText))
  }

  function inline(node) {
    if (isText(node)) return escapeText(collapse(decode(node.rawText)))
    if (!isEl(node)) return ''

    const tag = tagOf(node)
    const cls = classOf(node)

    if (tag === 'script' || tag === 'style' || tag === 'noscript') return ''
    if (cls.includes('markdownIt-Anchor')) return '' // 标题前的空锚点
    if (cls.includes('katex-html')) return '' // KaTeX 的视觉层，公式原文在 annotation 里

    if (cls.includes('katex')) {
      const tex = katexTex(node)
      if (!tex) return ''
      // $$ 块必须自己占一段，否则空行会把数学模式提前截断
      if (cls.includes('katex-display')) return `\n\n$$\n${tex}\n$$\n\n`
      return `$${tex.replace(/\s*\n\s*/g, ' ')}$`
    }

    if (tag === 'br') return '  \n'
    if (tag === 'img') return imageMd(node)
    if (tag === 'code') return inlineCode(codeText(node))

    if (tag === 'strong' || tag === 'b') return wrap('**', inlineAll(node.childNodes))
    if (tag === 'em' || tag === 'i') return wrap('*', inlineAll(node.childNodes))
    if (tag === 'del' || tag === 's' || tag === 'strike') return wrap('~~', inlineAll(node.childNodes))

    if (tag === 'a') {
      const href = node.getAttribute('href')
      const text = inlineAll(node.childNodes).trim()
      if (!text) return ''
      if (!href || href.startsWith('#')) return text
      return `[${text}](${href})`
    }

    return inlineAll(node.childNodes)
  }

  const inlineAll = (nodes) => nodes.map(inline).join('')

  function block(node) {
    if (isText(node)) return escapeText(collapse(decode(node.rawText))).trim()
    if (!isEl(node)) return ''

    const tag = tagOf(node)
    const cls = classOf(node)

    if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'nav') return ''
    if (cls.includes('markdownIt-Anchor')) return ''

    if (/^h[1-6]$/.test(tag)) {
      const text = collapse(inlineAll(node.childNodes)).trim()
      return text ? `${'#'.repeat(Number(tag[1]))} ${text}` : ''
    }
    if (tag === 'p') return inlineAll(node.childNodes).trim()
    if (tag === 'pre') return codeFence(node)
    if (tag === 'ul' || tag === 'ol') return listBlock(node)
    if (tag === 'blockquote') return prefixLines(blockAll(node.childNodes), '> ')
    if (tag === 'hr') return '---'
    if (tag === 'table') return tableMd(node)
    if (tag === 'iframe') return iframeMd(node)
    if (tag === 'img') return imageMd(node)
    if (tag === 'details') return detailsMd(node)
    if (tag === 'figure') return blockAll(node.childNodes)

    if (cls.includes('gallery')) {
      // 老站的网格画廊：拆成逐张图片，交给 markdown 自然排列
      report.transforms.gallery += 1
      return blockAll(node.childNodes)
    }
    if (cls.includes('note')) {
      report.transforms.note += 1
      return prefixLines(blockAll(node.childNodes), '> ')
    }
    if (cls.includes('katex-display')) {
      const tex = katexTex(node)
      return tex ? `$$\n${tex}\n$$` : ''
    }

    const hasBlockChild = node.childNodes.some((child) => isEl(child) && BLOCK_TAGS.has(tagOf(child)))
    if (!hasBlockChild) return inlineAll(node.childNodes).trim()
    return blockAll(node.childNodes)
  }

  const blockAll = (nodes) =>
    nodes
      .map(block)
      .filter((chunk) => chunk && chunk.trim())
      .join('\n\n')

  return { blockAll, imageMd }
}

const wrap = (marker, inner) => (inner.trim() ? `${marker}${inner}${marker}` : '')

const DOUBLE_BREAK = String.raw`\\`

/** 老站的 TeX 里夹着空行和收尾的 `\\`，直接塞进 $$ 会让块提前结束 */
const normalizeTex = (tex) => {
  const lines = tex
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/, ''))
    .filter((line) => line.trim() !== '')
  let out = lines.join('\n').trim()
  while (out.endsWith(DOUBLE_BREAK)) out = out.slice(0, -DOUBLE_BREAK.length).trim()
  return out
}

const inlineCode = (text) => {
  const clean = text.replace(/\s+$/, '')
  if (!clean) return ''
  const longest = (clean.match(/`+/g) || []).reduce((max, run) => Math.max(max, run.length), 0)
  const ticks = '`'.repeat(longest + 1)
  const pad = clean.startsWith('`') || clean.endsWith('`') ? ' ' : ''
  return `${ticks}${pad}${clean}${pad}${ticks}`
}

// ---------------------------------------------------------------------------
// frontmatter
// ---------------------------------------------------------------------------
const YAML_SAFE = /^[\p{L}\p{N}][^:#{}[\],&*!|>'"%@`\n]*$/u
const quote = (value) => (YAML_SAFE.test(value) ? value : JSON.stringify(value))

const buildFrontmatter = ({ title, date, tags, desc, math }) => {
  const lines = ['---', `title: ${quote(title)}`, `date: ${date}`]
  if (tags.length) {
    lines.push('tags:')
    for (const tag of tags) lines.push(`  - ${quote(tag)}`)
  }
  if (desc) lines.push(`desc: ${quote(desc)}`)
  if (math) lines.push('math: true')
  lines.push('---')
  return lines.join('\n')
}

const stripMarkdown = (text) =>
  text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$\n]*\$/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*`_~]/g, ' ')
    .replace(/&#12[35];/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const buildDesc = (markdown, limit = 110) => {
  const paragraph = markdown.split(/\n{2,}/).find((chunk) => stripMarkdown(chunk).length > 20) || ''
  const text = stripMarkdown(paragraph)
  if (!text) return ''
  return text.length > limit ? `${text.slice(0, limit)}…` : text
}

// ---------------------------------------------------------------------------
// 单篇解析
// ---------------------------------------------------------------------------
const parsePost = (file) => {
  const raw = fs.readFileSync(file, 'utf8')
  const root = parse(raw, { comment: false, blockTextElements: { script: true, style: true, pre: true } })
  const article = root.querySelector('article#post') || root.querySelector('article')
  if (!article) return null

  const title = collapse(decode((article.querySelector('h1.title') || {}).textContent || '')).trim()
  const meta = article.querySelector('div.article-meta')
  const metaText = meta ? decode(meta.textContent) : ''
  const dateMatch = /发布于[：:]\s*(\d{4})年(\d{1,2})月(\d{1,2})日/.exec(metaText)
  const date = dateMatch
    ? `${dateMatch[1]}-${String(dateMatch[2]).padStart(2, '0')}-${String(dateMatch[3]).padStart(2, '0')} 00:00:00`
    : ''

  const tags = article
    .querySelectorAll('.meta-tags a.tag')
    .map((node) => collapse(decode(node.textContent)).trim())
    .filter(Boolean)

  const category = collapse(decode((article.querySelector('a.category-link') || {}).textContent || '')).trim()

  // 正文 = article 下除了元信息、版权、上下篇之外的节点
  const SKIP_CLASS = /article-meta|prev-next|footer|copyright|share|reward|comments/
  const contentNodes = article.childNodes.filter((node) => {
    if (isText(node)) return node.rawText.trim() !== ''
    if (!isEl(node)) return false
    const cls = classOf(node)
    const tag = tagOf(node)
    if (SKIP_CLASS.test(cls)) return false
    if (['footer', 'script', 'style', 'aside', 'nav'].includes(tag)) return false
    return true
  })

  const slug = slugify(title)
  const ctx = { slug, assets: [], assetIndexCache: new Map() }
  const converter = makeConverter(ctx)
  const markdown = restoreMath(converter.blockAll(contentNodes)).replace(/\n{3,}/g, '\n\n').trim()
  // 有些文章的 TeX 是当普通文本写的（没经过 KaTeX 渲染），也认作公式
  const math = /katex/.test(raw) || /\$[^$\n]*\\[a-zA-Z]+/.test(markdown)

  return { file, title, slug, date, tags, category, markdown, math, assets: ctx.assets }
}

// ---------------------------------------------------------------------------
// 资源复制
// ---------------------------------------------------------------------------
/** 源站有些资源其实是坏文件（文件头像随机字节），sharp 读不出来，浏览器也显示不了 */
const BROKEN_ASSETS = new Set()
const probeAssets = async () => {
  const dirs = fs.readdirSync(SRC_DIR, { withFileTypes: true }).filter((entry) => entry.isDirectory())
  for (const entry of dirs) {
    const dir = path.join(SRC_DIR, entry.name)
    for (const name of fs.readdirSync(dir)) {
      if (!/\.(jpe?g|png|gif|webp|avif|bmp)$/i.test(name)) continue
      const abs = path.join(dir, name)
      try {
        await sharp(abs).metadata()
      } catch {
        BROKEN_ASSETS.add(abs)
      }
    }
  }
}

const copyWithCompress = async (from, to) => {
  const before = fs.statSync(from).size
  report.assets.bytesBefore += before

  if (COMPRESS && COMPRESSIBLE.test(from)) {
    try {
      const pipeline = /\.jpe?g$/i.test(from)
        ? sharp(from).jpeg({ quality: 82, mozjpeg: true })
        : sharp(from).png({ compressionLevel: 9, palette: true, quality: 85, effort: 8 })
      const buffer = await pipeline.toBuffer()
      if (buffer.length < before * 0.92) {
        fs.writeFileSync(to, buffer)
        report.assets.compressed += 1
        report.assets.bytesAfter += buffer.length
        return
      }
    } catch (error) {
      report.warnings.push({ file: from, reason: `压缩失败，已原样复制：${error.message}` })
    }
  }

  fs.copyFileSync(from, to)
  report.assets.bytesAfter += before
}

// ---------------------------------------------------------------------------
// 主流程
// ---------------------------------------------------------------------------
const readExistingTitles = (ownedSlugs) => {
  const titles = new Set()
  if (!fs.existsSync(POSTS_DIR)) return titles
  for (const name of fs.readdirSync(POSTS_DIR)) {
    if (!/\.mdx?$/i.test(name)) continue
    const slug = name.replace(/\.mdx?$/i, '')
    if (ownedSlugs.has(slug)) continue // 自己写的产物不算冲突
    const head = fs.readFileSync(path.join(POSTS_DIR, name), 'utf8').slice(0, 500)
    const match = /^title:\s*(.+)$/m.exec(head)
    if (match) titles.add(match[1].replace(/^['"]|['"]$/g, '').trim())
  }
  return titles
}

const main = async () => {
  if (!fs.existsSync(SRC_DIR)) {
    console.error(`[old] 找不到源目录：${SRC_DIR}`)
    process.exit(1)
  }

  await probeAssets()

  const previous = fs.existsSync(MANIFEST_PATH)
    ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
    : { posts: [], assets: [] }
  const ownedSlugs = new Set(previous.posts.map((rel) => path.basename(rel).replace(/\.mdx?$/i, '')))
  const existingTitles = readExistingTitles(ownedSlugs)

  const manifest = { generatedAt: new Date().toISOString(), posts: [], assets: [] }

  const files = fs
    .readdirSync(SRC_DIR)
    .filter((name) => name.endsWith('.html') && name !== 'index.html')
    .sort()

  report.posts.total = files.length
  const usedSlugs = new Set()

  for (const name of files) {
    const parsed = parsePost(path.join(SRC_DIR, name))
    if (!parsed) {
      report.posts.failed.push({ file: name, reason: '找不到 article 容器' })
      continue
    }
    if (!parsed.title || !parsed.slug) {
      report.posts.failed.push({ file: name, reason: '标题为空' })
      continue
    }
    if (!parsed.markdown) {
      report.posts.failed.push({ file: name, reason: '正文为空' })
      continue
    }
    if (SKIP_TITLES.has(parsed.title)) {
      report.posts.skipped.push({ file: name, title: parsed.title, reason: '脚手架占位文章' })
      continue
    }
    if (existingTitles.has(parsed.title)) {
      report.posts.skipped.push({ file: name, title: parsed.title, reason: '新站已有同名文章' })
      continue
    }
    if (usedSlugs.has(parsed.slug)) {
      report.posts.skipped.push({ file: name, title: parsed.title, reason: '与本批另一篇重名' })
      continue
    }
    usedSlugs.add(parsed.slug)

    if (!parsed.date) {
      report.warnings.push({ file: name, title: parsed.title, reason: '没有解析到发布日期' })
    }

    const frontmatter = buildFrontmatter({
      title: parsed.title,
      date: parsed.date || '2022-01-01 00:00:00',
      tags: parsed.tags,
      desc: buildDesc(parsed.markdown),
      math: parsed.math,
    })
    const output = `${frontmatter}\n\n${parsed.markdown}\n`
    const postPath = path.join(POSTS_DIR, `${parsed.slug}.md`)

    if (!DRY) {
      fs.mkdirSync(POSTS_DIR, { recursive: true })
      fs.writeFileSync(postPath, output)
    }
    manifest.posts.push(path.relative(ROOT, postPath))
    report.posts.written += 1

    const seen = new Set()
    for (const asset of parsed.assets) {
      if (seen.has(asset.name)) continue
      seen.add(asset.name)
      const toDir = path.join(IMAGES_DIR, parsed.slug)
      const to = path.join(toDir, asset.name)
      if (!DRY) {
        fs.mkdirSync(toDir, { recursive: true })
        await copyWithCompress(asset.from, to)
      }
      manifest.assets.push(path.relative(ROOT, to))
      report.assets.files += 1
      if (asset.name !== path.basename(restoreName(asset.from))) report.transforms.renamed += 1
    }
  }

  // 清掉上轮产出、这轮没再生成的文件
  const nextPosts = new Set(manifest.posts)
  const nextAssets = new Set(manifest.assets)
  const stalePosts = previous.posts.filter((rel) => !nextPosts.has(rel))
  const staleAssets = previous.assets.filter((rel) => !nextAssets.has(rel))

  if (PRUNE && !DRY) {
    for (const rel of [...stalePosts, ...staleAssets]) {
      const abs = path.join(ROOT, rel)
      if (fs.existsSync(abs)) fs.rmSync(abs)
    }
  }

  if (!DRY) {
    fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`)
    fs.writeFileSync(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`)
  } else {
    fs.writeFileSync(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`)
  }

  const mb = (bytes) => `${(bytes / 1048576).toFixed(1)}MB`
  console.log(`[old] 源目录 ${SRC_DIR}`)
  console.log(`[old] 文章 ${report.posts.written}/${report.posts.total} 篇，跳过 ${report.posts.skipped.length} 篇，失败 ${report.posts.failed.length} 篇`)
  console.log(
    `[old] 转换：代码块 ${report.transforms.code}，图片 ${report.transforms.image}，画廊 ${report.transforms.gallery}，note ${report.transforms.note}，表格 ${report.transforms.table}，details ${report.transforms.details}，iframe ${report.transforms.iframe}，公式 ${report.transforms.katex}`
  )
  if (DRY) {
    console.log(`[old] dry-run：资源 ${report.assets.files} 个，体积未统计`)
  } else {
    console.log(`[old] 资源 ${report.assets.files} 个：${mb(report.assets.bytesBefore)} → ${mb(report.assets.bytesAfter)}（压缩 ${report.assets.compressed} 个）`)
  }
  if (report.assets.missing.length) console.log(`[old] 找不到的图片 ${report.assets.missing.length} 处，见报告`)
  if (report.assets.broken.length) console.log(`[old] 源文件已损坏、跳过 ${report.assets.broken.length} 处`)
  if (report.warnings.length) console.log(`[old] 警告 ${report.warnings.length} 条`)
  if (stalePosts.length || staleAssets.length) {
    console.log(`[old] 上轮有 ${stalePosts.length + staleAssets.length} 个产物这轮没生成${PRUNE && !DRY ? '，已删除' : '，加 --prune 清理'}`)
  }
}

await main()
