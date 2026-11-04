<script setup lang="ts">
import type { Project } from '~/types/portfolio'
defineProps<{projects:Project[]}>()
const data=usePortfolio()
function categoryName(slug:string){return data.value?.categories.find(c=>c.slug===slug)?.name || slug}
</script>
<template><div v-if="projects.length" class="project-grid"><NuxtLink v-for="(p,i) in projects" :key="p.slug" :to="`/projects/${p.slug}/`" class="project-card"><div class="project-image"><img :src="mediaUrl(p.cover)" :alt="p.title" :width="p.width" :height="p.height" loading="lazy"/><span class="circle-arrow" aria-hidden="true">↗</span></div><div class="project-info"><h2>{{p.title}}</h2><span class="mono">{{String(i+1).padStart(2,'0')}}</span></div><p class="project-tags">{{p.categories.map(categoryName).join(' / ')}}</p></NuxtLink></div><div v-else class="empty-state"><div class="empty-symbol" aria-hidden="true">＋</div><h2>新的作品，即将相遇。</h2><p>这里还没有已发布的作品，敬请期待。</p></div></template>