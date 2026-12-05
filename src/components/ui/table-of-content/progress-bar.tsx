import React from 'react';

/**
 * 不设 maxHeight：进度条高度由 flex 拉伸成与目录列表等高，
 * 这样 progress 换算出的像素位置才能和目录项对齐。
 *
 * 动效全部交给 CSS（opacity / transform 的 transition）：
 * 以前这两个 div 是 framer-motion 的 motion.div，为「淡入 + 高度跟随」
 * 把运行时塞进了每个文章页，而现在的效果用 transition 完全等价。
 */
const ProgressBar = ({ progress }: { progress: number }) => {
  // 只做「刚开始读」时的淡入，读到结尾不能消失，否则最后一节会没有进度。
  // 直接由 props 推导，不用 state + effect 再同步一遍（多一次渲染且没必要时序）
  const visible = progress > 0.02;

  return (
    <div
      className="w-[2px] shrink-0 bg-[rgb(87,95,117)] transition-opacity duration-300 motion-reduce:transition-none"
      style={{ opacity: visible ? 0.7 : 0 }}
    >
      <div
        style={{ transform: `scaleY(${progress})` }}
        className="h-full w-[2px] origin-top bg-primary transition-transform duration-150 ease-out motion-reduce:transition-none"
        data-testid="progress-bar"
        data-testprogress={progress}
      />
    </div>
  );
};

export default ProgressBar;
