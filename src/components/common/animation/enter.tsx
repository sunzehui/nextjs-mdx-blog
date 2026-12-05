import { FC, ReactNode } from 'react'

interface EnterAnimationProps {
  children: ReactNode
  delay?: number
}

/**
 * 入场动画只是「淡入 + 上移」，交给 CSS（见 assets/styles/animation.scss）。
 * 因此这里不再是 Client Component：列表页不必为每个条目加载一份 framer-motion 运行时
 * （文章页的目录 / 进度条仍然用它）。
 */
export const EnterAnimation: FC<EnterAnimationProps> = ({ children, delay = 0 }) => (
  <div className="enter-animation" style={delay ? { animationDelay: `${delay}s` } : undefined}>
    {children}
  </div>
)
