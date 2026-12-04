'use client'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faLink, } from '@fortawesome/free-solid-svg-icons'
import { faGithub } from '@fortawesome/free-brands-svg-icons'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { When } from '../common'
import { smoothScroll } from '@/utils/helper'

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
        <FontAwesomeIcon aria-hidden icon={faGithub} style={{ color: '#808091', }} className={'mr-1'} />
      </When>
      <When condition={linkType !== LinkType.Github}>
        <FontAwesomeIcon aria-hidden icon={faLink} style={{ color: '#808091', }} className={'mr-1'} />
      </When>
      {children}
    </a>
  )
}
