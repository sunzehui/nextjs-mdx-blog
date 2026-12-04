import { EnterAnimation } from '@/components/common'
import { Card } from '@/components/layout'
import { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: '关于',
  description: '关于孙泽辉，以及这个站点是怎么搭起来的',
  alternates: { canonical: '/about' }
}

const Profile = [
  '打工人',
  '喜欢 JavaScript',
  '喜欢生活',
  '喜欢骑行（骑共享单车，目前不打算入圈。。）'
]

export default function Page() {
  return (
    <Card>
      <EnterAnimation>
        <article className="markdown-body break-words whitespace-normal">
          <h1 className="sr-only">关于</h1>

          <h2>关于我</h2>
          <ul>
            {Profile.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>

          <h2>关于本站</h2>
          <p>
            之前用 <code>Volantis</code>{' '}
            主题，不得不承认很好看，唯一缺点就是首屏渲染过慢，是一款优秀的{' '}
            <code>hexo</code> 主题。
          </p>
          <p>
            后来换成 <code>keep</code>，支持 <code>pjax</code>
            ，响应速度也很快，没有其他杂七杂八的，很不错。
          </p>
          <p>
            现在整站用 Next.js + MDX 重写，文章从 hexo 迁移过来，正文内容一字未改，见{' '}
            <Link href="/post">文章列表</Link>。
          </p>
        </article>
      </EnterAnimation>
    </Card>
  )
}
