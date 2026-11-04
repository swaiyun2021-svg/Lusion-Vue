<script setup lang="ts">
const data=usePortfolio(); const route=useRoute()
const project=computed(()=>data.value?.projects.find(p=>p.slug===route.params.slug))
if(!project.value) throw createError({statusCode:404,statusMessage:'作品不存在或尚未发布'})
const failed=ref(false)
usePageSeo('project',()=>project.value?.seoTitle || project.value?.title || '',()=>project.value?.seoDescription || project.value?.description.slice(0,300) || '')
</script>
<template><article v-if="project" class="project-detail"><NuxtLink class="back-link mono" to="/projects/">← 返回作品</NuxtLink><h1>{{project.title}}</h1><div class="detail-media"><video v-if="project.video" :key="project.video" :src="mediaUrl(project.video)" :poster="mediaUrl(project.cover)" controls playsinline preload="metadata" @error="failed=true"/><img v-else :src="mediaUrl(project.cover)" :alt="project.title" :width="project.width" :height="project.height"/></div><p v-if="failed" role="alert">当前浏览器无法播放此视频。<a :href="mediaUrl(project.video)" target="_blank" rel="noopener">打开视频文件 ↗</a></p><div class="detail-copy"><span class="mono">ABOUT THE PROJECT</span><div><p>{{project.description}}</p><a v-if="safeLink(project.link)" class="pill dark" :href="safeLink(project.link)" target="_blank" rel="noopener noreferrer">查看项目 ↗</a></div></div></article></template>