import { validateContent } from '../../shared/content.mjs'
export default defineEventHandler(async (event) => {
 const config=useRuntimeConfig(event)
 const base=String(config.apiInternalBaseUrl || config.public.apiBaseUrl).replace(/\/$/, '')
 setHeader(event, 'Cache-Control', 'no-store')
 if (!base) throw createError({ statusCode:503, statusMessage:'Portfolio service not configured' })
 try {
  const data=await $fetch(`${base}/api/v1/public/sites/${encodeURIComponent(config.public.siteKey)}/content`, { timeout:10000, retry:0 })
  return validateContent(data,config.public.siteKey)
 } catch (error:any) {
  const status=error?.statusCode || error?.response?.status
  throw createError({ statusCode:status===404 ? 404 : 503, statusMessage:status===404 ? 'Portfolio not published' : 'Portfolio temporarily unavailable' })
 }
})