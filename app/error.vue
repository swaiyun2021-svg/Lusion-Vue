<script setup lang="ts">
import type { NuxtError } from '#app'
defineProps<{error:NuxtError}>()
const config=useRuntimeConfig()
</script>
<template><main class="error-page"><p class="mono">{{error.statusCode}}</p><h1>{{error.statusCode===404?'页面尚未开放':'暂时无法加载作品集'}}</h1><p>{{error.statusCode===404?'该页面不存在，或内容还没有发布。':'内容服务暂时不可用，请稍后重试。'}}</p><button class="pill dark" @click="clearError({redirect:config.app.baseURL})">返回首页 ↗</button></main></template>