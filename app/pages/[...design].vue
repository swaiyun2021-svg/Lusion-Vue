<script setup lang="ts">
const portfolio=usePortfolio();const route=useRoute();
if(!portfolio.value?.settings.design?.enabled && !/^\/sites\/[a-z0-9-]+/.test(route.path))throw createError({statusCode:404,statusMessage:'页面不存在'})
</script>
<template><div /></template>
