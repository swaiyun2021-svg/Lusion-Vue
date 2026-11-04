export function safeLink(url:string) { return /^(https?:\/\/|\/(?!\/))/i.test(url || '') ? url : '' }
export function mediaUrl(url:string) { if (!url) return ''; const config=useRuntimeConfig(); return /^https?:\/\//i.test(url) ? url : new URL(url,config.public.apiBaseUrl).href }
