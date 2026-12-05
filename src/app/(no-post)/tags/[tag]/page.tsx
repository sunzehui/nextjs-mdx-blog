import { getList, getTags, resolveTag } from "@/app/feed/post";
import { notFound } from "next/navigation";
import { Card } from "@/components/layout";
import { Post } from "@/components/ui";
import { EnterAnimation } from "@/components/common";
import { PostMeta } from "@/types/post";

/** 坏掉的 percent 串（比如手敲错的链接）解码会抛错，此时原样返回 */
const decodeOrRaw = (value: string) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}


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
  const { tag: rawTag } = await params
  // 参数可能是编码过的（预渲染阶段），先还原成真实标签名再查文章
  const tag = resolveTag(rawTag, await getTags())
  // 标签不存在、或该标签下已经没有文章时，都按 404 处理，避免出现空列表页
  const posts = tag ? await getList(tag) : []
  if (!tag || posts.length === 0) return notFound()

  return (
    <>
      <TagInfo tag={tag} posts={posts} />
      <PostList posts={posts} />
    </>
  )
}

export const generateMetadata = async ({ params }: PageProps) => {
  const { tag: rawTag } = await params
  // 解析不到真实标签时（404），标题退回解码后的原文，至少不是一个百分号串
  const tag = resolveTag(rawTag, await getTags()) ?? decodeOrRaw(rawTag)

  return {
    title: `标签：${tag}`,
    description: `标签「${tag}」下的全部文章`,
    alternates: { canonical: `/tags/${encodeURIComponent(tag)}` }
  }
}

export const generateStaticParams = async () => {
  const tags = await getTags()

  // 只给真的有文章的标签出页面：count 为 0 的标签点进去只会是空列表
  // （getTags 本身只统计可见文章，这里再挡一层，避免以后改动引入空标签页）
  return tags
    .filter((tag) => tag.count > 0)
    .map((tag) => ({
      // 这里必须给原始标签名，引号/百分号等编码交给路由层处理；
      // 页面里再用 resolveTag 把编码后的参数还原回来
      tag: tag.name,
    }))
}

