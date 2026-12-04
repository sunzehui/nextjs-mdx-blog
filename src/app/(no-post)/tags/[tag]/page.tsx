import { getList, getTags } from "@/app/feed/post";
import { notFound } from "next/navigation";
import { Card } from "@/components/layout";
import { Post } from "@/components/ui";
import { EnterAnimation } from "@/components/common";
import { PostMeta } from "@/types/post";


interface TagInfoProps {
  tag: string;
  posts: PostMeta[];
}

function TagInfo({ tag, posts }: TagInfoProps) {
  return (
    <Card className="shadow-[0_8px_30px_rgb(0,0,0,0.12)] mb-2 h-16 flex items-center">
      <EnterAnimation>
        <div className="flex items-end">
          <span className="px-3 text-2xl ">
            标签：{tag}
          </span>
          <span className="text-font-secondary dark:text-neutral-400">
            共{posts.length}篇文章
          </span>
        </div>
      </EnterAnimation>
    </Card>
  )
}
function PostList({ posts }: { posts: PostMeta[] }) {
  return (
    <Card>
      <EnterAnimation delay={.2}>
        <div className="post-list px-2 ">
          {
            posts.map((post: PostMeta, idx: number) => {
              return (
                <Post key={post.id} {...post} />
              )
            })
          }
        </div>
      </EnterAnimation>
    </Card>
  )
}
interface PageParams {
  tag: string
}

interface PageProps {
  // Next 15+ 起动态路由参数为 Promise
  params: Promise<PageParams>
}

export default async function Page({ params }: PageProps) {
  const { tag } = await params

  const posts = await getList(tag)
  if(!posts.length) return notFound()

  return (
    <>
      <TagInfo tag={tag} posts={posts} />
      <PostList posts={posts} />
    </>
  )
}

export const generateMetadata = async ({ params }: PageProps) => {
  const { tag } = await params

  return {
    title: `标签：${tag}`,
    description: `标签「${tag}」下的全部文章`,
    alternates: { canonical: `/tags/${encodeURIComponent(tag)}` }
  }
}

export const generateStaticParams = async () => {
  // Get all tags
  const tags = await getTags()

  // Return static params
  return tags.map(tag => {
    return {
      tag: tag.name
    }
  })
}

