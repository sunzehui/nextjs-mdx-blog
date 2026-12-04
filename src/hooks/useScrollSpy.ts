import { RefObject, useEffect, useRef, useState } from 'react';

interface ScrollSpyOptions {
  /** 视口顶部预留的偏移量（px），即「阅读线」的位置 */
  offset?: number;
  /** 目录列表容器：进度条要贴着列表项走，必须知道每一项的真实位置 */
  listRef?: RefObject<HTMLElement | null>;
}

export interface ScrollSpyState {
  /** 当前高亮的标题下标，-1 表示还没读到第一个标题 */
  activeIndex: number;
  /** 0~1 的进度条填充比例，取自高亮项在目录里的真实位置 */
  progress: number;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/**
 * 同时给出「当前高亮的标题」和「进度条填充比例」。
 *
 * 进度条以前直接用整页滚动比例，而高亮用的是标题位置，两套坐标互不相干，
 * 于是出现「进度条还停在上一节，文字已经高亮下一节」。这里把两者统一到
 * 同一个来源：先算出阅读线落在哪个标题区间、区间内读了多少，再换算成
 * 该目录项在列表中的像素位置，进度条终点因此永远压在高亮项上。
 */
const useScrollSpy = (
  ids: string[],
  { offset = 80, listRef }: ScrollSpyOptions = {}
): ScrollSpyState => {
  const [state, setState] = useState<ScrollSpyState>({ activeIndex: -1, progress: 0 });
  const frame = useRef(0);

  useEffect(() => {
    if (ids.length === 0) {
      setState({ activeIndex: -1, progress: 0 });
      return;
    }

    const list = listRef?.current ?? null;
    // 目录项在列表内的位置，滚动时不会变，只在列表尺寸变化时重新量
    let rows: { top: number; height: number }[] = [];
    let listHeight = 0;

    const measure = () => {
      if (!list) return;
      const listRect = list.getBoundingClientRect();
      listHeight = listRect.height;
      rows = Array.from(list.children).map((child) => {
        const rect = child.getBoundingClientRect();
        return { top: rect.top - listRect.top, height: rect.height };
      });
    };

    const update = () => {
      const tops = ids.map(
        (id) => document.getElementById(id)?.getBoundingClientRect().top ?? Number.NaN
      );

      // 1. 阅读线落在哪个标题区间
      let index = -1;
      for (let i = 0; i < tops.length; i += 1) {
        if (Number.isNaN(tops[i])) continue;
        if (tops[i] - offset <= 0) index = i;
        else break;
      }

      const reachedBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      // 滚到底部时最后一个标题可能永远到不了阅读线，直接算作最后一项
      if (reachedBottom) index = ids.length - 1;

      // 2. 该区间内已经读了多少（0~1），让进度条在列表项内部连续移动
      let within = reachedBottom ? 1 : 0;
      if (!reachedBottom && index >= 0) {
        const from = tops[index] - offset;
        const to =
          index + 1 < tops.length
            ? tops[index + 1] - offset
            : // 最后一节没有下一个标题，用正文底部兜底
              document.querySelector('.markdown-body')?.getBoundingClientRect().bottom ?? from;
        if (to > from) within = clamp01(-from / (to - from));
      }

      // 3. 换算成进度条高度：高亮项在列表里的位置就是进度条终点
      let progress = 0;
      if (index >= 0) {
        const row = rows[index];
        progress =
          row && listHeight > 0
            ? clamp01((row.top + within * row.height) / listHeight)
            : // 列表还没量到尺寸时的兜底，保证至少按项数推进
              clamp01((index + within + 1) / ids.length);
      }

      setState((prev) =>
        prev.activeIndex === index && Math.abs(prev.progress - progress) < 0.001
          ? prev
          : { activeIndex: index, progress }
      );
    };

    const onScroll = () => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(update);
    };

    measure();
    // 目录项换行、字体或窗口尺寸变化后，行高会变，需要重新量
    const observer = list ? new ResizeObserver(() => {
      measure();
      onScroll();
    }) : null;
    if (list && observer) observer.observe(list);

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    return () => {
      cancelAnimationFrame(frame.current);
      observer?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [ids, offset, listRef]);

  return state;
};

export default useScrollSpy;
