'use client'
import { Children, isValidElement, useState, useRef, PropsWithChildren } from 'react'
import { clsxm } from '@/utils/helper'

const CodeBlock = ({ children }: PropsWithChildren) => {
  // 这里挂的是 div，之前的类型写成了 HTMLInputElement
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [copied, setCopied] = useState(false)

  // 把内层 <code> 的 language-xxx 提到 <pre> 上，prism 的块级样式才会生效
  const languageClass = Children.toArray(children)
    .map(child => (isValidElement<{ className?: string }>(child) ? child.props.className : ''))
    .filter(Boolean)
    .join(' ')

  const onCopy = async () => {
    const text = containerRef.current?.innerText ?? ''
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (e) {
      // 非安全上下文（http）下 clipboard 不可用，保持按钮状态不变即可
      console.warn('复制失败，请手动选择代码', e)
    }
  }

  return (
    <div className="group relative">
      <button
        aria-label={copied ? '已复制' : '复制代码'}
        type="button"
        onClick={onCopy}
        className={clsxm(
          'absolute right-2 top-2 z-10 h-7 w-7 rounded border-2 p-1 transition-opacity duration-200',
          'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-sm:opacity-100',
          copied ? 'border-green-400 text-green-400' : 'border-gray-300 text-gray-300',
          'bg-gray-700/80 dark:bg-gray-800/80'
        )}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          stroke="currentColor"
          fill="none"
        >
          {copied ? (
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
            />
          ) : (
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
            />
          )}
        </svg>
      </button>

      <div ref={containerRef} className="overflow-x-auto">
        <pre className={clsxm('code-highlight not-prose', languageClass)}>{children}</pre>
      </div>
    </div>
  )
}

export default CodeBlock
