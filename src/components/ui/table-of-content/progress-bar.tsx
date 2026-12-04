import { motion, useReducedMotion } from 'framer-motion';
import React, { useEffect } from 'react';

/**
 * 不设 maxHeight：进度条高度由 flex 拉伸成与目录列表等高，
 * 这样 progress 换算出的像素位置才能和目录项对齐。
 */
const ProgressBarWrapper = {
  width: '2px',
  backgroundColor: 'rgb(87, 95, 117)',
}

const ProgressBar = ({ progress }: { progress: number }) => {
  const [visibility, setVisibility] = React.useState(true);
  const shouldReduceMotion = useReducedMotion();

  const progressBarWrapperVariants = {
    hide: {
      opacity: shouldReduceMotion ? 1 : 0,
    },
    show: (visibility: boolean) => ({
      opacity: shouldReduceMotion ? 1 : visibility ? 0.7 : 0,
    }),
  };

  // 只做「刚开始读」时的淡入，读到结尾不能消失，否则最后一节会没有进度
  useEffect(() => setVisibility(progress > 0.02), [progress]);

  return (
    <motion.div
      style={ProgressBarWrapper}
      initial="hide"
      variants={progressBarWrapperVariants}
      animate="show"
      transition={{ type: 'spring' }}
      custom={visibility}
    >
      <motion.div
        style={{
          transformOrigin: 'top',
          scaleY: progress,
          width: '2px',
          height: '100%',
        }}
        className={'bg-primary'}
        data-testid="progress-bar"
        data-testprogress={progress}
      />
    </motion.div>
  );
};

export default ProgressBar;
