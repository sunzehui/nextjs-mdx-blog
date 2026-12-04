'use client'
import { LazyLoad } from "../common/lazyload"
import { PhotoProvider, PhotoView } from 'react-photo-view';
import 'react-photo-view/dist/react-photo-view.css';
import '@/assets/styles/components/image.scss'
import { CSSProperties } from 'react'
import { resolveAssetSrc } from '@/utils/asset'
import { normalizeStyle } from '@/utils/style'

export interface ImageProps {
  src?: string
  alt?: string
  title?: string
  width?: number | string
  height?: number | string
  className?: string
  style?: CSSProperties | string
  /** 文章 slug，用于把相对的 `<文章名>/a.png` 解析到 /images/<slug>/ */
  base?: string
}

export const Image: Component<ImageProps> = (props) => {
  const { src = '', alt = '', title, width, height, className, style, base } = props
  // 收藏夹里带过来的标题会残留 ¡ 前缀，展示前清掉
  const cleanAlt = alt.replace(/^[¡!]/, '')
  const resolved = resolveAssetSrc(src, base) ?? ''

  if (resolved.endsWith('.mp4')) {
    return (
      <video
        src={resolved}
        controls
        playsInline
        muted
        loop
        autoPlay
        preload="metadata"
        className="my-2 max-w-full rounded"
      />
    )
  }

  const handleImageLoadFail = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    (e.target as HTMLImageElement).classList.add('error')
  }

  return (
    <LazyLoad placeholder={'loading...'}>
      <PhotoProvider>
        <PhotoView src={resolved}>
          {/* MDX 里的图片来自任意域名、也没有固定尺寸，走 next/image 需要预先配置远端白名单，
              这里保留原生 img 并显式声明懒加载与解码策略 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resolved}
            alt={cleanAlt}
            title={title}
            width={width}
            height={height}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className={['my-2 h-auto max-w-full', className].filter(Boolean).join(' ')}
            style={normalizeStyle(style)}
            onError={handleImageLoadFail}
          />
        </PhotoView>
      </PhotoProvider>
    </LazyLoad>
  )
}
