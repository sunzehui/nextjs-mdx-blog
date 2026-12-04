const pad = (value: number) => String(value).padStart(2, '0')

/** 把 frontmatter 里的日期统一成 Date，无法解析时返回 null */
export function toDate(value?: string | Date | null): Date | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * 以 UTC 分量格式化，保证「构建机器时区」不影响展示结果。
 * 站点所有日期都是日历日期，不需要时分秒。
 */
export function dateFormat(
  value?: string | Date | null,
  template: 'yyyy-MM-dd' | 'yyyy-MM' = 'yyyy-MM-dd'
): string | null {
  const date = toDate(value)
  if (!date) return null

  const year = date.getUTCFullYear()
  const month = pad(date.getUTCMonth() + 1)
  return template === 'yyyy-MM' ? `${year}-${month}` : `${year}-${month}-${pad(date.getUTCDate())}`
}

/** 输出 <time dateTime> 需要的 ISO 日历日期 */
export function isoDate(value?: string | Date | null): string {
  return dateFormat(value) ?? ''
}

/** 相对时间，仅在浏览器端调用（服务端渲染会因时间差造成水合不一致） */
export function fromNow(value?: string | Date | null): string {
  const date = toDate(value)
  if (!date) return ''

  const diff = date.getTime() - Date.now()
  const formatter = new Intl.RelativeTimeFormat('zh-CN', { numeric: 'auto' })
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 365 * 24 * 60 * 60 * 1000],
    ['month', 30 * 24 * 60 * 60 * 1000],
    ['day', 24 * 60 * 60 * 1000],
    ['hour', 60 * 60 * 1000],
    ['minute', 60 * 1000],
  ]

  for (const [unit, ms] of units) {
    if (Math.abs(diff) >= ms) {
      return formatter.format(Math.round(diff / ms), unit)
    }
  }
  return formatter.format(Math.round(diff / 1000), 'second')
}

export function durationFormat(time: number) {
  const minutes = Math.max(1, Math.round(time / 60000))
  return `${minutes}分钟`
}

export function time2timestamp(value: string | Date) {
  return toDate(value)?.getTime() ?? 0
}
