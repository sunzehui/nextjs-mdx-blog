import { useEffect, useRef, useState } from 'react';

interface ScrollSpyOptions {
  /** 视口顶部预留的偏移量（px），用于避开固定头部 */
  offset?: number;
}

/**
 * 根据滚动位置返回当前高亮的标题下标。
 * 之前用 IntersectionObserver 时把「本次变化的 entries 下标」当成了
 * 「全部标题的下标」，导致高亮经常跳错，这里改为按文档顺序直接比较位置。
 */
const useScrollSpy = (ids: string[], { offset = 80 }: ScrollSpyOptions = {}): number => {
  const [activeIndex, setActiveIndex] = useState(-1);
  const frame = useRef(0);

  useEffect(() => {
    if (ids.length === 0) {
      setActiveIndex(-1);
      return;
    }

    const update = () => {
      let index = -1;

      for (let i = 0; i < ids.length; i += 1) {
        const element = document.getElementById(ids[i]);
        if (!element) continue;

        if (element.getBoundingClientRect().top - offset <= 0) {
          index = i;
        } else {
          // 标题按文档顺序排列，第一个仍在视口下方的标题之后都不需要判断
          break;
        }
      }

      // 滚到底部时最后一个标题可能永远到不了顶部，直接高亮最后一项
      const { scrollHeight } = document.documentElement;
      const reachedBottom = window.innerHeight + window.scrollY >= scrollHeight - 2;
      if (reachedBottom) index = ids.length - 1;

      setActiveIndex(prev => (prev === index ? prev : index));
    };

    const onScroll = () => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    return () => {
      cancelAnimationFrame(frame.current);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [ids, offset]);

  return activeIndex;
};

export default useScrollSpy;
