import { PropsWithChildren, ReactNode } from "react"

interface CodeProps extends PropsWithChildren {
  className?:string
}

const Code = (props: CodeProps)=>{
  if (props.className?.includes('language-')) {
    // 保留 <code class="language-xxx">，prism 主题的选择器依赖这个类名
    return <code className={props.className}>
      {props.children}
    </code>
  }
  return <code className="highlight-words">
    {props.children}
  </code>
}

export default Code
