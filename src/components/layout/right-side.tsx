import { Archives, getArchives, getTags } from "@/app/feed/post"
import Link from "next/link"
import { PropsWithChildren } from "react"
import { Card } from "./card"
import CollapsibleCard from "./collapsible-card"
import { clsxm } from "@/utils/helper"
import { Tag } from '@/types/tag'

interface TagProps {
  tags: Tag[]
}

/** 标签列表本体。capped 是「限高 + 自己内部滚动」，只在页面本身不滚的侧栏里用 */
const TagList = ({ tags, capped = true }: TagProps & { capped?: boolean }) => {
  return (
    <div className={clsxm('tag-group', capped && 'max-h-[40vh] overflow-y-auto')}>
      {tags.map((tag) => (
        <Link
          className="inline-block leading-none text-md mr-2 py-2 hover-underline"
          key={tag.name} href={`/tags/${encodeURIComponent(tag.name)}`} >
          #{tag.name}
        </Link>
      ))}
    </div>
  )
}

const TagCard = ({ tags }: TagProps) => {
  return (
    <Card title={'标签'}>
      <TagList tags={tags} />
    </Card>
  )
}

interface ArchiveCardProps {
  archives: Archives
}

const ArchiveList = ({ archives }: ArchiveCardProps) => {
  const years = Object.keys(archives).sort((a, b) => parseInt(b) - parseInt(a))

  return (
    <>
      {
        years.map((year) => (
          <Link key={year} href={'/archives/'} className='flex justify-between items-center text-sm px-2 rounded-xl transition duration-300 py-1 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-500/10'>
            <span className='year'>{year}</span>
            <span className='num bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-100 rounded-xl px-3'>{archives[year].length}</span>
          </Link>
        ))
      }
    </>
  )
}

const ArchiveCard = ({ archives }: ArchiveCardProps) => {
  return (
    <Card title='归档'>
      <ArchiveList archives={archives} />
    </Card>
  )
}

interface RightSideProps {
  /**
   * reading：文章页。侧栏要和文章目录抢高度，所以归档 / 标签默认收起，
   * 整栏高度封在视口内——sticky 吸顶的元素一旦比视口高，超出的部分就永远滚不上来。
   */
  mode?: 'default' | 'reading'
}

const RightSide = async ({ children, mode = 'default' }: PropsWithChildren<RightSideProps>) => {
  const tags = await getTags()
  const archives = await getArchives()
  const isReading = mode === 'reading'

  // 小屏时 main 是 flex-col，写死 260px 会让侧栏缩成正文下方的一条窄列；
  // 通栏排在正文之后，sm 以上才切成固定宽度的右栏并吸顶
  return (
    <aside
      aria-label="站点信息"
      className={clsxm(
        'flex w-full flex-col gap-5',
        'sm:sticky sm:top-5 sm:w-[260px] sm:shrink-0',
        isReading
          ? 'sm:max-h-[calc(100vh-2.5rem)] sm:overflow-y-auto'
          : 'sm:h-full'
      )}
    >
      {isReading ? (
        // 两个折叠条合成一组：它们是一套「站点导航」，间距收紧后和下面的目录分开
        <div className="flex shrink-0 flex-col">
          <CollapsibleCard title="归档" meta={`${Object.keys(archives).length} 年`}>
            <ArchiveList archives={archives} />
          </CollapsibleCard>
          <CollapsibleCard title="标签" meta={`${tags.length} 个`}>
            <TagList tags={tags} capped={false} />
          </CollapsibleCard>
        </div>
      ) : (
        <>
          <ArchiveCard archives={archives} />
          <TagCard tags={tags} />
        </>
      )}
      {children}
    </aside>
  )
}

export default RightSide
