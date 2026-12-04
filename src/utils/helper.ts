import clsx, { ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export const clsxm = (...inputs: ClassValue[]) => {
  return twMerge(clsx(inputs))
}

const easeOutSine = (x: number) => Math.sin((x * Math.PI) / 2)

/**
 * 平滑滚动到锚点。
 * 用 getBoundingClientRect + scrollY 计算绝对位置，
 * 之前的 offsetTop 是相对 offsetParent 的，嵌在卡片里的标题会滚偏。
 */
export function smoothScroll(hash: `#${string}` | string) {
  const id = decodeURIComponent(hash.replace(/^#/, ''))
  const target = document.getElementById(id)
  if (!target) return

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const top = target.getBoundingClientRect().top + window.scrollY - 16

  if (prefersReducedMotion) {
    window.scrollTo(0, top)
    return
  }

  const startTop = window.scrollY
  const distance = top - startTop
  const duration = 400
  const startTime = performance.now()

  const step = (now: number) => {
    const progress = Math.min(1, (now - startTime) / duration)
    window.scrollTo(0, startTop + distance * easeOutSine(progress))
    if (progress < 1) requestAnimationFrame(step)
  }

  requestAnimationFrame(step)
}
