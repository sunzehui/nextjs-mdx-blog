#!/usr/bin/env node
/**
 * 把 hexo 博客（post_asset_folder 模式）同步成当前 nextjs-mdx-blog 能直接吃的内容。
 *
 *   node scripts/sync-hexo.mjs                 # 实跑
 *   node scripts/sync-hexo.mjs --dry           # 只出报告，不写盘
 *   node scripts/sync-hexo.mjs --prune         # 顺带删掉 manifest 里已不存在的产物
 *   node scripts/sync-hexo.mjs --no-compress   # 资源原样复制
 *
 * 只做「格式搬运」，不改写正文语义：图片仍保持 hexo 里的相对路径
 * （`文章名/a.png`），由 Image / Video 组件按 slug 解析到 /images/<slug>/。
 */
import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import sharp from 'sharp'
import crc32 from 'crc/crc32'

const ROOT = process.cwd()
const argv = process.argv.slice(2)
const has = (flag) => argv.includes(flag)
const DRY = has('--dry')
const PRUNE = has('--prune')
const COMPRESS = !has('--no-compress')

const HEXO_ROOT = process.env.HEXO_ROOT || '/Users/sunzehui/Documents/blog'
const SRC_DIR = process.env.HEXO_POSTS || path.join(HEXO_ROOT, 'source/_posts')
const EXTRA_ASSET_DIR = path.join(HEXO_ROOT, 'source/assert')
const POSTS_DIR = path.join(ROOT, 'posts')
const IMAGES_DIR = path.join(ROOT, 'public/images')
const PUBLIC_ASSET_DIR = path.join(ROOT, 'public/assert')
const MANIFEST_PATH = path.join(ROOT, '.sync-manifest.json')
const REPORT_PATH = path.join(ROOT, '.sync-report.json')

/** 已手工润色过，同步会把 desc / 代码块参数降级，跳过 */
const SKIP_SLUGS = new Set(['使用nextjs编写个人博客'])
/** hexo 里靠主题加密的文章，这里只隐藏不加密（不进列表 / sitemap / feed） */
const HIDDEN_SLUGS = new Set(['23年5月至24年5月总结'])

const SUPPORTED_EXT = /\.(md|mdx)$/i
const IMAGE_EXT = /\.(jpe?g|png)$/i
const COMPRESSIBLE = IMAGE_EXT
const MIME_BY_EXT = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ogv': 'video/ogg',
}

/** 文件名里的 `{ } [ ] \` $ @ % ( )` 会把 MDX / markdown 链接解析搞坏，复制时换成下划线 */
const UNSAFE_NAME = /[^\p{L}\p{N}._-]+/gu
const sanitizeName = (name) => {
  const ext = path.extname(name)
  const stem = name.slice(0, name.length - ext.length)
  const safe = stem.replace(UNSAFE_NAME, '_').replace(/^_+|_+$/g, '')
  return `${safe || 'file'}${ext}`
}

/**
 * 旧站是「按文章」开 mathjax 的（_config 里 every_page: false），
 * 这里保留同样的粒度：frontmatter 有 mathjax，或正文确实写了 LaTeX，才开公式。
 */
const LATEX_HINT = /\$\$|\\(?:frac|sqrt|sum|int|alpha|beta|gamma|theta|lambda|times|cdot|cdots|left|right|begin|text|mathrm)\b/
const usesMath = (data, content) => data.mathjax === true || data.math === true || LATEX_HINT.test(content)

/** hexo 导出的媒体标签要换成组件，否则原始 HTML 会绕过 components 映射 */
const MEDIA_TAG = /<(\/?)(video|source|img|iframe)\b([^>]*?)(\/?)>/gi
const ATTR_RENAME = [
  [/\bclass=/g, 'className='],
  [/\bplaysinline=/g, 'playsInline='],
  [/\bautoplay=/g, 'autoPlay='],
  [/\bframeborder=/g, 'frameBorder='],
  [/\ballowfullscreen=/g, 'allowFullScreen='],
  [/\breferrerpolicy=/g, 'referrerPolicy='],
]
const BOOLEAN_ATTR = /\b(muted|autoPlay|loop|controls|playsInline|allowFullScreen)="[^"]*"/g
/** 把 `display:flex;height:300px` 转成 JSX 的对象字面量内容 */
const toStyleObject = (css) =>
  css
    .split(';')
    .map((chunk) => {
      const index = chunk.indexOf(':')
      if (index < 0) return ''
      const key = chunk.slice(0, index).trim()
      const value = chunk.slice(index + 1).trim()
      if (!key || !value) return ''
      const prop = key.startsWith('--')
        ? JSON.stringify(key)
        : JSON.stringify(key.replace(/-([a-z])/g, (_, char) => char.toUpperCase()))
      return `${prop}: ${JSON.stringify(value)}`
    })
    .filter(Boolean)
    .join(', ')

/** 标签 -> 组件名（img 在组件里叫 Image，不能简单首字母大写） */
const COMPONENT_NAME = { video: 'Video', source: 'Source', img: 'Image', iframe: 'Iframe' }
const toComponent = (tag) => COMPONENT_NAME[tag.toLowerCase()] ?? tag

/** 小写文件名 -> 真实文件名，用来修大小写不一致的引用 */
const buildFileIndex = (dir) => {
  const index = new Map()
  if (!fs.existsSync(dir)) return index
  for (const name of fs.readdirSync(dir)) index.set(name.toLowerCase(), name)
  return index
}

/** 给一篇文章的资源目录算出「原名 -> 安全名」，没必要的文件不进表 */
const buildRenameMap = (dir) => {
  const map = new Map()
  if (!fs.existsSync(dir)) return map

  const used = new Set()
  for (const name of fs.readdirSync(dir)) {
    const safe = sanitizeName(name)
    if (safe === name) {
      used.add(name)
      continue
    }

    let candidate = safe
    let index = 1
    while (used.has(candidate) || fs.existsSync(path.join(dir, candidate))) {
      candidate = `${path.basename(safe, path.extname(safe))}-${index++}${path.extname(safe)}`
    }
    used.add(candidate)
    map.set(name, candidate)
    report.transforms.renames.push({ dir: path.basename(dir), from: name, to: candidate })
  }
  return map
}

const report = {
  source: SRC_DIR,
  dryRun: DRY,
  posts: { total: 0, written: 0, skipped: [], hidden: [] },
  transforms: { moreRemoved: 0, dplayer: 0, selfClosed: 0, backslash: 0, repathed: 0, componentized: 0, renames: [] },
  assets: { files: 0, copied: 0, compressed: 0, bytesBefore: 0, bytesAfter: 0, mistakes: [] },
  unresolved: [],
  warnings: [],
}

/* ------------------------------------------------------------------ 路径工具 */

const toPosix = (value) => value.replace(/\\/g, '/')

const safeDecode = (value) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

const isExternal = (src) => /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(src)

/**
 * hexo 的 abbrlink -> 新站 id（crc32(slug)）。
 * 只用来修正文里的站内链接（`./7e11ffc.html`、`/post/7e11ffc` 这类），
 * 文章本身的 URL 仍按 crc32(文件名) 生成。
 */
const legacyIndex = new Map()

const mapLegacyPostRef = (value) => {
  const matched =
    /^(?:\.\/)?([0-9a-f]{4,10})\.html$/i.exec(value) ||
    /^\/post\/([0-9a-f]{4,10})(?:\.html)?$/i.exec(value) ||
    /^https?:\/\/(?:www\.)?hui\.zone\/post\/([0-9a-f]{4,10})(?:\.html)?$/i.exec(value)
  if (!matched) return null
  const next = legacyIndex.get(matched[1].toLowerCase())
  return next ? `/post/${next}` : null
}

/** 资源可能在 `<slug>/` 目录里（hexo 原样），也可能被作者连目录名一起写进路径 */
const existsInPost = (ctx, ref) =>
  fs.existsSync(path.join(SRC_DIR, ref)) || fs.existsSync(path.join(ctx.dir, ref))

/** 改写后的安全文件名也算存在（源文件仍带空格/特殊字符） */
const existsAfterRename = (ctx, ref) =>
  existsInPost(ctx, ref) || [...ctx.rename.values()].includes(path.basename(ref))


/* -------------------------------------------------------- frontmatter 序列化 */

const YAML_SAFE = /^[\p{L}\p{N}\u4e00-\u9fa5][^:#{}[\],&*!|>'"%@`\n]*$/u
const quote = (value) => {
  const text = String(value)
  if (YAML_SAFE.test(text) && text.trim() === text) return text
  return JSON.stringify(text)
}

const buildFrontmatter = ({ title, date, tags, desc, hidden, math }) => {
  const lines = ['---', `title: ${quote(title)}`, `date: ${date}`]
  if (tags.length > 0) {
    lines.push('tags:')
    for (const tag of tags) lines.push(`  - ${quote(tag)}`)
  }
  if (desc) lines.push(`desc: ${quote(desc)}`)
  if (hidden) lines.push('hidden: true')
  if (math) lines.push('math: true')
  lines.push('---')
  return lines.join('\n')
}

/* -------------------------------------------------------------- desc 生成 */

const stripMarkdown = (text) =>
  text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s{0,3}([-*+]|\d+\.)\s+/gm, '')
    .replace(/(\*\*|__|\*|_|~~)/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * 摘要只用「正文开头那段」：优先取 <!--more--> 之前，其次取到第一个标题/列表/代码块为止。
 * 直接把整篇压平会把小标题串成一串，列表页看起来像乱码。
 */
const buildDesc = (content, limit = 110) => {
  const [excerpt] = content.split(/<!--\s*more\s*-->/)
  const blocks = (excerpt || '').split(/\n{2,}/)
  const picked = []

  for (const block of blocks) {
    const trimmed = block.trim()
    if (!trimmed) continue
    if (/^(#{1,6}\s|[-*+]\s|\d+\.\s|```|>|\||<)/.test(trimmed)) break
    picked.push(trimmed)
    if (stripMarkdown(picked.join(' ')).length >= limit) break
  }

  const text = stripMarkdown(picked.join(' ') || excerpt || '')
  if (!text) return ''
  return text.length > limit ? `${text.slice(0, limit)}…` : text
}

/* ---------------------------------------------------------- 正文逐行变换 */

const SELF_CLOSING_TAGS = /<(img|source|br|hr|input|meta|link)\b([^>]*?)\/?>/gi
const MD_REF = /(!?\[[^\]]*\]\()([^)\s]+)((?:\s+"[^"]*")?\))/g
const HTML_ATTR = /\b(src|href)=(["'])([^"']*)\2/g
const DPLAYER = /\{%\s*dplayer\s+["']?url=([^"'\s}]+)["']?[^%]*%\}/g
const HEXO_TAG = /\{%[^%]*%\}/g

const makeLineTransformer = (ctx) => {
  /** 资源文件名被改写过的话，引用也要跟着改 */
  const applyRename = (ref) => {
    if (!ref || ctx.rename.size === 0) return ref
    const slash = ref.lastIndexOf('/')
    const dir = slash >= 0 ? ref.slice(0, slash + 1) : ''
    const base = ref.slice(slash + 1)
    const renamed = ctx.rename.get(base)
    return renamed ? `${dir}${renamed}` : ref
  }

  /** 把一个引用值修成「相对本文章资源目录」的形式 */
  const rewriteRef = (value) => {
    if (!value) return value

    // 旧站的资源绝对地址（dplayer 的 url 就是这样写的），本地有同名文件就收进来
    const legacyUrl = /^https?:\/\/(?:www\.)?hui\.zone\/post\/[^/]+\/([^/?#]+)$/i.exec(value)
    if (legacyUrl) {
      const base = safeDecode(legacyUrl[1])
      if (fs.existsSync(path.join(ctx.dir, base))) {
        ctx.repathed += 1
        return applyRename(`${ctx.slug}/${base}`)
      }
    }

    // 旧站的站内链接（含 https://hui.zone/post/<abbrlink> 这种绝对地址）
    const mapped = mapLegacyPostRef(value)
    if (mapped) {
      ctx.repathed += 1
      return mapped
    }

    if (isExternal(value)) return value

    let clean = toPosix(value).replace(/^\.\//, '')
    if (clean.includes('\\')) {
      clean = toPosix(clean)
      ctx.backslash += 1
    }

    // /post/<abbrlink>/file 是资源引用
    const legacyAsset = /^\/post\/[^/]+\/(.+)$/.exec(clean)
    if (legacyAsset) {
      const base = path.basename(legacyAsset[1])
      if (fs.existsSync(path.join(ctx.dir, base))) {
        ctx.repathed += 1
        return applyRename(`${ctx.slug}/${base}`)
      }
    }

    if (clean.startsWith('/')) return clean

    const base = path.basename(clean)

    // 大小写不一致（maijitui.jpg vs maijitui.JPG）：macOS 文件系统不区分大小写，
    // 本地看着正常，部署到 Linux 就 404，所以先按真实目录项纠正
    const caseFixed = ctx.fileIndex.get(base.toLowerCase())
    if (caseFixed && caseFixed !== base) {
      ctx.repathed += 1
      ctx.warnings.push({
        slug: ctx.slug,
        line: ctx.lineNo,
        reason: `大小写修正 ${base} -> ${caseFixed}`,
      })
      return applyRename(`${ctx.slug}/${caseFixed}`)
    }

    // 已经是 `<slug>/file` 或文章资源目录里的文件
    if (existsInPost(ctx, clean)) return applyRename(clean)

    // 文件名带空格/特殊字符，复制时已经被改写过：按改写后的名字再找一次
    const sanitized = clean.split('/').map(sanitizeName).join('/')
    if (sanitized !== clean && existsAfterRename(ctx, sanitized)) {
      ctx.repathed += 1
      return applyRename(sanitized)
    }

    // 目录名写错：退化成按文件名找
    if (fs.existsSync(path.join(ctx.dir, base))) {
      ctx.repathed += 1
      return applyRename(`${ctx.slug}/${base}`)
    }

    ctx.unresolved.push({ slug: ctx.slug, line: ctx.lineNo, ref: value })
    return clean
  }

  return (line) => {
    // 1. 摘要分隔符
    if (/<!--\s*more\s*-->/.test(line)) ctx.moreRemoved += 1
    let next = line.replace(/<!--\s*more\s*-->/g, '')

    // 2. hexo 标签：dplayer 转组件，其余记下来人工处理
    next = next.replace(DPLAYER, (_, url) => {
      ctx.dplayer += 1
      return `<DPlayer url="${rewriteRef(url)}" />`
    })
    for (const tag of next.match(HEXO_TAG) || []) {
      ctx.warnings.push({ slug: ctx.slug, line: ctx.lineNo, reason: `未处理的 hexo 标签 ${tag}` })
    }

    // 3. 路径里带空格的图片：`![](目录/bandicam 2022-xx.gif)` 在 markdown 里会被截断，
    //    按「整段括号」当路径处理，换成复制时的安全文件名
    next = next.replace(/\]\(([^)]*\s[^)]*)\)/g, (match, dest) => {
      const candidate = dest.trim().split('/').map(sanitizeName).join('/')
      if (!existsAfterRename(ctx, candidate)) return match
      ctx.repathed += 1
      return `](${applyRename(candidate)})`
    })

    // 4. 反斜杠统一成 /
    next = next.replace(MD_REF, (_, head, dest, tail) => {
      if (dest.includes('\\')) ctx.backslash += 1
      return `${head}${rewriteRef(dest)}${tail}`
    })
    next = next.replace(HTML_ATTR, (_, attr, q, value) => {
      if (value.includes('\\')) ctx.backslash += 1
      return `${attr}=${q}${rewriteRef(value)}${q}`
    })

    // 4. JSX 要求自闭合，hexo 导出的 <source>/<img> 通常没有
    next = next.replace(SELF_CLOSING_TAGS, (match, tag, attrs) => {
      if (match.trimEnd().endsWith('/>')) return match
      ctx.selfClosed += 1
      return `<${tag}${attrs.replace(/\s+$/, '')} />`
    })

    // 5. hexo 的 <source> 一律写 type="video/webm"，实际是 mp4，改对再交给浏览器
    next = next.replace(/<source\b[^>]*\/>/g, (tag) => {
      const src = /\bsrc=(["'])([^"']*)\1/.exec(tag)?.[2] ?? ''
      const mime = MIME_BY_EXT[path.extname(src).toLowerCase()]
      if (!mime) return tag
      return /\btype=/.test(tag) ? tag.replace(/type=(["'])[^"']*\1/, `type="${mime}"`) : tag
    })

    // 6. alt 里的 `{` 会被 MDX 当成表达式（不配对直接编译失败），转义掉
    next = next.replace(/!\[([^\]]*)\]/g, (match, alt) =>
      alt.includes('{') || alt.includes('}') ? `![${alt.replace(/(?<!\\)([{}])/g, '\\$1')}]` : match
    )

    // 7. 原始的 <video>/<source>/<img>/<iframe> 绕过 components 映射，且字符串 style 会让 React 报错，
    //    统一换成大写组件名 + JSX 属性名
    next = next.replace(MEDIA_TAG, (match, slash, tag, attrs, selfClose) => {
      if (slash) return `</${toComponent(tag)}>`
      ctx.componentized += 1
      let nextAttrs = attrs
      for (const [pattern, replacement] of ATTR_RENAME) nextAttrs = nextAttrs.replace(pattern, replacement)
      nextAttrs = nextAttrs.replace(BOOLEAN_ATTR, '$1')
      return `<${toComponent(tag)}${nextAttrs}${selfClose ? ' /' : ''}>`
    })

    // 8. 普通 HTML 标签（div/span/...）的字符串 style 也会让 React 报错，改成对象字面量
    next = next.replace(/<([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g, (match, tag, attrs) => {
      if (!attrs.includes('style=')) return match
      const nextAttrs = attrs.replace(/\bstyle=(["'])([^"']*)\1/g, (raw, quote, css) => {
        const object = toStyleObject(css)
        return object ? `style={{${object}}}` : raw
      })
      return nextAttrs === attrs ? match : `<${tag}${nextAttrs}>`
    })

    return next
  }
}

const transformContent = (content, ctx) => {
  const transformLine = makeLineTransformer(ctx)
  const out = []
  let fence = null

  content.split('\n').forEach((line, index) => {
    ctx.lineNo = index + 1

    const fenceMatch = /^\s*(`{3,}|~{3,})/.exec(line)
    if (fenceMatch) {
      const marker = fenceMatch[1]
      if (!fence) fence = marker
      else if (marker[0] === fence[0] && marker.length >= fence.length) fence = null
      out.push(line)
      return
    }

    // 代码块里出现的图片、标签、花括号都是文章内容，不能动
    out.push(fence ? line : transformLine(line))
  })

  return out.join('\n').replace(/\n{3,}/g, '\n\n')
}

/* --------------------------------------------------------------- 资源复制 */

const copyWithCompress = async (from, to) => {
  const before = fs.statSync(from).size

  if (COMPRESS && COMPRESSIBLE.test(from)) {
    try {
      const pipeline = /\.jpe?g$/i.test(from)
        ? sharp(from).jpeg({ quality: 82, mozjpeg: true })
        : sharp(from).png({ compressionLevel: 9, palette: true, quality: 85, effort: 8 })
      const buffer = await pipeline.toBuffer()
      // 压不动就保留原文件，别为了省几百 K 反复降质
      if (buffer.length < before * 0.92) {
        fs.writeFileSync(to, buffer)
        report.assets.compressed += 1
        report.assets.bytesBefore += before
        report.assets.bytesAfter += buffer.length
        return
      }
    } catch (error) {
      report.warnings.push({ file: from, reason: `压缩失败，已原样复制：${error.message}` })
    }
  }

  fs.copyFileSync(from, to)
  report.assets.bytesBefore += before
  report.assets.bytesAfter += before
}

const copyDir = async (fromDir, toDir, renameMap = new Map(), collected = []) => {
  for (const entry of fs.readdirSync(fromDir, { withFileTypes: true })) {
    const from = path.join(fromDir, entry.name)
    const to = path.join(toDir, renameMap.get(entry.name) ?? entry.name)
    if (entry.isDirectory()) {
      await copyDir(from, to, renameMap, collected)
      continue
    }
    collected.push(to)
    report.assets.files += 1
    if (DRY) {
      report.assets.bytesBefore += fs.statSync(from).size
      report.assets.bytesAfter += fs.statSync(from).size
      continue
    }
    fs.mkdirSync(path.dirname(to), { recursive: true })
    await copyWithCompress(from, to)
    report.assets.copied += 1
  }
}

/* ------------------------------------------------------------------ 主流程 */

const main = async () => {
  if (!fs.existsSync(SRC_DIR)) {
    console.error(`[sync] 找不到 hexo 文章目录：${SRC_DIR}`)
    process.exit(1)
  }

  const entries = fs.readdirSync(SRC_DIR, { withFileTypes: true })
  const postFiles = entries.filter((e) => e.isFile() && SUPPORTED_EXT.test(e.name))
  const assetDirs = new Set(entries.filter((e) => e.isDirectory()).map((e) => e.name))
  report.posts.total = postFiles.length

  const manifest = { generatedAt: new Date().toISOString(), posts: [], assets: [], staticAssets: [] }
  const ids = []

  // 先建 abbrlink -> 新 id 的索引，正文里的旧站内链接靠它映射
  for (const file of postFiles) {
    const slug = file.name.replace(SUPPORTED_EXT, '')
    const head = fs.readFileSync(path.join(SRC_DIR, file.name), 'utf8').split('---')[1] ?? ''
    const abbrlink = /^abbrlink\s*:\s*['"]?([0-9a-z]+)/im.exec(head)?.[1]
    if (abbrlink) legacyIndex.set(abbrlink.toLowerCase(), crc32(slug).toString(16))
  }

  for (const file of postFiles.sort((a, b) => a.name.localeCompare(b.name))) {
    const slug = file.name.replace(SUPPORTED_EXT, '')
    const raw = fs.readFileSync(path.join(SRC_DIR, file.name), 'utf8')
    const { data, content } = matter(raw)

    if (SKIP_SLUGS.has(slug)) {
      report.posts.skipped.push(slug)
      continue
    }

    const dateLiteral = /^date\s*:\s*['"]?([^\n'"#]+)/m.exec(raw.split('---')[1] ?? '')?.[1]?.trim()
    if (!dateLiteral) {
      report.warnings.push({ slug, reason: '缺少 date 字段，已跳过' })
      continue
    }

    const tags = Array.isArray(data.tags) ? data.tags.map(String) : data.tags ? [String(data.tags)] : []
    const hidden = HIDDEN_SLUGS.has(slug)

    const renameMap = buildRenameMap(path.join(SRC_DIR, slug))
    const ctx = {
      slug,
      dir: path.join(SRC_DIR, slug),
      rename: renameMap,
      fileIndex: buildFileIndex(path.join(SRC_DIR, slug)),
      componentized: 0,
      lineNo: 0,
      moreRemoved: 0,
      dplayer: 0,
      selfClosed: 0,
      backslash: 0,
      repathed: 0,
      unresolved: report.unresolved,
      warnings: report.warnings,
    }

    const transformed = transformContent(content, ctx)
    report.transforms.moreRemoved += ctx.moreRemoved
    report.transforms.dplayer += ctx.dplayer
    report.transforms.selfClosed += ctx.selfClosed
    report.transforms.backslash += ctx.backslash
    report.transforms.repathed += ctx.repathed
    report.transforms.componentized += ctx.componentized

    const frontmatter = buildFrontmatter({
      title: String(data.title ?? slug).trim(),
      date: dateLiteral,
      tags,
      desc: buildDesc(content),
      hidden,
      math: usesMath(data, content),
    })
    const output = `${frontmatter}\n${transformed.trimStart()}\n`
    const outFile = path.join(POSTS_DIR, `${slug}.md`)

    if (!DRY) {
      fs.mkdirSync(POSTS_DIR, { recursive: true })
      fs.writeFileSync(outFile, output)
    }
    manifest.posts.push(path.relative(ROOT, outFile))
    report.posts.written += 1
    if (hidden) report.posts.hidden.push(slug)
    ids.push({ slug, id: crc32(slug).toString(16) })

    if (assetDirs.has(slug)) {
      const fromDir = path.join(SRC_DIR, slug)
      const toDir = path.join(IMAGES_DIR, slug)
      if (DRY) {
        for (const name of fs.readdirSync(fromDir)) {
          const stat = fs.statSync(path.join(fromDir, name))
          if (stat.isFile()) {
            report.assets.files += 1
            report.assets.bytesBefore += stat.size
            report.assets.bytesAfter += stat.size
          }
        }
      } else {
        const collected = []
        await copyDir(fromDir, toDir, renameMap, collected)
        // 只登记这次真正写出去的文件，否则改名后残留的旧文件会被当成"有效产物"留着
        for (const abs of collected) manifest.assets.push(path.relative(ROOT, abs))
      }
    }
  }

  // 友链头像等站点静态资源
  if (fs.existsSync(EXTRA_ASSET_DIR)) {
    if (!DRY) {
      const collected = []
      await copyDir(EXTRA_ASSET_DIR, PUBLIC_ASSET_DIR, new Map(), collected)
      for (const abs of collected) manifest.staticAssets.push(path.relative(ROOT, abs))
    }
  }

  // manifest 里登记过、这次没再生成的文件（源文章被删/改名）
  const previous = fs.existsSync(MANIFEST_PATH)
    ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
    : { posts: [], assets: [] }
  const nextSets = {
    posts: new Set(manifest.posts),
    assets: new Set(manifest.assets),
  }
  const stale = {
    posts: previous.posts.filter((item) => !nextSets.posts.has(item)),
    assets: previous.assets.filter((item) => !nextSets.assets.has(item)),
  }

  if (PRUNE && !DRY) {
    for (const rel of [...stale.posts, ...stale.assets]) {
      const abs = path.join(ROOT, rel)
      if (fs.existsSync(abs)) fs.rmSync(abs)
    }

    // public/images 完全是脚本产物：磁盘上有、这次没生成的，都清掉（改过名的旧文件就在这一类）
    const walk = (dir) => {
      if (!fs.existsSync(dir)) return []
      return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const abs = path.join(dir, entry.name)
        return entry.isDirectory() ? walk(abs) : [abs]
      })
    }
    // 只清自己写过的 slug 目录：public/images 里还有 sync-old-blog 的产物，不能一把梭清空
    const ownedSlugs = new Set()
    for (const rel of [...manifest.assets, ...previous.assets]) {
      const [, , slug] = rel.split(path.sep)
      if (slug) ownedSlugs.add(slug)
    }
    for (const abs of walk(IMAGES_DIR)) {
      const rel = path.relative(ROOT, abs)
      const [, , slug] = rel.split(path.sep)
      if (nextSets.assets.has(rel)) continue
      if (!ownedSlugs.has(slug)) continue
      fs.rmSync(abs)
    }
  }

  if (!DRY) {
    fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`)
  }

  report.ids = ids
  report.stale = { posts: stale.posts.length, assets: stale.assets.length, pruned: PRUNE && !DRY }
  fs.writeFileSync(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`)

  const mb = (bytes) => `${(bytes / 1048576).toFixed(1)}MB`
  console.log(`[sync] 源目录 ${SRC_DIR}`)
  console.log(`[sync] 文章 ${report.posts.written}/${report.posts.total} 篇，跳过 ${report.posts.skipped.length} 篇，隐藏 ${report.posts.hidden.length} 篇`)
  console.log(`[sync] 正文：去 <!--more--> ${report.transforms.moreRemoved} 处，dplayer ${report.transforms.dplayer} 处，自闭合 ${report.transforms.selfClosed} 处，反斜杠 ${report.transforms.backslash} 处，重映射 ${report.transforms.repathed} 处，媒体标签组件化 ${report.transforms.componentized} 处，文件名改写 ${report.transforms.renames.length} 个`)
  console.log(`[sync] 资源 ${report.assets.files} 个：${mb(report.assets.bytesBefore)} → ${mb(report.assets.bytesAfter)}（压缩 ${report.assets.compressed} 个）`)
  if (report.unresolved.length) console.log(`[sync] 未解析引用 ${report.unresolved.length} 处，见 ${path.relative(ROOT, REPORT_PATH)}`)
  if (report.warnings.length) console.log(`[sync] 警告 ${report.warnings.length} 条`)
  if (stale.posts.length || stale.assets.length) {
    console.log(`[sync] manifest 里有 ${stale.posts.length + stale.assets.length} 个旧产物${PRUNE && !DRY ? '，已删除' : '，加 --prune 可清理'}`)
  }
  if (DRY) console.log('[sync] --dry 模式，未写入任何文件')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
