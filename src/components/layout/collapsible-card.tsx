'use client'

import { clsxm } from '@/utils/helper'
import { PropsWithChildren, ReactNode, useId, useState } from 'react'

interface CollapsibleCardProps {
  /** 折叠条标题，收起时也要看得见 */
  title: string
  /** 标题右侧的小计数，比如「6 年」「37 个」——收起后仍能看出里面有多少东西 */
  meta?: ReactNode
  defaultOpen?: boolean
  className?: string
}

/**
 * 侧栏可折叠卡片。
 *
 * 高度动画用 grid-template-rows 的 0fr → 1fr：标签数量会变，内容高度不定，
 * 用 max-height 猜一个值不是截断就是动画跳帧。
 *
 * 收起时给面板加 inert：0 高度的 overflow-hidden 只是「看不见」，
 * 里面的链接照样能被 Tab 键选中，键盘用户会掉进一片不可见的焦点里。
 */
const CollapsibleCard = ({
  title,
  meta,
  defaultOpen = false,
  className,
  children,
}: PropsWithChildren<CollapsibleCardProps>) => {
  const [open, setOpen] = useState(defaultOpen)
  const panelId = useId()

  return (
    <section className={clsxm('flex w-full shrink-0 flex-col desktop:px-[20px] px-3 py-2', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={clsxm(
          'group flex w-full items-center justify-between gap-2 rounded-lg py-1 text-sm transition-colors duration-200',
          'text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-200'
        )}
      >
        <span className="flex items-center gap-1.5">
          <svg
            viewBox="0 0 12 12"
            aria-hidden="true"
            className={clsxm(
              'h-2.5 w-2.5 shrink-0 transition-transform duration-300 motion-reduce:transition-none',
              open && 'rotate-90'
            )}
          >
            <path
              d="M4 2l4 4-4 4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {title}
        </span>
        {meta ? (
          <span className="text-xs tabular-nums text-neutral-400 dark:text-neutral-500">{meta}</span>
        ) : null}
      </button>

      <div
        id={panelId}
        className="grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none"
        style={{ gridTemplateRows: open ? '1fr' : '0fr' }}
      >
        <div className="min-h-0 overflow-hidden" inert={!open} aria-hidden={!open}>
          <div className="pt-2">{children}</div>
        </div>
      </div>
    </section>
  )
}

export default CollapsibleCard
