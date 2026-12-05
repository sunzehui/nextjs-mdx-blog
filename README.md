# nextjs-mdx-blog

个人博客。Next.js 16（App Router）+ MDX，文章全部以 Markdown 放在 `posts/` 里，
没有数据库，构建期把每篇文章预渲染成静态页。

线上：<https://nextjs-mdx-blog-alpha.vercel.app>

## 本地开发

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

> 本机环境变量里如果注入了 `NODE_OPTIONS`（node-language-shim），`next build` 会报
> `No such file or directory`。构建时用 `NODE_OPTIONS="" pnpm build` 绕开。

## 目录结构

```
posts/                 文章（Markdown），文件名即 slug
public/images/<slug>/  与文章同名的资源目录（图片 / gif / mp4）
src/app/               路由：/、/post、/post/[id]、/archives、/tags、/tags/[tag]、/about、/links
src/app/search.json    站内搜索索引（构建期生成，含正文，首次打开搜索框才拉，gzip 约 220KB）
src/lib/mdx.ts         内容层：读 frontmatter、编译 MDX、缓存全量 meta
src/lib/search-index.ts 搜索索引构建：正文压成纯文本（去围栏代码、留行内代码）
src/lib/search-rank.ts   搜索打分 / 命中片段 / 关键词高亮（纯函数，无依赖）
src/lib/site.ts        站点地址与名称（SITE_URL 由环境变量决定）
src/components/        布局 / UI / markdown 元素映射
src/data/              友链、图片尺寸索引（生成物）、分档宽度配置
scripts/               同步、资源优化、内容体检、KaTeX 字体裁剪
```

## 文章约定

```yaml
---
title: 标题                # 必填
date: 2024-05-01 00:00:00  # 必填，展示时只取日历日期
desc: 摘要                 # 建议填，列表页与分享卡片都用它
tags: [JavaScript, 学习笔记]  # 建议填，标签云与 /tags/[tag] 由它生成
hidden: true               # 可选，不进列表 / sitemap / feed，但直链可访问
math: true                 # 可选，正文有 LaTeX 时才开，避免 PHP 变量里的 `$` 被当公式
---
```

文章 URL 是 `/post/<crc32(slug)>`，由文件名算出（为了保持旧站链接不变）。
**改文件名会改 URL**，除非确实要废弃旧链接。

标签按字符串精确区分：`JavaScript` 与 `javascript` 是两个标签，会各出一个 `/tags/...` 页面
（macOS 大小写不敏感，本地构建还会互相覆盖产物）。写法这样统一：

- 语言 / 框架用专有名词形式：`JavaScript` / `React` / `Python` / `TypeScript` / `ASP.NET`
- 其余一律小写：`vue` / `css` / `php` / `cpp` / `nodejs` / `git` / `docker` / `golang`

`npm run check:content` 会把「仅大小写不同」的标签报出来。

标签体系（37 个）按「语言/框架 → 主题 → 文体」三层收敛，加新标签前先看能不能挂到已有标签上：

| 层 | 标签 |
| --- | --- |
| 语言 / 框架 | JavaScript vue React TypeScript nodejs nestjs Python php cpp golang ASP.NET css 数据库 |
| 主题 | web 算法 设计模式 手写原生实现 krpano 微信小程序 单元测试 前后端交互 源码 自制小工具 踩坑记录 coding |
| 文体 | 学习笔记 生活 瞎扯 |
| 工具 / 环境 | git docker vscode Linux shell nginx 手机 AI |

拆标签 / 改标签名会直接废掉对应的 `/tags/...` 地址（不做重定向），所以只在确实要重排时才动。

正文里的图片写相对路径（`图片名/a.png`），由 `Image` 组件解析到
`public/images/<slug>/`；带 `+` 的目录会自动编码成 `%2B`（Vercel CDN 会把 `+` 当空格）。

## 脚本

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | 开发 / 构建 / 起生产服务 |
| `pnpm new "标题"` | 新建文章（类 `hexo new post`）并打印文章地址，`-t` 标签 / `-d` 摘要 / `--assets` 建图片目录 / `--open` 打开编辑器，不带标题则进交互模式 |
| `pnpm check` | 类型检查 + ESLint + 内容体检 |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | ESLint（flat config） |
| `pnpm check:content` | 校验 frontmatter、重复标题、失效的本地资源引用；加 `--unused` 额外列出没人引用的资源 |
| `pnpm assets` | 生成 480/960/1440 三档 WebP、重建 `src/data/image-sizes.json`，并把正文引用的 gif 转成 mp4 / 动画 WebP 后改写引用（`--dry` 只看报告，`--keep-gif` 保留原图，`--only=gif` / `--only=size` / `--only=variant` 只做单项） |
| `pnpm assets:katex` | 裁掉 KaTeX 的 woff/ttf，只留 20 个 woff2，生成 `src/assets/styles/katex.css`（升级 katex 后重跑一次） |
| `pnpm sync` | 从 hexo 源站同步文章与资源（`--dry` / `--prune` / `--no-compress`） |
| `pnpm sync:old` | 从旧博客的构建产物反推 Markdown 同步 |
| `pnpm format` | Prettier 格式化 |

`.sync-manifest.json` / `.sync-old-manifest.json` 是同步脚本的产物清单，**需要提交**：
`--prune` 靠它判断哪些文件是脚本写的，缺了会把整片资源当孤儿删掉。

## 部署

推 `master` 触发 Vercel 自动部署。站点根地址按以下顺序取：
`NEXT_PUBLIC_SITE_URL` → `VERCEL_PROJECT_PRODUCTION_URL` → `http://localhost:3000`。
canonical、sitemap、robots、RSS、JSON-LD 全部走这一个来源。

图片没有走 `next/image`（正文图片来源域名不定、也没有固定尺寸），靠四件事控制成本：

1. 入库时用 sharp 压缩过 jpg / png；
2. 按 480 / 960 / 1440 生成 WebP 分档（`pnpm assets`），`Image` 输出 `<picture>` + `srcset`，
   浏览器自己挑最小够用的那张；宽度档位定义在 `src/data/image-variants.json`，和脚本共用；
3. gif 转成 mp4（体积约为原来的 1/5）；
4. `src/data/image-sizes.json` 给每张图补 `width` / `height`，消除加载时的布局跳动。

正文首图会被识别出来（`getPostBySlug` 里的 `cover`），单独关掉懒加载并加 `fetchpriority="high"`，
否则 LCP 会被 `loading="lazy"` 拖到后面。
