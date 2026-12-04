'use client'
import { dateFormat, fromNow, isoDate } from "@/utils/time"
import { FC, useEffect, useState } from "react"

interface TimeBarProps {
  time: Date | string
}
/**
 * 首屏渲染绝对日期（服务端/客户端结果一致，不会水合报错），
 * 挂载后再切换成「3 天前」这类相对时间。
 */
export const TimeBar: FC<TimeBarProps> = ({ time }) => {
  const absolute = dateFormat(time) ?? ''
  const [label, setLabel] = useState(absolute)

  useEffect(() => {
    setLabel(fromNow(time) || absolute)
  }, [time, absolute])

  return (
    <time
      dateTime={isoDate(time)}
      title={absolute}
      className="text-neutral-500 dark:text-neutral-400 text-md font-normal "
    >
      {label}
    </time>
  )
}
