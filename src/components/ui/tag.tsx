import iconTag from "@/assets/icons/tag.svg"
import iconMore from "@/assets/icons/more.svg"
import Link from "next/link"


interface TagProps {
  isMore?: boolean
  val?: string
}
export const Tag = ({ isMore, val }: TagProps) => {
  return (
      <Link
        href={isMore ? '/tags' : `/tags/${val}`}
        className="ml-2 px-1 hover-underline text-neutral-500 dark:text-neutral-400 text-sm font-normal leading-relaxed">
        #{isMore ? '...' : val}
      </Link>
  )
}

