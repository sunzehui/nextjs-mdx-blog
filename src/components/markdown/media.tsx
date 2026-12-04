'use client'
import { CSSProperties, VideoHTMLAttributes, IframeHTMLAttributes } from 'react'
import { resolveAssetSrc } from '@/utils/asset'
import { normalizeStyle } from '@/utils/style'

interface AssetBase {
  /** 文章 slug，用于解析相对资源路径 */
  base?: string
}

type StyleProp = CSSProperties | string

export interface VideoProps
  extends Omit<VideoHTMLAttributes<HTMLVideoElement>, 'style'>,
    AssetBase {
  style?: StyleProp
}

/**
 * hexo 正文里的 `<video>` 带一串字符串属性（muted="muted"、style="width:100%"），
 * 这里统一接住：style 解析成对象，src 解析成 public 下的地址，
 * 剩下属性原样透传（`<source>` 子元素由 Source 组件负责解析）。
 */
export const Video: Component<VideoProps> = (props) => {
  const { base, src, style, className, children, ...rest } = props

  return (
    <video
      {...rest}
      src={typeof src === 'string' ? resolveAssetSrc(src, base) : src}
      style={normalizeStyle(style)}
      preload="metadata"
      playsInline
      className={['my-2 max-w-full rounded', className].filter(Boolean).join(' ')}
    >
      {children}
    </video>
  )
}

export interface SourceProps extends AssetBase {
  src?: string
  type?: string
}

/** `<video><source src=...></video>` 里的相对路径同样要解析 */
export const Source: Component<SourceProps> = ({ base, src, ...rest }) => (
  <source {...rest} src={resolveAssetSrc(src, base)} />
)

export interface IframeProps
  extends Omit<IframeHTMLAttributes<HTMLIFrameElement>, 'style'>,
    AssetBase {
  style?: StyleProp
}

export const Iframe: Component<IframeProps> = (props) => {
  const { base, src, style, className, ...rest } = props

  return (
    <iframe
      {...rest}
      src={resolveAssetSrc(src, base)}
      style={normalizeStyle(style)}
      loading="lazy"
      className={[
        'my-2 w-full rounded border border-slate-200/60 dark:border-slate-700/60',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    />
  )
}

export interface DPlayerProps extends AssetBase {
  /** 播放器地址，和 hexo 的 `{% dplayer "url=..." %}` 对应 */
  url?: string
  poster?: string
}

/** hexo 的 dplayer 标签在同步时被改写成 <DPlayer url="..." />，这里退回原生 video */
export const DPlayer: Component<DPlayerProps> = ({ base, url, poster }) => (
  <Video base={base} src={url} poster={poster} controls className="my-2 max-w-full rounded" />
)
