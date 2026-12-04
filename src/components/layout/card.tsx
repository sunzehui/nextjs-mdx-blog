import { clsxm } from "@/utils/helper"
import { FC, ReactNode } from "react"

interface Card {
  className?: string
  children: ReactNode[] | ReactNode
  title?: string
}
export const Card: FC<Card> = ({ children, className, title }) => {
  if (Array.isArray(children) && children.length === 0) return null;

  return (
    <div
      className={clsxm(
        // 不再依赖 daisyUI 的 base-content（它跟的是系统偏好而不是 class），直接继承 html 上的主题文字色
        "w-full desktop:px-[20px] px-3 py-3 rounded-lg",
        "flex flex-col",
        className
      )}
    >
      {title ?
        <span className="text-neutral-500 dark:text-neutral-400 text-sm font-normal mb-3">{title}</span>
        : null
      }
      {children}
    </div>
  )
}
