'use client'
import '@/assets/styles/components/image.scss'
import { CSSProperties, KeyboardEvent, lazy, Suspense, useState } from 'react'
import { resolveAssetSrc } from '@/utils/asset'
import { normalizeStyle } from '@/utils/style'
import VARIANT_CONFIG from '@/data/image-variants.json'

/** 大图预览按需加载：它是整篇里唯一需要用户点击才用得到的能力 */
const PhotoViewer = lazy(() => import('./photo-viewer'))

/** 图片的真实像素（`/images/<slug>/a.png` -> [w, h]），由文章页在服务端查表后传进来 */
export type ImageSizes = Record<string, [number, number] | undefined>

/** 分档宽度与 scripts/optimize-assets.mjs 共用 src/data/image-variants.json，避免两边算错 */
const VARIANT_WIDTHS = [...VARIANT_CONFIG.widths].sort((a, b) => a - b)

/** 内容区最大渲染宽度，srcset 的 sizes 与它保持一致 */
const CONTENT_WIDTH = 700

/** `a.png` -> `a.960.webp`，与脚本里的 variantPathOf 是同一套规则 */
const variantSrc = (src: string, width: number) =>
  src.replace(/\.(jpe?g|png)$/i, `.${width}.webp`)

/**
 * 只给「站内、且查得到真实像素」的图出 srcset：
 * 外链图没有尺寸表，宽度声明可能不准，宁可让浏览器直接取原图。
 */
const srcSetOf = (src: string, naturalWidth?: number) => {
  if (!naturalWidth || !src.startsWith('/images/')) return undefined
  const widths = VARIANT_WIDTHS.filter((width) => width < naturalWidth)
  if (widths.length === 0) return undefined
  return widths.map((width) => `${variantSrc(src, width)} ${width}w`).join(', ')
}

export interface ImageProps {
  src?: string
  alt?: string
  title?: string
  /** 同步脚本会按真实像素补上宽高，用于占位、消除加载时的高度跳动 */
  width?: number | string
  height?: number | string
  className?: string
  style?: CSSProperties | string
  /** 文章 slug，用于把相对的 `<文章名>/a.png` 解析到 /images/<slug>/ */
  base?: string
  /** 当前文章的图片尺寸表，用来补 width/height（消除图片加载时的高度跳动） */
  sizes?: ImageSizes
  /** 文章首图：跳过懒加载并让浏览器优先取，否则 LCP 会被 loading=lazy 往后拖 */
  priority?: boolean
  /** 文章首图地址（服务端算好传进来），命中的那张自动按 priority 处理 */
  prioritySrc?: string
}

export const Image: Component<ImageProps> = (props) => {
  const {
    src = '',
    alt = '',
    title,
    width,
    height,
    className,
    style,
    base,
    sizes,
    priority,
    prioritySrc,
  } = props
  // 收藏夹里带过来的标题会残留 ¡ 前缀，展示前清掉
  const cleanAlt = alt.replace(/^[¡!]/, '')
  const resolved = resolveAssetSrc(src, base) ?? ''
  const [previewOpen, setPreviewOpen] = useState(false)
  // 正文没写尺寸时用扫描出来的真实像素兜底
  const [naturalWidth, naturalHeight] = sizes?.[resolved] ?? []
  const resolvedWidth = width ?? naturalWidth
  const resolvedHeight = height ?? naturalHeight
  // 分档按原图真实像素算，不能用手写的 width（那可能只是显示尺寸）
  const srcSet = srcSetOf(resolved, naturalWidth)
  const sizesAttr = srcSet ? `(max-width: ${CONTENT_WIDTH}px) 100vw, ${CONTENT_WIDTH}px` : undefined
  const isPriority = priority || (!!prioritySrc && resolved === prioritySrc)

  // 正文里的 gif 已被 scripts/optimize-assets.mjs 转成 mp4（体积只有 1/5 左右），
  // 这里按「动图」的方式播：静音、循环、自动播放，不给控制条
  if (resolved.endsWith('.mp4')) {
    return (
      <video
        src={resolved}
        width={resolvedWidth}
        height={resolvedHeight}
        playsInline
        muted
        loop
        autoPlay
        preload={isPriority ? 'auto' : 'metadata'}
        className="my-2 h-auto max-w-full rounded"
      />
    )
  }

  const handleImageLoadFail = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    (e.target as HTMLImageElement).classList.add('error')
  }

  // 图片本身是点击热区，键盘用户也得能打开预览，否则这个功能只有鼠标能用
  const openPreview = () => setPreviewOpen(true)
  const onKeyDown = (event: KeyboardEvent<HTMLImageElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    openPreview()
  }

  const img = (
    // MDX 里的图片来自任意域名、也没有固定尺寸，走 next/image 需要预先配置远端白名单，
    // 这里保留原生 img 并显式声明懒加载与解码策略；懒加载直接用浏览器原生的
    // loading="lazy"，不再额外包一层 IntersectionObserver 客户端组件
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolved}
      srcSet={srcSet}
      sizes={sizesAttr}
      alt={cleanAlt}
      title={title}
      width={resolvedWidth}
      height={resolvedHeight}
      loading={isPriority ? 'eager' : 'lazy'}
      fetchPriority={isPriority ? 'high' : 'auto'}
      decoding="async"
      referrerPolicy="no-referrer"
      role="button"
      tabIndex={0}
      aria-label={`查看大图${cleanAlt ? `：${cleanAlt}` : ''}`}
      onClick={openPreview}
      onKeyDown={onKeyDown}
      className={[
        'my-2 h-auto max-w-full cursor-zoom-in',
        // 键盘聚焦时给个可见轮廓，鼠标点击不显示
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={normalizeStyle(style)}
      onError={handleImageLoadFail}
    />
  )

  return (
    <>
      {/* picture 只是给浏览器多一个 WebP 候选，不支持时自动落回下面的原图 */}
      {srcSet ? (
        <picture>
          <source type="image/webp" srcSet={srcSet} sizes={sizesAttr} />
          {img}
        </picture>
      ) : (
        img
      )}
      {previewOpen ? (
        <Suspense fallback={null}>
          <PhotoViewer src={resolved} onClose={() => setPreviewOpen(false)} />
        </Suspense>
      ) : null}
    </>
  )
}
