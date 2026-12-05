import { DEFAULT_PAGE_SIZE, getListWithPagination } from "@/app/feed/post"
import { Metadata } from "next"
import { EnterAnimation } from "@/components/common"
import { Card } from "@/components/layout"
import { Post } from "@/components/ui"
import Link from "next/link"
import { redirect } from "next/navigation"
import { clsxm } from "@/utils/helper"
import { PostMeta } from "@/types/post"
import { FC } from "react"

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const { page, size } = await searchParams
  const current = toNumber(page) ?? 1
  const pageSize = toNumber(size)

  // canonical 要把 size 一起带上，否则 /post?page=2&size=20 会被当成 /post?page=2 的重复页；
  // 默认每页条数不进 URL，保持和列表页的默认地址一致
  const query = new URLSearchParams()
  if (current > 1) query.set('page', String(current))
  if (pageSize && pageSize !== DEFAULT_PAGE_SIZE) query.set('size', String(pageSize))

  return {
    title: current > 1 ? `文章（第 ${current} 页）` : '文章',
    description: '按发布时间浏览全部文章',
    alternates: { canonical: query.size > 0 ? `/post?${query}` : '/post' },
  }
}

const NoArticlesMessage = () => {
  return (
    <Card className="flex-1">
      <div className="text-center text-2xl font-bold leading-10">
        <h2 className="inline-block">
          暂无文章
        </h2>
      </div>
    </Card>
  );
};

interface PostListProps {
  posts: PostMeta[];
}

const PostList: FC<PostListProps> = ({ posts }) => {
  return (
    <>
      {posts.map((post, idx) => (
        <EnterAnimation key={post.id} delay={idx / 10}>
          <Post {...post} />
        </EnterAnimation>
      ))}
    </>
  );
};

interface PaginationProps {
  pagination: {
    page: number;
    pageCount: number;
  }
}

const Pagination: FC<PaginationProps> = ({ pagination }) => {
  const { page, pageCount } = pagination
  const isFirst = page <= 1
  const isLast = page >= pageCount
  // 不用 daisyUI 的 btn：它的边框/底色取的是主题变量，和自定义的背景色几乎重合，暗色下看不出是按钮
  const getNavCn = (disabled: boolean) =>
    clsxm(
      "inline-flex items-center justify-center px-9 py-2 rounded-lg border text-sm font-semibold transition-colors",
      "border-neutral-300 text-neutral-700 hover:bg-neutral-100",
      "dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800",
      disabled && "pointer-events-none opacity-40"
    )

  return (
    <nav className="flex justify-between items-center mt-4" aria-label="分页">
      <Link
        href={`/post?page=${page - 1}`}
        className={getNavCn(isFirst)}
        aria-disabled={isFirst}
        tabIndex={isFirst ? -1 : undefined}
      >
        上一页
      </Link>
      <span className="text-sm text-neutral-500 dark:text-neutral-400">
        第 {page} / {pageCount} 页
      </span>
      <Link
        href={`/post?page=${page + 1}`}
        className={getNavCn(isLast)}
        aria-disabled={isLast}
        tabIndex={isLast ? -1 : undefined}
      >
        下一页
      </Link>
    </nav>
  );
};

interface PageProps {
  // Next 15+ 起 searchParams 为 Promise
  searchParams: Promise<{
    page?: string
    size?: string
  }>
}

const toNumber = (value?: string) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.trunc(parsed) : undefined
}

export default async function PagePostList({ searchParams }: PageProps) {
  const { page, size } = await searchParams
  const requestedPage = toNumber(page) ?? 1
  const requestedSize = toNumber(size)

  const { posts, pagination } = await getListWithPagination({
    page: requestedPage,
    size: requestedSize,
  })

  // 页码/每页条数越界时收敛到合法地址，避免同一批内容被无限 URL 重复索引
  if (requestedPage !== pagination.page) {
    redirect(pagination.page === 1 ? '/post' : `/post?page=${pagination.page}`)
  }

  if (posts.length === 0) {
    return <NoArticlesMessage />
  }

  return (
    <Card>
      <h1 className="sr-only">全部文章</h1>
      <PostList posts={posts} />
      <Pagination pagination={pagination} />
    </Card>
  )
}
