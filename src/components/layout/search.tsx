'use client'
import { clsxm } from '@/utils/helper'
import { highlight, rankSearch, splitTerms, type SearchDoc } from '@/lib/search-rank'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

/** 索引只在模块作用域缓存一次：关掉再打开搜索框不必重复下载 */
let indexCache: SearchDoc[] | null = null

const loadIndex = async (): Promise<SearchDoc[]> => {
  if (indexCache) return indexCache
  const response = await fetch('/search.json')
  if (!response.ok) throw new Error(`索引加载失败（${response.status}）`)
  indexCache = (await response.json()) as SearchDoc[]
  return indexCache
}

const MAX_RESULTS = 12

/** 把命中的关键词包进 <mark>，让读者一眼看到「为什么这篇能搜出来」 */
const Highlight = ({ text, terms }: { text: string; terms: string[] }) => (
  <>
    {highlight(text, terms).map((part, index) =>
      part.hit ? (
        <mark
          key={index}
          className="rounded-[2px] bg-amber-200/70 text-inherit dark:bg-amber-400/30"
        >
          {part.text}
        </mark>
      ) : (
        part.text
      )
    )}
  </>
)

const SearchIcon = () => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    className="h-4 w-4 shrink-0"
  >
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
)

const Search = () => {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<SearchDoc[] | null>(null)
  const [error, setError] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const close = useCallback(() => {
    setOpen(false)
    setQuery('')
    setActive(0)
  }, [])

  // 每次打开都从干净状态开始（上一次失败的错误提示不该留到这一次）
  const openDialog = useCallback(() => {
    setError('')
    setOpen(true)
  }, [])

  // ⌘K / Ctrl+K 全局唤起；不在输入框里时按 `/` 也可以
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = !!target && /^(input|textarea|select)$/i.test(target.tagName)

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        openDialog()
        return
      }
      if (event.key === '/' && !typing) {
        event.preventDefault()
        openDialog()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [openDialog])

  // 打开时才拉索引，顺手锁住背景滚动并把焦点交给输入框
  useEffect(() => {
    if (!open) return

    let cancelled = false
    loadIndex()
      .then((next) => {
        if (!cancelled) setItems(next)
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message)
      })

    const previousOverflow = document.body.style.overflow
    // 先取到节点再存起来：cleanup 执行时 ref.current 可能已经指向别处
    const trigger = triggerRef.current
    document.body.style.overflow = 'hidden'
    const timer = window.setTimeout(() => inputRef.current?.focus(), 0)

    return () => {
      cancelled = true
      document.body.style.overflow = previousOverflow
      window.clearTimeout(timer)
      // 键盘用户关掉弹窗后焦点不能丢在 body 上
      trigger?.focus()
    }
  }, [open])

  const terms = useMemo(() => splitTerms(query), [query])

  const results = useMemo(
    () => (query.trim() && items ? rankSearch(items, query, MAX_RESULTS) : []),
    [items, query]
  )

  const go = (doc: SearchDoc) => {
    close()
    router.push(`/post/${doc.id}`)
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // 中文输入法候选框里的回车 / 方向键不算操作
    if (event.nativeEvent.isComposing) return

    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((index) => Math.min(index + 1, results.length - 1))
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) => Math.max(index - 1, 0))
      return
    }
    if (event.key === 'Enter' && results[active]) {
      event.preventDefault()
      go(results[active].doc)
    }
  }

  const status = (() => {
    if (error) return error
    if (!query.trim()) return '输入标题、正文或标签的关键词，回车打开第一篇'
    if (!items) return '索引加载中…'
    if (results.length === 0) return '没有匹配的文章'
    return `${results.length} 篇结果`
  })()

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={openDialog}
        aria-label="搜索文章"
        className={clsxm(
          'inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-sm transition-colors',
          'border-neutral-200 text-neutral-600 hover:bg-neutral-100',
          'dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800'
        )}
      >
        <SearchIcon />
        <span className="hidden sm:inline">搜索</span>
        <kbd className="hidden rounded border border-current/20 px-1 text-[10px] font-normal opacity-60 md:inline">
          ⌘K
        </kbd>
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[12vh] backdrop-blur-sm"
          // 点遮罩关闭；只在遮罩本身被点中时触发，点面板内部不会冒泡误伤
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close()
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="搜索文章"
            className="w-full max-w-xl overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-2xl dark:border-neutral-700 dark:bg-neutral-900"
          >
            <div className="flex items-center gap-2 border-b border-neutral-200 px-4 dark:border-neutral-700">
              <span className="text-neutral-400">
                <SearchIcon />
              </span>
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setActive(0)
                }}
                onKeyDown={onKeyDown}
                placeholder="搜索标题、正文或标签…"
                aria-label="搜索关键词"
                role="combobox"
                aria-expanded={results.length > 0}
                aria-controls="search-results"
                aria-activedescendant={
                  results[active] ? `search-hit-${results[active].doc.id}` : undefined
                }
                className="h-12 w-full bg-transparent text-base outline-none placeholder:text-neutral-400 dark:text-neutral-100"
              />
              <kbd className="hidden shrink-0 rounded border border-neutral-300 px-1.5 py-0.5 text-xs text-neutral-500 sm:block dark:border-neutral-700 dark:text-neutral-400">
                Esc
              </kbd>
            </div>

            <div id="search-results" role="listbox" aria-label="搜索结果" className="max-h-[55vh] overflow-y-auto p-2">
              {results.length > 0 ? (
                results.map((item, index) => (
                  <Link
                    key={item.doc.id}
                    id={`search-hit-${item.doc.id}`}
                    href={`/post/${item.doc.id}`}
                    role="option"
                    aria-selected={index === active}
                    onClick={close}
                    onMouseEnter={() => setActive(index)}
                    className={clsxm(
                      'block rounded-lg px-3 py-2 transition-colors',
                      index === active
                        ? 'bg-neutral-100 dark:bg-neutral-800'
                        : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
                    )}
                  >
                    <div className="truncate text-sm font-medium text-neutral-800 dark:text-neutral-100">
                      <Highlight text={item.doc.title} terms={terms} />
                    </div>

                    {item.excerpt ? (
                      <div className="line-clamp-1 text-xs text-neutral-500 dark:text-neutral-400">
                        <span className="mr-1 text-neutral-400 dark:text-neutral-500">
                          {item.excerptLabel}
                        </span>
                        <Highlight text={item.excerpt} terms={terms} />
                      </div>
                    ) : (
                      <div className="line-clamp-1 text-xs text-neutral-500 dark:text-neutral-400">
                        {item.doc.tags.length > 0
                          ? `#${item.doc.tags.join(' #')}`
                          : item.doc.desc}
                      </div>
                    )}
                  </Link>
                ))
              ) : (
                <p className="px-3 py-6 text-center text-sm text-neutral-500 dark:text-neutral-400">{status}</p>
              )}
            </div>

            {results.length > 0 ? (
              <div className="border-t border-neutral-200 px-4 py-2 text-xs text-neutral-500 dark:border-neutral-700 dark:text-neutral-400">
                {status}　↑↓ 选择　⏎ 打开
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  )
}

export default Search
