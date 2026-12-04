import { EnterAnimation } from '@/components/common'
import { Card } from '@/components/layout'
import { FRIEND_LINKS } from '@/data/links'
import { Metadata } from 'next'

export const metadata: Metadata = {
  title: '友链',
  description: '经常串门的博客',
  alternates: { canonical: '/links' }
}

export default function Page() {
  return (
    <Card>
      <EnterAnimation>
        <div>
          <h1 className="text-zinc-800 dark:text-zinc-200">友链</h1>
          <p className="mt-2 text-neutral-500 dark:text-neutral-400 text-sm">
            共 {FRIEND_LINKS.length} 位朋友，欢迎交换链接。
          </p>

          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {FRIEND_LINKS.map((friend) => (
              <li key={friend.link}>
                <a
                  href={friend.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 p-3 rounded-lg border border-slate-200/70 dark:border-slate-700/70 hover:border-blue-400 dark:hover:border-blue-500 transition-colors"
                >
                  {/* 头像来自 hexo 的静态资源，尺寸很小，不走 next/image */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={friend.avatar}
                    alt={`${friend.name} 的头像`}
                    width={44}
                    height={44}
                    loading="lazy"
                    decoding="async"
                    className="w-11 h-11 rounded-full object-cover shrink-0"
                  />
                  <span className="min-w-0">
                    <span className="block text-zinc-800 dark:text-zinc-200 truncate">
                      {friend.name}
                    </span>
                    <span className="block text-sm text-neutral-500 dark:text-neutral-400 truncate">
                      {friend.description}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </EnterAnimation>
    </Card>
  )
}
