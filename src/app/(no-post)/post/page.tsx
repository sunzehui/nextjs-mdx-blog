import { getListWithPagination } from "@/app/feed/post"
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
  const { page } = await searchParams
  const current = toNumber(page) ?? 1

  return {
    title: current > 1 ? `文章（第 ${current} 页）` : '文章',
    description: '按发布时间浏览全部文章',
    alternates: { canonical: current > 1 ? `/post?page=${current}` : '/post' },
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
  const getNavCn = (disabled: boolean) =>
    clsxm("btn px-9", disabled && "pointer-events-none opacity-50")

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
      <span className="text-sm text-neutral-500">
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
