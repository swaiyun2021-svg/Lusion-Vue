<script setup lang="ts">
const data=usePortfolio();const s=useSettings(); const route=useRoute();const router=useRouter();usePageSeo('projects')
const selected=computed(()=>typeof route.query.category==='string' && data.value?.categories.some(c=>c.slug===route.query.category) ? route.query.category : '')
const projects=computed(()=>data.value?.projects.filter(p=>!selected.value || p.categories.includes(selected.value)) || [])
function select(category:string){router.replace({query:category?{category}:{}})}
</script>
<template><section class="page-heading"><p class="mono">{{s.projects.subtitle}}</p><h1>{{s.projects.title}}<sup>{{data?.projects.length || 0}}</sup></h1></section><section class="works"><div class="filters" role="group" :aria-label="s.projects.filterLabel"><button class="pill" :class="{dark:!selected}" :aria-pressed="!selected" @click="select('')">{{s.projects.allLabel}}</button><button v-for="c in data?.categories" :key="c.slug" class="pill" :class="{dark:selected===c.slug}" :aria-pressed="selected===c.slug" @click="select(c.slug)">{{c.name}}</button></div><ProjectGrid :projects="projects"/></section></template>