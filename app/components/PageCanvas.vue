<script setup>
import {computed} from 'vue';
const props=defineProps({design:Object,content:Object,templateKey:String,basePath:{type:String,default:'/'},slug:{type:String,default:''},editing:Boolean,selected:String});
const emit=defineEmits(['select','page']);
const page=computed(()=>props.design?.pages.find(p=>p.slug===props.slug));
const projects=computed(()=>props.content?.projects?.filter(p=>p.status!=='draft' && p.status!=='archived')||[]);
const safe=v=>typeof v==='string' && (/^https?:\/\//i.test(v)||/^\/(?!\/)/.test(v))?v:undefined;
const nav=p=>props.basePath.replace(/\/?$/,'/')+(p.slug ? p.slug+'/' : '');
const blockStyle=b=>({background:b.background,color:b.color,textAlign:b.align,padding:`${b.padding}px clamp(16px,4vw,56px)`,'--columns':b.columns});
</script>
<template>
 <div class="pc-site" :class="templateKey==='unseen'?'pc-warm':'pc-dark'">
  <header class="pc-header"><strong>{{content?.settings?.brandTitle}}</strong><nav aria-label="页面导航"><a v-for="p in design.pages" :key="p.id" :href="nav(p)" :aria-current="slug===p.slug?'page':undefined" @click="editing && ($event.preventDefault(),emit('page',p.slug))">{{p.title}}</a></nav></header>
  <main v-if="page">
   <section v-for="b in page.blocks" :key="b.id" :style="blockStyle(b)" :class="['pc-block',{'pc-selected':editing && selected===b.id}]" @click="editing && emit('select',b.id)">
    <div :style="{maxWidth:b.width+'%',margin:b.align==='left'?'0 auto 0 0':b.align==='right'?'0 0 0 auto':'0 auto'}">
     <template v-if="b.type==='hero' || b.type==='text'"><h1 v-if="b.type==='hero'">{{b.title}}</h1><h2 v-else>{{b.title}}</h2><p>{{b.body}}</p><a v-if="b.button && safe(b.link)" class="pc-button" :href="safe(b.link)" @click="editing && $event.preventDefault()">{{b.button}} ↗</a></template>
     <template v-if="b.type==='image'"><img v-if="safe(b.src)" :src="safe(b.src)" :alt="b.title" loading="lazy"><div v-else class="pc-placeholder">选择图片</div><p>{{b.body}}</p></template>
     <template v-if="b.type==='video'"><video v-if="safe(b.src)" :src="safe(b.src)" controls preload="metadata" playsinline/><div v-else class="pc-placeholder">选择视频</div><h2>{{b.title}}</h2><p>{{b.body}}</p></template>
     <template v-if="b.type==='projects'"><h2>{{b.title || '作品'}}</h2><p>{{b.body}}</p><div class="pc-grid"><article v-for="p in projects" :key="p.slug"><img :src="safe(p.cover)" :alt="p.title" loading="lazy"><h3>{{p.title}}</h3><p>{{p.description}}</p><video v-if="safe(p.video)" :src="safe(p.video)" controls preload="none" playsinline/></article></div><p v-if="!projects.length" class="pc-placeholder">作品即将呈现</p></template>
     <template v-if="b.type==='contact'"><h2>{{b.title || '联系我'}}</h2><p>{{b.body}}</p><a v-if="content?.settings?.contact?.email" :href="'mailto:'+content.settings.contact.email" @click="editing && $event.preventDefault()">{{content.settings.contact.email}}</a></template>
     <div v-if="b.type==='spacer'" aria-hidden="true" style="height:40px"></div>
    </div>
   </section>
   <p v-if="editing && !page.blocks.length" class="pc-placeholder">从区块库添加第一个区块</p>
  </main>
  <main v-else class="pc-placeholder"><h1>页面不存在</h1><a :href="basePath">返回首页</a></main>
  <footer class="pc-footer">{{content?.settings?.footer?.copyright}}</footer>
 </div>
</template>
<style scoped>
.pc-site{font-family:Arial,'PingFang SC',sans-serif;font-size:16px;line-height:1.65;color:#171717;background:#f4f4ef;min-height:100vh;isolation:isolate;container-type:inline-size}.pc-dark{color:#f4f4ef;background:#151719}.pc-warm{background:#eee0d9}.pc-header{display:flex;gap:24px;justify-content:space-between;align-items:center;padding:28px 5%;border-bottom:1px solid #8885}.pc-header nav{display:flex;gap:20px;flex-wrap:wrap}.pc-site a{color:inherit;text-decoration:underline;text-underline-offset:5px}.pc-header a[aria-current]{font-weight:bold}.pc-block{position:relative;overflow-wrap:anywhere}.pc-block h1{font-size:clamp(32px,6cqw,88px);line-height:1.05;letter-spacing:-.035em;margin:0 0 24px}.pc-block h2{font-size:clamp(24px,4cqw,48px);line-height:1.2;margin:0 0 20px}.pc-block h3{font-size:22px;margin:16px 0}.pc-block p{white-space:pre-wrap;margin:0 0 24px}.pc-block img,.pc-block video{display:block;width:100%;max-height:80vh;object-fit:contain;border-radius:4px}.pc-button{display:inline-block;padding:14px 24px;border:1px solid currentColor;border-radius:30px}.pc-grid{display:grid;grid-template-columns:repeat(var(--columns),minmax(0,1fr));gap:28px}.pc-grid img{aspect-ratio:16/10;object-fit:cover}.pc-placeholder{padding:48px 20px;text-align:center;border:1px dashed #8888}.pc-footer{padding:36px 5%;border-top:1px solid #8885}.pc-selected{outline:3px solid #4778e8;outline-offset:-3px}.pc-site :focus-visible{outline:3px solid #4778e8;outline-offset:4px}@container(max-width:650px){.pc-header{align-items:flex-start;flex-direction:column}.pc-grid{grid-template-columns:1fr}.pc-block>div{max-width:100%!important}}
</style>
