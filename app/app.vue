<script setup lang="ts">
import type { Portfolio } from '~/types/portfolio'
const config=useRuntimeConfig()
const {data,error,refresh}=await useAsyncData<Portfolio>('portfolio',()=> $fetch(`${config.app.baseURL}api/portfolio`))
if (!data.value) throw createError({statusCode:error.value?.statusCode || 503,statusMessage:'作品集暂时不可用'})
watch(error, value=>{if(value)showError({statusCode:value.statusCode || 503,statusMessage:'作品集暂时不可用'})})
const route=useRoute(); let lastRefresh=0
const refreshContent=()=>{ if (Date.now()-lastRefresh>2000) {lastRefresh=Date.now(); void refresh()} }
watch(()=>route.fullPath,refreshContent)
function visible(){ if(document.visibilityState==='visible')refreshContent() }
onMounted(()=>document.addEventListener('visibilitychange',visible))
onBeforeUnmount(()=>document.removeEventListener('visibilitychange',visible))
useHead({link:()=>[{rel:'icon',type:'image/svg+xml',href:`${config.app.baseURL}favicon.svg`}]})
</script>
<template><NuxtRouteAnnouncer/><a class="skip" href="#main">跳到内容</a><SiteHeader/><main id="main"><NuxtPage/></main><SiteFooter/></template>