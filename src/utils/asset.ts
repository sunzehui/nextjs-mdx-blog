/** 协议、协议相对地址、站内绝对路径、锚点：一律原样返回 */
const ABSOLUTE_SRC = /^(?:[a-z][a-z0-9+.-]*:|\/\/|\/|#)/i

const safeDecode = (value: string) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/**
 * 把文章里的相对资源路径解析成 public 下的地址。
 *
 * hexo 的 post_asset_folder 会把图片写成 `<文章名>/a.png`，我们在同步时
 * 把资源目录原样搬到了 `public/images/<slug>/`，所以这里只需要补上前缀，
 * 顺便兼容作者手写的 `./` 前缀（同一个目录用不用 `./` 都出现过）。
 *
 * 注意 MDX 编译期会把中文和特殊字符百分号编码（`文章名/a.png` 会变成
 * `%E6%96%87%E7%AB%A0.../a.png`），所以要先解码再比对目录名前缀，
 * 否则会拼出 `/images/<slug>/<再编码一次的 slug>/a.png`。
 */
/**
 * Vercel 的 CDN 会把路径里的 `+` 当成空格，带 `+` 的目录（如 `配置vite+vue3+tailwindcss`）
 * 会直接 404，所以这里显式编码成 `%2B`。中文保持原样，交给浏览器自己编码。
 */
const encodePlus = (path: string) => path.replace(/\+/g, '%2B')

export const resolveAssetSrc = (src?: string, base?: string): string | undefined => {
  if (!src) return src
  if (ABSOLUTE_SRC.test(src)) return src

  const clean = safeDecode(src).replace(/^\.\//, '')
  const rest =
    base && clean.startsWith(`${base}/`) ? clean.slice(base.length + 1) : clean

  return base ? encodePlus(`/images/${base}/${rest}`) : src
}
