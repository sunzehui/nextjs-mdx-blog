/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // 项目内有 pnpm-workspace.yaml，显式指定 root，避免 Turbopack 向上溯源到其他目录
  turbopack: {
    root: __dirname,
  },
  // 关闭 Next 16 自动写 AGENTS.md（两块：agentRules 与 agentUpgrade），保持仓库干净
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  sassOptions: {
    // 样式仍使用 @import（Dart Sass 3 才会移除），先静音噪音，迁移另开一次改动
    silenceDeprecations: ['import'],
  },
}

module.exports = nextConfig
