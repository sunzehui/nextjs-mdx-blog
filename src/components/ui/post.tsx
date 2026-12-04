import Link from "next/link"
import { TimeBar, Tag } from "@/components/ui"

export interface PostProps {
  id: number | string
  title: string
  desc: string
  tags?: string[]
  date: Date
}
export const Post = ({ title, desc, tags = [], date, id }: PostProps) => {
  return (
    <div className="mb-3 flex flex-col gap-1">
      <Link href={`/post/${id}`}>
        <h2 className="cursor-pointer text-zinc-800 dark:text-zinc-200 leading-10">
          {title}
        </h2>
      </Link>
      <div className="w-full max-h-[90px] justify-start line-clamp-3 gap-2.5 text-zinc-800 dark:text-base-content text-md font-normal leading-[30px]">
        {desc}
      </div>
      <div className="flex flex-wrap items-center">
        <TimeBar time={date} />

        {tags.length === 0 && <Tag val={'未归档'} />}
        {tags.slice(0, 4).map((tag) => (
          <Tag key={tag} val={tag} />
        ))}
        {tags.length > 4 && <Tag isMore />}
      </div>
    </div>
  )
}
