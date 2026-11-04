import { validateContent } from '../../shared/content.mjs'
export default defineEventHandler(async (event) => {
 const config=useRuntimeConfig(event)
 const requested=getQuery(event).site
 const siteKey=typeof requested==='string'?requested:config.public.siteKey
 if(!/^[a-z0-9][a-z0-9-]{1,79}$/.test(siteKey))throw createError({statusCode:400,statusMessage:'Invalid site'})
 const base=String(config.apiInternalBaseUrl || config.public.apiBaseUrl).replace(/\/$/, '')
 setHeader(event, 'Cache-Control', 'no-store')
 if (!base) throw createError({ statusCode:503, statusMessage:'Portfolio service not configured' })
 try {
  const data=await $fetch(`${base}/api/v1/public/sites/${encodeURIComponent(siteKey)}/content`, { timeout:10000, retry:0 })
  return validateContent(data,siteKey)
 } catch (error:any) {
  const status=error?.statusCode || error?.response?.status
  throw createError({ statusCode:status===404 ? 404 : 503, statusMessage:status===404 ? 'Portfolio not published' : 'Portfolio temporarily unavailable' })
 }
})