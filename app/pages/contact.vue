<script setup lang="ts">
const s=useSettings(); usePageSeo('contact')
const email=computed(()=>s.value.contact.email && !/(@portfolio\.local|@example\.(com|org)|\.invalid$)/i.test(s.value.contact.email) ? s.value.contact.email : '')
</script>
<template><section class="contact-page"><p class="mono">{{s.hero.subtitle}}</p><h1>{{s.contact.heading}}<span class="blue" aria-hidden="true">↗</span></h1><p class="contact-description">{{s.contact.description}}</p><a v-if="email" class="email-link" :href="`mailto:${email}`">{{email}}</a><p v-else class="muted">联系方式即将更新。</p><div class="contact-details"><a v-if="s.contact.phone" :href="`tel:${s.contact.phone.replace(/[^+0-9]/g,'')}`">{{s.contact.phone}}</a><p v-if="s.contact.addresses">{{s.contact.addresses}}</p></div></section></template>