import { useEffect, useState } from 'react';

/**
 * 整页阅读进度（0~1）。
 *
 * 之前用 framer-motion 的 useScroll + useMotionValueEvent，为了一个滚动比例
 * 把整包运行时拖进文章页。原生 scroll 监听 + rAF 节流就够，还能顺手把
 * 依赖整个摘掉（目录的淡入也改成了 CSS）。
 */
const useProgress = () => {
  const [readingProgress, setReadingProgress] = useState(0);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const next = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      // 只有跨过 0.01 才更新：滚动时每帧都 setState 会让整个目录跟着重渲染
      setReadingProgress((prev) => (Math.abs(prev - next) < 0.01 ? prev : Number(next.toFixed(2))));
    };

    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return readingProgress;
};

export default useProgress;
