'use client'
import { getMDXComponent, MDXContentProps } from "mdx-bundler/client"
import '@/assets/styles/md-el.scss'
import { Button } from '@/components/markdown/Button';
import { Image } from '@/components/markdown/Image'
import { Link } from '@/components/markdown/Link'
import CodeBlock from "@/components/markdown/CodeBlock";
import { useMemo } from "react";
import Code from '@/components/markdown/Code'

/**
 * 用 new Function 执行打包后的 MDX，必须放在客户端组件里：
 * 在 Server Component 中执行会把 client module 的代理对象当成普通对象序列化，
 * 触发 "Cannot access .propTypes on the server"。
 */
export const mdxComponents: MDXContentProps['components'] = {
  Button,
  a: Link,
  code: Code,
  pre: CodeBlock,
}
const DEFAULT_LAYOUT = 'PostLayout'
interface MDXLayoutRendererProps {
  mdxSource: string
}
export const MDXLayoutRenderer = ({ mdxSource, ...rest }: MDXLayoutRendererProps) => {
  const MDXLayout = useMemo(() => getMDXComponent(mdxSource), [mdxSource])
  return <MDXLayout layout={DEFAULT_LAYOUT} components={mdxComponents} {...rest} />
}
