import { GapPoint, Tag } from '@/components/ui';
import { dateFormat, durationFormat } from '@/utils/time';
import { EnterAnimation } from '@/components/common';
import { getAllPostsMeta, getPost } from '@/lib/mdx';
import { FC, ReactNode } from 'react';
import { notFound } from 'next/navigation'
import { PostMeta } from '@/types/post';
import { Card } from '@/components/layout';
import TableOfContent from '@/components/ui/table-of-content';
import RightSide from '@/components/layout/right-side';
import Footer from '@/components/layout/footer';
import Header from '@/components/layout/header';
import Link from 'next/link';

interface PostHeaderProps {
  post: PostMeta
}

const PostHeader: FC<PostHeaderProps> = ({ post }) => {
  return (
    <div>
      <h1 className="w-full text-zinc-800 dark:text-zinc-200 ">
        {post.title}
      </h1>
      <div className="text-neutral-500 dark:text-neutral-400 text-md font-light ">
        发布日期：
        <time dateTime={dateFormat(post.date) ?? undefined}>
          {dateFormat(post.date)}
        </time>
        <GapPoint />
        {durationFormat(post.readingTime.time)}
        <GapPoint />
        {post.readingTime.words}字
      </div>
      {post.desc && !post.descInBody ? <p className='mt-5'>{post.desc}</p> : null}
      <span className='h-px bg-slate-300 dark:bg-slate-700'></span>
    </div>
  )
}

const PostFooter = ({ post }: { post: PostMeta }) => {
  return (
    <div className="w-full justify-between items-start inline-flex">
      <div className="w-full py-[3px] flex flex-wrap">
        {
          post.tags.length === 0 && <Tag val={'未归档'} />
        }
        {
          post.tags.map((tag) => (
            <Tag key={tag} val={tag} />
          ))
        }
      </div>
    </div>
  )
}

interface PostNavProps {
  newer: PostMeta | null
  older: PostMeta | null
}
const PostNav: FC<PostNavProps> = ({ newer, older }) => {
  if (!newer && !older) return null

  return (
    <nav className="mt-8 pt-4 border-t border-slate-200/60 dark:border-slate-700/60 flex flex-col gap-2 text-sm" aria-label="文章导航">
      {newer ? (
        <Link href={`/post/${newer.id}`} className="hover-underline break-all">
          <span className="text-neutral-500 dark:text-neutral-400">较新一篇：</span>
          {newer.title}
        </Link>
      ) : null}
      {older ? (
        <Link href={`/post/${older.id}`} className="hover-underline break-all">
          <span className="text-neutral-500 dark:text-neutral-400">较早一篇：</span>
          {older.title}
        </Link>
      ) : null}
    </nav>
  )
}

const RELATED_COUNT = 3

/**
 * 相关文章：先按「共同标签数」排，同样多再按时间新旧。
 * 共同标签不足 3 篇时用最近的文章补齐——小节文章下面空着比给几篇不相关更差。
 */
const pickRelated = (metas: PostMeta[], current: PostMeta, count: number) => {
  const scored = metas
    .filter((meta) => meta.id !== current.id)
    .map((meta) => ({
      meta,
      shared: meta.tags.filter((tag) => current.tags.includes(tag)).length,
    }))
    .sort((a, b) => b.shared - a.shared || b.meta.timestamp - a.meta.timestamp)

  const related = scored.filter((item) => item.shared > 0).slice(0, count).map((item) => item.meta)
  if (related.length < count) {
    for (const item of scored) {
      if (related.length >= count) break
      if (related.includes(item.meta)) continue
      related.push(item.meta)
    }
  }
  return related
}

const RelatedPosts = ({ posts }: { posts: PostMeta[] }) => {
  if (posts.length === 0) return null

  return (
    <nav
      aria-label="相关文章"
      className="mt-8 pt-4 border-t border-slate-200/60 dark:border-slate-700/60"
    >
      <h2 className="text-sm font-semibold text-neutral-600 dark:text-neutral-300">相关文章</h2>
      <ul className="mt-2 flex flex-col gap-1.5 text-sm">
        {posts.map((item) => (
          <li key={item.id}>
            <Link href={`/post/${item.id}`} className="hover-underline break-all">
              {item.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

interface PageParams {
  id: string
}

interface PostLayoutProps {
  // Next 15+ 起动态路由参数为 Promise
  params: Promise<PageParams>;
  children: ReactNode
}

export default async function PagePostDetail({
  params,
  children
}: PostLayoutProps) {
  const { id: rawId } = await params
  // @TODO: 适配旧版blog的 .html 后缀，待废弃后删除
  const id = rawId.endsWith('.html') ? rawId.slice(0, -5) : rawId

  const postPayload = await getPost(id).catch(() => notFound())
  const post = postPayload.meta

  const metas = await getAllPostsMeta()
  const currentIndex = metas.findIndex(meta => meta.id === post.id)
  const newer = currentIndex > 0 ? metas[currentIndex - 1] : null
  const older = currentIndex >= 0 && currentIndex < metas.length - 1 ? metas[currentIndex + 1] : null
  const related = pickRelated(metas, post, RELATED_COUNT)

  return (
    <>
      <Header />
      <main className='flex blog-container mx-auto flex-col sm:flex-row'>
        <div className="flex-1 min-w-0 desktop:pr-6 pr-3 pb-3">
          <Card>
            <EnterAnimation>
              <PostHeader post={post} />
              {children}
              <PostFooter post={post} />
              <PostNav newer={newer} older={older} />
              <RelatedPosts posts={related} />
            </EnterAnimation>
          </Card>
        </div>
        <RightSide mode="reading">
          <TableOfContent />
        </RightSide>
      </main>
      <Footer />
    </>
  )
}
