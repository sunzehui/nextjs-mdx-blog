import { EnterAnimation } from "@/components/common"
import { Card } from "@/components/layout"
import { Metadata } from "next"
import Link from "next/link"
import { FC } from "react"
import type { CSSProperties } from "react"
import { getTags } from "@app/feed/post"


interface Tag {
  name: string;
  count: number;
}

interface TagCloudProps {
  tags: Tag[];
}

const TagCloud: FC<TagCloudProps> = ({ tags }) => {
  return (
    <div className="tag-cloud">
      {tags.map((tag) => (
        <Link
          className="inline-block leading-none m-2 hover-underline py-1"
          style={{
            fontSize: `${Math.max(1.2, tag.count * 0.1 + 1.2)}rem`,
            // 亮度交给 CSS 处理：暗色主题会把灰阶整体翻到浅色区间，
            // 否则热度低的标签（亮度 60% 以下）会直接糊在深色底上
            '--tag-lightness': Math.max(0, 70 - tag.count),
          } as CSSProperties}
          key={tag.name} href={`/tags/${tag.name}`} >
          #{tag.name}
        </Link>
      ))}
    </div>
  );
};

export const metadata: Metadata = {
  title: '标签',
  description: '按标签浏览全部文章',
  alternates: { canonical: '/tags' }
}
export default async function Page() {
  const tags = await getTags()

  return (
    <Card>
      <h1 className="sr-only">全部标签</h1>
      <EnterAnimation>
        <TagCloud tags={tags} />
      </EnterAnimation>
    </Card>
  )
}
