import type { Portfolio } from '~/types/portfolio'
export function usePortfolio() { return useNuxtData<Portfolio>('portfolio').data }
export function useSettings() { const data=usePortfolio(); return computed(()=>data.value!.settings) }
export function usePageSeo(page:string, title?:()=>string, description?:()=>string) {
 const s=useSettings(); const route=useRoute(); const config=useRuntimeConfig()
 const heading=computed(()=>title?.() || s.value.seo.pages[page]?.title || s.value.seo.title)
 const copy=computed(()=>description?.() || s.value.seo.pages[page]?.description || s.value.seo.description)
 useSeoMeta({ title:heading, description:copy, ogTitle:heading, ogDescription:copy, ogImage:()=>s.value.seo.image || undefined })
 useHead({ link:()=>[{rel:'canonical',href:String(config.public.siteUrl).replace(/\/$/,'')+(route.path==='/'?'/' : route.path)}] })
}
