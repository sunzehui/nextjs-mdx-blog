'use client'
import useProgress from '@/hooks/useProgress';
import useScrollSpy from '@/hooks/useScrollSpy';
import { clsxm } from '@/utils/helper';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import ProgressBar from './progress-bar';

interface Heading {
  id: string;
  title: string;
  level: 2 | 3;
}

/**
 * 标题吸顶时预留的偏移量，点击目录与高亮判定共用同一套坐标，
 * 否则最后几个标题永远无法被选中。
 */
const SCROLL_OFFSET = 72;

/** 逐项淡入的间隔；项数多时封顶，否则长文最后几项要等半秒才出现 */
const STAGGER_MS = 30;
const STAGGER_MAX = 10;

/**
 * 目录比侧栏高时，侧栏自己滚动，高亮项会被挤到可视区外。
 * 这里只调滚动容器的 scrollTop（不碰 scrollIntoView，那会把整页也一起滚走），
 * 距离留一点余量，避免高亮项贴着边缘跳动。
 */
const revealInScrollParent = (el: HTMLElement) => {
  const MARGIN = 16;
  let parent = el.parentElement;

  while (parent) {
    const style = window.getComputedStyle(parent);
    const scrollable =
      /(auto|scroll)/.test(style.overflowY) && parent.scrollHeight - parent.clientHeight > 1;

    if (scrollable) {
      const box = parent.getBoundingClientRect();
      const rect = el.getBoundingClientRect();
      if (rect.top < box.top + MARGIN) {
        parent.scrollTop += rect.top - box.top - MARGIN;
      } else if (rect.bottom > box.bottom - MARGIN) {
        parent.scrollTop += rect.bottom - box.bottom + MARGIN;
      }
    }
    parent = parent.parentElement;
  }
};

const TableOfContent = () => {
  const [headings, setHeadings] = useState<Heading[]>([]);
  const listRef = useRef<HTMLUListElement>(null);
  const readingProgress = useProgress();

  useEffect(() => {
    const container = document.querySelector('.markdown-body');
    if (!container) return;

    // 正文已随 RSC 一起到达，mount 后即可取到，不需要再 setTimeout 猜时机
    const nodes = Array.from(container.querySelectorAll<HTMLElement>('h2[id], h3[id]'));
    setHeadings(
      nodes.map((node) => {
        const level = node.tagName === 'H3' ? 3 : 2;
        return { id: node.id, title: node.innerText.trim(), level };
      })
    );
  }, []);

  const ids = useMemo(() => headings.map((item) => item.id), [headings]);
  const { activeIndex: currentActiveIndex, progress: tocProgress } = useScrollSpy(ids, {
    offset: SCROLL_OFFSET,
    listRef,
  });

  /**
   * 目录在「开始读正文」之后出现，一直保留到页面底部：
   * 以前按整页滚动 95% 就隐藏，读到最后一节时目录已经没了。
   */
  const shouldShowTableOfContent = readingProgress > 0.02;

  // 高亮项换到下一节时，跟着把它带回侧栏的可视区
  useEffect(() => {
    if (currentActiveIndex < 0) return;
    const item = listRef.current?.children[currentActiveIndex] as HTMLElement | undefined;
    // 小屏时目录是 display:none，没有布局框，不用处理
    if (!item || !item.offsetParent) return;
    revealInScrollParent(item);
  }, [currentActiveIndex]);

  const handleLinkClick = (event: React.MouseEvent, id: string) => {
    event.preventDefault();

    const element = document.getElementById(id);
    if (!element) return;

    // 让锚点可分享，同时不触发浏览器的默认跳转
    window.history.replaceState(null, '', `#${id}`);
    window.scrollTo({
      // smooth 由 CSS 的 scroll-behavior 兜底，这里仍然按「减少动态效果」关闭
      top: element.getBoundingClientRect().top + window.scrollY - SCROLL_OFFSET,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  };

  return (
    <nav
      aria-label="文章目录"
      className={clsxm(
        // shrink-0：目录比侧栏高时要让侧栏去滚，而不是把目录压扁；
        // hidden 属性会被 sm:flex 的 display 覆盖，改用透明 + 不可交互
        'sm:flex hidden box-border shrink-0 py-3 pr-3',
        'transition-opacity duration-300 motion-reduce:transition-none',
        shouldShowTableOfContent ? 'opacity-100' : 'pointer-events-none opacity-0'
      )}
      aria-hidden={!shouldShowTableOfContent}
      inert={!shouldShowTableOfContent}>
      <ProgressBar progress={tocProgress} />
      {headings.length > 0 ? (
        <ul ref={listRef} className='flex flex-col space-y-3 ml-3'>
          {headings.map((item, index) => (
            <li
              key={item.id}
              className={clsxm(
                'transition-opacity duration-300 motion-reduce:transition-none',
                shouldShowTableOfContent ? 'opacity-100' : 'opacity-0'
              )}
              style={{
                transitionDelay: shouldShowTableOfContent
                  ? `${Math.min(index, STAGGER_MAX) * STAGGER_MS}ms`
                  : '0ms',
              }}
            >
              <a
                href={`#${item.id}`}
                onClick={(event) => handleLinkClick(event, item.id)}
                aria-current={currentActiveIndex === index ? 'location' : undefined}
                className={clsxm(
                  'block transition-colors duration-200 hover:text-primary',
                  item.level === 3 && 'pl-3 text-xs',
                  currentActiveIndex === index
                    ? 'text-primary'
                    : 'text-neutral-500 dark:text-neutral-400'
                )}
              >
                {item.title}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </nav>
  );
};

export default TableOfContent;
