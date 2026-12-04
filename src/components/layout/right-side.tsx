import { Archives, getArchives, getTags } from "@/app/feed/post"
import Link from "next/link"
import { PropsWithChildren } from "react"
import { Card } from "./card"
import { Tag } from '@/types/tag'

interface TagProps {
  tags: Tag[]
}
const TagCard = ({ tags }: TagProps) => {
  return (
      <Card title={'标签'}>
        <div className="tag-group max-h-[40vh] overflow-y-auto">
          {tags.map((tag) => (
            <Link
              className="inline-block leading-none text-md mr-2 py-2 hover-underline"
              key={tag.name} href={`/tags/${encodeURIComponent(tag.name)}`} >
              #{tag.name}
            </Link>
          ))}
        </div>
      </Card>
  )
}

interface ArchiveCardProps {
  archives: Archives
}
const ArchiveCard = ({ archives }: ArchiveCardProps) => {
  const years = Object.keys(archives).sort((a, b) => parseInt(b) - parseInt(a))

  return (
    <Card title='归档'>
      {
        years.map((year) => (
          <Link key={year} href={'/archives/'} className='flex justify-between items-center text-sm px-2 rounded-xl transition duration-300 py-1 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-500/10'>
            <span className='year'>{year}</span>
            <span className='num bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-100 rounded-xl px-3'>{archives[year].length}</span>
          </Link>
        ))
      }
    </Card>


  )
}

const RightSide = async (props: PropsWithChildren) => {
  const tags = await getTags()
  const archives = await getArchives()

  return (
    <aside aria-label="站点信息" className="flex flex-col gap-5 sticky top-5 h-full w-[260px] shrink-0">
      <ArchiveCard archives={archives} />
      <TagCard tags={tags} />
      {props.children}
    </aside>
  )
}

export default RightSide
