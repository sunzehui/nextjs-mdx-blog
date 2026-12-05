#!/usr/bin/env node
/**
 * 生成「只含 woff2」的 KaTeX 样式。
 *
 *   node scripts/katex-fonts.mjs
 *
 * 官方 katex.min.css 里每个 @font-face 都挂了 woff2 / woff / ttf 三份字体，
 * 打包时会被当成 60 个静态资源全部产出（woff2 只有 20 个）。现代浏览器实际
 * 只会下载 woff2，但构建产物、部署包、磁盘里躺着另外 40 个没人取的文件。
 *
 * 这里把每个 src 收成 woff2 一条，顺便把字体路径换成 public 下的绝对地址
 * （/katex/fonts/...），产物由 Next 直接当静态文件发，不再进打包器。
 *
 * 升级 katex 后重跑一次即可；输出与源文件都提交在仓库里，
 * 所以 CI 不依赖这个脚本能不能跑。
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const CSS_SRC = path.join(ROOT, 'node_modules/katex/dist/katex.min.css')
const FONT_SRC = path.join(ROOT, 'node_modules/katex/dist/fonts')
const FONT_OUT = path.join(ROOT, 'public/katex/fonts')
const CSS_OUT = path.join(ROOT, 'src/assets/styles/katex.css')
const URL_PREFIX = '/katex/fonts'

if (!fs.existsSync(CSS_SRC)) {
  console.error(`[katex] 找不到 ${CSS_SRC}，先 pnpm install`)
  process.exit(1)
}

const css = fs.readFileSync(CSS_SRC, 'utf8')
const used = new Set()

// 只动 @font-face 的 src：其余规则（字号、间距、颜色）原样保留
const output = css.replace(/(src:\s*)([^;}]+)/g, (whole, head, value) => {
  const matched = /url\(\s*['"]?([^'")]+\.woff2)['"]?\s*\)/i.exec(value)
  if (!matched) return whole
  const file = path.basename(matched[1])
  used.add(file)
  return `${head}url(${URL_PREFIX}/${file}) format("woff2")`
})

fs.mkdirSync(FONT_OUT, { recursive: true })

let copied = 0
for (const file of used) {
  const source = path.join(FONT_SRC, file)
  const target = path.join(FONT_OUT, file)
  if (!fs.existsSync(source)) {
    console.warn(`[katex] 样式引用了不存在的字体：${file}`)
    continue
  }
  const same =
    fs.existsSync(target) && fs.statSync(target).size === fs.statSync(source).size
  if (same) continue
  fs.copyFileSync(source, target)
  copied += 1
}

fs.writeFileSync(
  CSS_OUT,
  `/* 由 scripts/katex-fonts.mjs 生成，请勿手改（升级 katex 后重跑） */\n${output}`
)

const bytes = [...used].reduce((sum, file) => {
  const target = path.join(FONT_OUT, file)
  return sum + (fs.existsSync(target) ? fs.statSync(target).size : 0)
}, 0)

console.log(
  `[katex] ${used.size} 个 woff2（${(bytes / 1024).toFixed(0)}KB），新拷贝 ${copied} 个 -> public/katex/fonts`
)
console.log(`[katex] 样式写入 ${path.relative(ROOT, CSS_OUT)}`)
