import { CSSProperties } from 'react'

/**
 * hexo 导出的正文里 style 写的是字符串（`style="width:100%;height:600px"`），
 * React 只接受对象，直接透传会在渲染时报 "style prop expects a mapping"。
 * 这里做一次解析，顺便把 `background-color` 转成 `backgroundColor`。
 */
export const normalizeStyle = (
  style?: CSSProperties | string
): CSSProperties | undefined => {
  if (!style) return undefined
  if (typeof style !== 'string') return style

  const result: Record<string, string> = {}
  for (const chunk of style.split(';')) {
    const index = chunk.indexOf(':')
    if (index < 0) continue

    const key = chunk.slice(0, index).trim()
    const value = chunk.slice(index + 1).trim()
    if (!key || !value) continue

    // 自定义属性（--x）原样保留，其余转成驼峰
    const prop = key.startsWith('--')
      ? key
      : key.replace(/-([a-z])/g, (_, char: string) => char.toUpperCase())

    result[prop] = value
  }

  return Object.keys(result).length > 0 ? (result as CSSProperties) : undefined
}
