'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { When } from '../common'
import { smoothScroll } from '@/utils/helper'

/**
 * 正文链接前的两个小图标。以前用 FontAwesome，为了两个 12px 的图形要引入
 * 4 个包 + 一份全局 CSS；这里直接内联，颜色跟着 currentColor 走。
 */
const iconClassName = 'mr-1 inline-block h-[0.9em] w-[0.9em] shrink-0 align-[-0.08em] text-[#808091]'

const GithubIcon = () => (
  <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className={iconClassName}>
    <path d="M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.41-5.25 5.69.41.36.78 1.06.78 2.14 0 1.54-.01 2.78-.01 3.16 0 .31.21.68.8.56C20.71 21.39 24 17.08 24 12c0-6.27-5.23-11.5-11.5-11.5z" />
  </svg>
)

const LinkIcon = () => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    className={iconClassName}
  >
    <path d="M10.4 13.6a4.3 4.3 0 0 0 6.1 0l2.9-2.9a4.3 4.3 0 0 0-6.1-6.1l-1.4 1.4" />
    <path d="M13.6 10.4a4.3 4.3 0 0 0-6.1 0l-2.9 2.9a4.3 4.3 0 0 0 6.1 6.1l1.4-1.4" />
  </svg>
)

enum LinkType {
  Relative,
  InSite,
  OutSite,
  Github,
  Hash
}

const IN_SITE_SECTIONS = ['post', 'tags', 'archives']

const parseUrl = (href: string): URL | null => {
  try {
    return new URL(href, window.location.href)
  } catch {
    return null
  }
}

function checkLinkType(href: string): LinkType {
  if (href.startsWith('#')) return LinkType.Hash
  if (href.startsWith('/')) return LinkType.Relative

  const url = parseUrl(href)
  // mailto:、tel: 或无法解析的链接都交给浏览器默认行为
  if (!url) return LinkType.OutSite
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return LinkType.OutSite

  if (url.host === window.location.host) {
    const headPath = url.pathname.split('/').filter(Boolean)[0]
    return IN_SITE_SECTIONS.includes(headPath) ? LinkType.InSite : LinkType.Relative
  }
  if (url.host === 'github.com') return LinkType.Github
  return LinkType.OutSite
}

interface MarkdownLinkProps {
  href?: string
  children?: React.ReactNode
  className?: string
}

export const Link = ({ href, children, className }: MarkdownLinkProps) => {
  const router = useRouter()
  // null 表示还没判断出类型（首屏），此时按普通链接渲染，避免水合前后属性不一致
  const [linkType, setLinkType] = useState<LinkType | null>(null)

  useEffect(() => {
    if (href) setLinkType(checkLinkType(href))
  }, [href])

  if (!href) return <span>{children}</span>

  // 标题锚点由 rehype-autolink-headings 生成，交给 .markdown-body .anchor 控制样式，
  // 不能套用正文链接的图标与下划线
  if (className?.split(/\s+/).includes('anchor')) {
    return <a href={href} className={className}>{children}</a>
  }

  const isExternal = linkType === LinkType.Github || linkType === LinkType.OutSite

  const handleUrlRedirect = (e: React.MouseEvent<HTMLAnchorElement, MouseEvent>) => {
    if (isExternal) return

    if (linkType === LinkType.Hash) {
      e.preventDefault()
      smoothScroll(href)
      return
    }

    if (linkType === LinkType.Relative) {
      e.preventDefault()
      router.push(href)
      return
    }

    if (linkType === LinkType.InSite) {
      e.preventDefault()
      const url = parseUrl(href)
      if (url) router.push(`${url.pathname}${url.search}${url.hash}`)
    }
  }

  return (
    <a href={href}
      target={isExternal ? '_blank' : undefined}
      rel={isExternal ? 'noopener noreferrer' : undefined}
      onClick={handleUrlRedirect}
      className={'border-b border-blue-400 pb-1 hover:bg-blue-200 hover:border-none hover:shadow-[rgba(17,_17,_26,_0.1)_0px_0px_16px] hover:rounded-md transition-all duration-300'}>

      <When condition={linkType === LinkType.Github}>
        <GithubIcon />
      </When>
      <When condition={linkType !== LinkType.Github}>
        <LinkIcon />
      </When>
      {children}
    </a>
  )
}
