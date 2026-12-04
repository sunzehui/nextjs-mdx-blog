import { EnterAnimation } from "@/components/common"
import { Card } from "@/components/layout"
import { PostMeta } from "@/types/post"
import { dateFormat } from "@/utils/time"
import { Metadata } from "next"
import Link from "next/link"
import { FC } from "react"
import { Archives, getArchives } from "@app/feed/post"

export const metadata: Metadata = {
  title: '归档',
  description: '按年份浏览全部文章',
  alternates: { canonical: '/archives' }
}

interface RecordProps {
  post: PostMeta
}
const Record: FC<RecordProps> = ({ post }) => {
  return (
    <div className="gap-2 flex">
      <div className="w-24 text-zinc-500 dark:text-zinc-400 text-base font-normal leading-relaxed flex-shrink-0">
        {dateFormat(post.date)}
      </div>
      <Link href={`/post/${post.id}`}
        className="inline-block  text-black dark:text-white text-base font-normal leading-relaxed hover-underline  break-all flex-grow ">
        {post.title}
      </Link>
    </div >
  )
}

interface TitleProps {
  year: string
  num: number
}
const Title: FC<TitleProps> = ({ year, num }) => {
  return (
    <div className="Title  justify-start items-end inline-flex  ">
      <span className="text-black dark:text-white text-3xl font-bold leading-none">{year}</span>
      <div className="ml-2 text-neutral-500 dark:text-neutral-400 text-base font-normal leading-none">[{num}]</div>
    </div>
  )
}

interface YearProps {
  year: string
  posts: PostMeta[]
}
const Year: FC<YearProps> = ({ year, posts }) => {
  return (
    <div className="Year self-stretch  flex-col justify-start items-start gap-2.5 flex">
      <EnterAnimation >
        <Title year={year} num={posts.length} />
      </EnterAnimation>
      {
        posts.map((post, idx) => {
          return (
            <EnterAnimation key={post.id} delay={Math.min(2, 0.1 + idx / 10)}>
              <Record key={post.id} post={post} />
            </EnterAnimation>
          )
        })
      }
    </div>
  )
}

interface YearsProps {
  years: string[];
  archives: Archives;
}
const Years: FC<YearsProps> = ({ years, archives }) => {
  return (
    <>
      {years.map((year) => {
        const posts = archives[year];
        return <Year key={year} year={year} posts={posts} />;
      })}
    </>
  );
};
export default async function Page() {
  const archives = await getArchives()
  const years = Object.keys(archives).sort((a, b) => parseInt(b) - parseInt(a))
  return (
    <Card className={`flex flex-col gap-10`}>
      <h1 className="sr-only">文章归档</h1>
      <Years years={years} archives={archives} />
    </Card>
  )
}
