import nextVitals from 'eslint-config-next/core-web-vitals'

/** @type {import('eslint').Linter.Config[]} */
const config = [
  ...nextVitals,
  {
    ignores: ['.next/**', 'node_modules/**', 'out/**', 'next-env.d.ts'],
  },
  {
    rules: {
      // 以下两条来自 React Compiler 相关规则集，本项目未启用 React Compiler：
      // - set-state-in-effect：水合后再格式化相对时间、IntersectionObserver 首帧同步 activeIndex 都是刻意为之
      // - static-components：mdx-bundler 的 getMDXComponent 必须在渲染期生成组件，属库的既定用法
      // 保留为提示，避免误报阻塞 lint
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/static-components': 'warn',
    },
  },
]

export default config
