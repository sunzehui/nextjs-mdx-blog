#!/usr/bin/env node
/**
 * 静态资源瘦身 + 尺寸索引。
 *
 *   node scripts/optimize-assets.mjs                 # 实跑（gif 转码 + 生成尺寸索引）
 *   node scripts/optimize-assets.mjs --dry           # 只出报告，不写盘
 *   node scripts/optimize-assets.mjs --keep-gif      # 保留原始 gif（默认转换成功后删掉）
 *   node scripts/optimize-assets.mjs --only=size     # 只重建尺寸索引，不做转码
 *   node scripts/optimize-assets.mjs --only=gif      # 只做 gif 转码
 *   node scripts/optimize-assets.mjs --only=variant  # 只做分档 WebP（480/960/1440）
 *
 * 为什么转码：public/images 里 68 个 gif 占了 137MB，是整站静态资源的大头。
 * 正文里的 gif 基本是屏幕录制，没有透明通道，转 H.264 mp4 后体积只有原来的 1/5 左右；
 * 少数真的带透明通道的（贴图、表情）转成动画 WebP，保住透明背景。
 * Image 组件早已支持 .mp4 / .webp，引用改成新扩展名即可，组件不用动。
 *
 * 为什么生成尺寸索引：hexo 正文里的图片不带 width/height，浏览器无法预留空间，
 * 图片加载完会整体顶一下（CLS）。这里把每张图的真实像素写进 src/data/image-sizes.json，
 * Image 组件按解析后的路径查表补上宽高。
 *
 * 为什么分档：正文内容区最宽约 700px，但很多配图原始宽度 2000+，
 * 手机用户每次都在下 3~6 倍的像素。这里按 480 / 960 / 1440 生成 WebP 放在原图旁边
 * （`a.png` -> `a.960.webp`），Image 组件用 srcset 让浏览器自己挑。
 * 宽度与质量的唯一来源是 src/data/image-variants.json，和服务端渲染共用。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import sharp from 'sharp'

const ROOT = process.cwd()
const argv = process.argv.slice(2)
const has = (flag) => argv.includes(flag)
const DRY = has('--dry')
const KEEP_GIF = has('--keep-gif')
const ONLY = (argv.find((item) => item.startsWith('--only=')) ?? '').split('=')[1] ?? ''

const IMAGES_DIR = path.join(ROOT, 'public/images')
const POSTS_DIR = path.join(ROOT, 'posts')
const SIZES_PATH = path.join(ROOT, 'src/data/image-sizes.json')
const VARIANTS_CONFIG_PATH = path.join(ROOT, 'src/data/image-variants.json')

const IMAGE_EXT = /\.(jpe?g|png|webp|gif)$/i
/** 只有这两种能分档：svg 是矢量，mp4 是视频，gif 已经在转码那一步处理掉了 */
const RASTER_EXT = /\.(jpe?g|png)$/i
/** 分档产物 `a.960.webp`：尺寸索引、孤儿资源检查都要跳过它们 */
const VARIANT_FILE = /\.\d+\.webp$/i
const VARIANTS_CONFIG = JSON.parse(fs.readFileSync(VARIANTS_CONFIG_PATH, 'utf8'))
const VARIANT_WIDTHS = [...VARIANTS_CONFIG.widths].sort((a, b) => a - b)
const VARIANT_QUALITY = VARIANTS_CONFIG.quality ?? 80
/** 转码视频的最长边：正文内容区最宽约 700px，900 已够，再大纯属浪费流量 */
const MAX_VIDEO_WIDTH = 900
const VIDEO_CRF = '28'

const log = (...args) => console.log(...args)
const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)}MB`

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })

const relOf = (file) => path.relative(IMAGES_DIR, file).split(path.sep).join('/')

/** gif 是否真的用到了透明通道：抽查首帧 / 中间帧 / 末帧，任一帧有半透明像素就算 */
const hasRealAlpha = async (file) => {
  const meta = await sharp(file, { limitInputPixels: false }).metadata()
  const pages = meta.pages ?? 1
  const samples = [...new Set([0, Math.floor(pages / 2), pages - 1])]

  for (const page of samples) {
    const { data } = await sharp(file, { page, limitInputPixels: false })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })

    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 250) return true
    }
  }
  return false
}

const toMp4 = (input, output) => {
  const result = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-v', 'error',
      '-i', input,
      '-movflags', '+faststart',
      '-pix_fmt', 'yuv420p',
      // h264 要求宽高都是偶数：原图 545x912 这类奇数宽度会直接编码失败，
      // 所以宽度先取偶（同时限制最长边），高度交给 -2 自动按比例取偶
      '-vf', `scale='trunc(min(iw,${MAX_VIDEO_WIDTH})/2)*2':-2`,
      '-crf', VIDEO_CRF,
      '-preset', 'medium',
      output,
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  )

  if (result.status !== 0) {
    throw new Error(`ffmpeg 失败：${result.stderr?.toString().slice(0, 400)}`)
  }
}

const toAnimatedWebp = async (input, output) => {
  await sharp(input, { animated: true, limitInputPixels: false })
    .webp({ quality: 75, effort: 4 })
    .toFile(output)
}

/**
 * 产物校验。ffmpeg 编码中途失败时会留下一个 0 字节的 mp4，
 * 只看「文件存在」会把这种半成品当成成功，原始 gif 一删就真找不回来了。
 */
const verifyOutput = async (file, expectVideo) => {
  const size = fs.statSync(file).size
  if (size === 0) return '产物是 0 字节'

  if (expectVideo) {
    const probe = spawnSync('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'csv=p=0',
      file,
    ])
    const duration = Number.parseFloat(probe.stdout?.toString().trim() ?? '')
    if (probe.status !== 0 || !(duration > 0)) return '产物不是可播放的视频'
    return null
  }

  const meta = await sharp(file).metadata()
  if (!meta.width || !meta.height) return '产物尺寸读不出来'
  return null
}

/** 正文里 gif 的引用改成新扩展名：`文章名/a.gif` -> `文章名/a.mp4` */
const rewritePostRefs = (posts, mapping) => {
  const changed = []
  for (const file of posts) {
    const source = fs.readFileSync(file, 'utf8')
    let next = source

    for (const [from, to] of mapping) {
      if (!next.includes(from)) continue
      next = next.split(from).join(to)
    }

    if (next !== source) {
      changed.push(file)
      if (!DRY) fs.writeFileSync(file, next)
    }
  }
  return changed
}

/** 视频的尺寸 sharp 读不了（它只认静态图 / gif），走 ffprobe 取首条视频流 */
const probeVideo = (file) => {
  const result = spawnSync('ffprobe', [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height',
    '-of', 'csv=p=0',
    file,
  ])
  if (result.status !== 0) return null
  const [width, height] = result.stdout.toString().trim().split(',').map(Number)
  return width > 0 && height > 0 ? [width, height] : null
}

const buildSizeIndex = async (files) => {
  const index = {}
  for (const file of files) {
    try {
      const size = /\.mp4$/i.test(file)
        ? probeVideo(file)
        : await sharp(file, { limitInputPixels: false }).metadata().then((meta) =>
            meta.width && meta.height ? [meta.width, meta.height] : null
          )
      if (!size) continue
      // 与 resolveAssetSrc 的输出保持一致：`+` 必须编码成 %2B（Vercel CDN 会把 + 当空格）
      const key = `/images/${relOf(file)}`.replace(/\+/g, '%2B')
      index[key] = size
    } catch {
      // 坏文件跳过：正文里本来也加载不出来，不该拖垮整个脚本
    }
  }
  return Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b)))
}

/** 分档产物与原图同目录：`a.png` -> `a.480.webp` */
const variantPathOf = (file, width) => file.replace(RASTER_EXT, `.${width}.webp`)

/**
 * 按配置宽度生成 WebP 分档。只生成比原图小的档位（放大没有意义），
 * 产物比原图新且非空就跳过，重复跑整个脚本不会把上千张图重编一遍。
 */
const buildVariants = async (files) => {
  const targets = files.filter((file) => RASTER_EXT.test(file) && !VARIANT_FILE.test(file))
  const stats = { generated: 0, skipped: 0, failed: [], before: 0, after: 0 }

  for (const [index, file] of targets.entries()) {
    let meta
    try {
      meta = await sharp(file, { limitInputPixels: false }).metadata()
    } catch {
      stats.failed.push({ rel: relOf(file), error: '读不出尺寸' })
      continue
    }
    if (!meta.width) continue

    const widths = VARIANT_WIDTHS.filter((width) => width < meta.width)
    if (widths.length === 0) {
      stats.skipped += 1
      continue
    }

    for (const width of widths) {
      const output = variantPathOf(file, width)
      const fresh =
        fs.existsSync(output) &&
        fs.statSync(output).size > 0 &&
        fs.statSync(output).mtimeMs >= fs.statSync(file).mtimeMs

      if (fresh) continue
      if (DRY) {
        log(`[assets] (${index + 1}/${targets.length}) ${relOf(file)} -> ${path.basename(output)}（dry run 不执行）`)
        continue
      }

      try {
        await sharp(file, { limitInputPixels: false })
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: VARIANT_QUALITY })
          .toFile(output)

        const size = fs.statSync(output).size
        if (size === 0) throw new Error('产物是 0 字节')
        // 只有新生成的才算进收益，否则第二次跑会把已存在的体积重复累加
        stats.generated += 1
        stats.before += fs.statSync(file).size
        stats.after += size
      } catch (error) {
        stats.failed.push({ rel: `${relOf(file)} @${width}`, error: error.message })
        try {
          fs.unlinkSync(output)
        } catch {
          // 产物可能压根没写出来
        }
      }
    }
  }

  return stats
}

const main = async () => {
  if (!fs.existsSync(IMAGES_DIR)) {
    console.error(`[assets] 找不到 ${IMAGES_DIR}`)
    process.exit(1)
  }

  const allFiles = walk(IMAGES_DIR).filter((file) => !file.includes(os.sep + '.'))
  const gifs = allFiles.filter((file) => /\.gif$/i.test(file))
  const posts = fs.readdirSync(POSTS_DIR)
    .filter((file) => /\.mdx?$/i.test(file))
    .map((file) => path.join(POSTS_DIR, file))

  const before = gifs.reduce((sum, file) => sum + fs.statSync(file).size, 0)
  log(`[assets] gif ${gifs.length} 个，共 ${mb(before)}`)

  const mapping = new Map()
  const converted = []
  const failed = []

  if (!ONLY || ONLY === 'gif') {
    for (const [index, file] of gifs.entries()) {
      const rel = relOf(file)
      const progress = `(${index + 1}/${gifs.length})`

      try {
        const alpha = await hasRealAlpha(file)
        const ext = alpha ? '.webp' : '.mp4'
        const output = file.replace(/\.gif$/i, ext)

        if (DRY) {
          const kind = alpha ? '动画 WebP' : 'mp4'
          log(`[assets] ${progress} ${rel} -> ${path.basename(output)}（${kind}，dry run 不执行）`)
          mapping.set(rel, rel.replace(/\.gif$/i, ext))
          continue
        }

        // 已经转好（且产物有效）的跳过，避免重复跑整个脚本时把 137MB 再编一遍
        const reused =
          fs.existsSync(output) &&
          fs.statSync(output).size > 0 &&
          fs.statSync(output).mtimeMs >= fs.statSync(file).mtimeMs

        if (!reused) {
          // 上次失败留下的空壳先清掉，否则 ffmpeg 会因为它已存在而报错/沿用
          if (fs.existsSync(output)) fs.unlinkSync(output)
          if (alpha) await toAnimatedWebp(file, output)
          else toMp4(file, output)

          const invalid = await verifyOutput(output, !alpha)
          if (invalid) throw new Error(invalid)
        }

        const outSize = fs.statSync(output).size
        if (outSize >= fs.statSync(file).size) {
          // 压不下去就别换，免得得不偿失
          fs.unlinkSync(output)
          log(`[assets] ${progress} ${rel} 转换后没有变小，保留原文件`)
          continue
        }

        converted.push({ from: rel, to: rel.replace(/\.gif$/i, ext), before: fs.statSync(file).size, after: outSize, alpha })
        mapping.set(rel, rel.replace(/\.gif$/i, ext))
        log(`[assets] ${progress} ${rel} -> ${path.basename(output)}  ${mb(fs.statSync(file).size)} => ${mb(outSize)}`)
      } catch (error) {
        failed.push({ rel, error: error.message })
        log(`[assets] ${progress} ${rel} 失败：${error.message}`)
      }
    }
  }

  // 删原图之前再整体校验一遍：宁可少省几十兆，也不能把正文引用指向空文件
  // （dry run 不落盘，自然也没有产物可校验）
  for (const [from, to] of DRY ? [] : [...mapping]) {
    const output = path.join(IMAGES_DIR, to)
    const bad = await verifyOutput(output, to.endsWith('.mp4')).catch((error) => error.message)
    if (bad) {
      mapping.delete(from)
      try {
        fs.unlinkSync(output)
      } catch {
        // 文件可能已经被上一次失败清掉了
      }
      log(`[assets] ${from} 的产物无效（${bad}），保留原图`)
    }
  }

  const safe = converted.filter((item) => mapping.has(item.from))

  if (mapping.size > 0) {
    const changed = rewritePostRefs(posts, mapping)
    log(`[assets] 改写了 ${changed.length} 篇文章里的引用`)
  }

  if (!ONLY || ONLY === 'variant') {
    const stats = await buildVariants(allFiles)
    const tierText = VARIANT_WIDTHS.join('/')
    if (DRY) {
      log(`[assets] 分档 ${tierText}（dry run，未写入）`)
    } else {
      log(
        `[assets] 分档 ${tierText}：新生成 ${stats.generated} 个，` +
          `跳过 ${stats.skipped} 张（原图比最窄档还窄）` +
          (stats.generated > 0 ? `，${mb(stats.before)} => ${mb(stats.after)}` : '')
      )
    }
    if (stats.failed.length > 0) {
      log(`[assets] 分档失败 ${stats.failed.length} 个`)
      for (const item of stats.failed) log(`   - ${item.rel}: ${item.error}`)
    }
  }

  if (!ONLY || ONLY === 'size') {
    // 分档产物不进尺寸索引：它们不会被正文直接引用，Image 靠原图尺寸自己算档位
    const files = walk(IMAGES_DIR).filter(
      (file) => (IMAGE_EXT.test(file) || /\.mp4$/i.test(file)) && !VARIANT_FILE.test(file)
    )
    const index = await buildSizeIndex(files)

    if (!DRY) {
      fs.mkdirSync(path.dirname(SIZES_PATH), { recursive: true })
      fs.writeFileSync(SIZES_PATH, `${JSON.stringify(index, null, 2)}\n`)
    }
    log(`[assets] 尺寸索引 ${Object.keys(index).length} 条 -> ${path.relative(ROOT, SIZES_PATH)}`)
  }

  if (!DRY && safe.length > 0 && !KEEP_GIF) {
    const remove = safe.map((item) => path.join('public/images', item.from))
    execFileSync('git', ['rm', '-q', '-f', '--ignore-unmatch', '--', ...remove], { cwd: ROOT })
    log(`[assets] 已从仓库移除 ${remove.length} 个原始 gif（历史里仍可找回）`)
  }

  const after = safe.reduce((sum, item) => sum + item.after, 0)
  const saved = safe.reduce((sum, item) => sum + (item.before - item.after), 0)
  if (safe.length > 0) {
    log(`[assets] ${safe.length} 个 gif 转码完成：${mb(safe.reduce((s, i) => s + i.before, 0))} => ${mb(after)}，省下 ${mb(saved)}`)
  }
  if (failed.length > 0) {
    log(`[assets] ${failed.length} 个失败，正文引用保持原样`)
    for (const item of failed) log(`   - ${item.rel}: ${item.error}`)
  }
}

main().catch((error) => {
  console.error('[assets] 失败：', error)
  process.exit(1)
})
