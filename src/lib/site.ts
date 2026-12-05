/**
 * 站点地址：先看显式配置，再用 Vercel 注入的生产域名，本地开发兜底 localhost。
 * 以前写死 https://hui.zone，域名过期后 canonical、sitemap、feed、JSON-LD 全指向死链。
 */
const configured = process.env.NEXT_PUBLIC_SITE_URL
const vercelProduction = process.env.VERCEL_PROJECT_PRODUCTION_URL

export const SITE_URL = (
  configured || (vercelProduction ? `https://${vercelProduction}` : 'http://localhost:3000')
).replace(/\/+$/, '')

export const SITE_NAME = '孙泽辉'

export const SITE_TITLE = '孙泽辉的博客'

export const SITE_DESCRIPTION =
  '记录思考与输出的个人博客，写前端、Node.js 与日常工程实践。'

export const SITE_AUTHOR = '孙泽辉'

export const absoluteUrl = (pathname = '/') =>
  `${SITE_URL}${pathname.startsWith('/') ? pathname : `/${pathname}`}`
