'use client'
import { getMDXComponent, MDXContentProps } from "mdx-bundler/client"
import '@/assets/styles/md-el.scss'
import { Button } from '@/components/markdown/Button';
import { Image, ImageProps } from '@/components/markdown/Image'
import type { ImageSizes } from '@/components/markdown/Image'
import { Link } from '@/components/markdown/Link'
import CodeBlock from "@/components/markdown/CodeBlock";
import { useMemo } from "react";
import Code from '@/components/markdown/Code'
import {
  DPlayer,
  DPlayerProps,
  Iframe,
  IframeProps,
  Source,
  SourceProps,
  Video,
  VideoProps,
} from '@/components/markdown/media'

/**
 * 用 new Function 执行打包后的 MDX，必须放在客户端组件里：
 * 在 Server Component 中执行会把 client module 的代理对象当成普通对象序列化，
 * 触发 "Cannot access .propTypes on the server"。
 *
 * 媒体标签要单独接管：hexo 正文里的 img/video/iframe 带字符串 style、
 * 相对资源路径和未闭合的 <source>，交给统一组件处理比逐篇改原文可靠。
 * 组件依赖文章 slug 解析相对路径，所以按 slug 缓存一份，避免每次渲染重建。
 */
const componentsCache = new Map<string, MDXContentProps['components']>()

const getComponents = (
  base: string,
  sizes?: ImageSizes,
  prioritySrc?: string
): MDXContentProps['components'] => {
  const cached = componentsCache.get(base)
  if (cached) return cached

  const withBase = {
    Image: (props: ImageProps) => (
      <Image {...props} base={base} sizes={sizes} prioritySrc={prioritySrc} />
    ),
    Video: (props: VideoProps) => <Video {...props} base={base} />,
    Source: (props: SourceProps) => <Source {...props} base={base} />,
    Iframe: (props: IframeProps) => <Iframe {...props} base={base} />,
    DPlayer: (props: DPlayerProps) => <DPlayer {...props} base={base} />,
  }

  const components: MDXContentProps['components'] = {
    Button,
    a: Link,
    code: Code,
    pre: CodeBlock,
    // markdown 语法生成的图片
    img: withBase.Image,
    // 同步时被改写成组件的原始 HTML（<Video>/<Source>/<Image>/<Iframe>/<DPlayer>）
    ...withBase,
  }

  componentsCache.set(base, components)
  return components
}

const DEFAULT_LAYOUT = 'PostLayout'
interface MDXLayoutRendererProps {
  mdxSource: string
  /** 文章 slug：图片等相对路径以它为准 */
  base: string
  /** 本篇文章的图片尺寸表（服务端按 slug 过滤后传入，不进公共包） */
  sizes?: ImageSizes
  /** 正文第一张图（服务端算好），命中它的那张跳过懒加载 */
  prioritySrc?: string
}
export const MDXLayoutRenderer = ({ mdxSource, base, sizes, prioritySrc, ...rest }: MDXLayoutRendererProps) => {
  const MDXLayout = useMemo(() => getMDXComponent(mdxSource), [mdxSource])
  const components = useMemo(
    () => getComponents(base, sizes, prioritySrc),
    [base, sizes, prioritySrc]
  )
  return <MDXLayout layout={DEFAULT_LAYOUT} components={components} {...rest} />
}
