<script setup lang="ts">
import type { Portfolio } from '~/types/portfolio'
const config=useRuntimeConfig()
const route=useRoute()
const tenant=computed(()=>route.path.match(/^\/sites\/([a-z0-9-]+)(?:\/|$)/)?.[1]||'')
const {data,error,refresh}=await useAsyncData<Portfolio>('portfolio',()=> $fetch(`${config.app.baseURL}api/portfolio`,{query:tenant.value?{site:tenant.value}:{}}))
if (!data.value) throw createError({statusCode:error.value?.statusCode || 503,statusMessage:'作品集暂时不可用'})
watch(error, value=>{if(value)showError({statusCode:value.statusCode || 503,statusMessage:'作品集暂时不可用'})})
let lastRefresh=0
const refreshContent=()=>{ if (Date.now()-lastRefresh>2000) {lastRefresh=Date.now(); void refresh()} }
watch(()=>route.fullPath,refreshContent)
function visible(){ if(document.visibilityState==='visible')refreshContent() }
onMounted(()=>document.addEventListener('visibilitychange',visible))
onBeforeUnmount(()=>document.removeEventListener('visibilitychange',visible))
useHead({link:()=>[{rel:'icon',type:'image/svg+xml',href:`${config.app.baseURL}favicon.svg`}]})

const defaultDesign=computed(()=>({version:1,enabled:true,pages:[{id:'home',slug:'',title:'首页',blocks:[{id:'hero',type:'hero',title:data.value?.settings.brandTitle,body:'',src:'',link:'',button:'',background:data.value?.templateKey==='unseen'?'#eee0d9':'#151719',color:data.value?.templateKey==='unseen'?'#171717':'#f4f4ef',align:'left',width:100,padding:96,columns:2},{id:'projects',type:'projects',title:'作品',body:'',src:'',link:'',button:'',background:data.value?.templateKey==='unseen'?'#eee0d9':'#151719',color:data.value?.templateKey==='unseen'?'#171717':'#f4f4ef',align:'left',width:100,padding:64,columns:2}]}]}))
const visual=computed(()=>!!tenant.value || data.value?.settings.design?.enabled)
const design=computed(()=>data.value?.settings.design?.enabled ? data.value.settings.design : defaultDesign.value)
const pageBase=computed(()=>`${config.app.baseURL}${tenant.value?'sites/'+tenant.value+'/':''}`)
const pageSlug=computed(()=>tenant.value?route.path.replace(/^\/sites\/[^/]+\/?/,'').replace(/\/$/,''):route.path.replace(/^\/|\/$/g,''))
useHead(()=>visual.value?{title:(design.value.pages.find((p:any)=>p.slug===pageSlug.value)?.title||'页面不存在')+' · '+data.value?.settings.brandTitle}:{})
if(visual.value && !design.value.pages.some((p:any)=>p.slug===pageSlug.value))throw createError({statusCode:404,statusMessage:'页面不存在'})
</script>
<template><NuxtRouteAnnouncer/><PageCanvas v-if="visual" :design="design" :content="data" :template-key="data?.templateKey" :base-path="pageBase" :slug="pageSlug"/><template v-else><a class="skip" href="#main">跳到内容</a><SiteHeader/><main id="main"><NuxtPage/></main><SiteFooter/></template></template>