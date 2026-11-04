import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
const content=JSON.parse(await readFile(new URL('./fixtures/empty.json',import.meta.url),'utf8'))
let mode='normal'
const api=createServer((req,res)=>{if(mode==='unavailable'){res.writeHead(503);res.end('{}');return}res.setHeader('Content-Type','application/json');res.end(JSON.stringify(mode==='wrong-site'?{...content,siteKey:'unseen-portfolio'}:content))})
await new Promise(r=>api.listen(0,'127.0.0.1',r))
const port=api.address().port
let logs=''
const child=spawn(process.execPath,['.output/server/index.mjs'],{env:{...process.env,NITRO_HOST:'127.0.0.1',NITRO_PORT:'5191',NUXT_APP_BASE_URL:'/lusion/',NUXT_API_INTERNAL_BASE_URL:`http://127.0.0.1:${port}`,NUXT_PUBLIC_SITE_KEY:'lusion-portfolio',NUXT_PUBLIC_SITE_URL:'http://127.0.0.1:5191/lusion/'},stdio:['ignore','pipe','pipe']})
child.stdout.on('data',d=>logs+=d);child.stderr.on('data',d=>logs+=d)
try{
 let available=false;for(let n=0;n<50;n++){try{await fetch('http://127.0.0.1:5191/lusion/');available=true;break}catch{await new Promise(r=>setTimeout(r,100))}}assert.ok(available,logs)
 const request=path=>fetch('http://127.0.0.1:5191/lusion/'+path)
 let r=await request('');assert.equal(r.status,200);let html=await r.text();assert.ok(html.includes('新的作品，即将相遇'));assert.ok(html.includes('<h1>'));assert.ok(html.includes('/lusion/_nuxt/'));assert.ok(html.includes('href="/lusion/favicon.svg"'));assert.ok(!html.includes('href="/favicon.svg"'));console.log('PASS empty SSR and base path')
 for(const path of ['projects/','contact/'])assert.equal((await request(path)).status,200)
 assert.equal((await request('projects/missing/')).status,404);console.log('PASS direct routes and missing project')
 content.projects=[{id:'test-work',slug:'test-work',title:'SSR 测试作品',description:'测试介绍',categories:['motion'],cover:'https://example.com/test.jpg',video:'',width:1280,height:720,seoTitle:'作品专属标题',seoDescription:'作品专属说明'}];content.categories=[{slug:'motion',name:'AI视频',nameEn:'AI'}];content.version++
 r=await request('projects/test-work/');html=await r.text();assert.equal(r.status,200);assert.ok(html.includes('测试介绍'));assert.ok(html.includes('<title>作品专属标题</title>'));console.log('PASS nonempty project detail and SEO')
 r=await request('projects/');html=await r.text();assert.ok(html.includes('SSR 测试作品'));assert.ok(html.includes('AI视频'));console.log('PASS published version refresh, categories, list SSR')
 content.siteKey='child-preview';content.templateKey='lusion';
 r=await request('sites/child-preview/');html=await r.text();assert.equal(r.status,200);assert.ok(html.includes('pc-dark'));assert.ok(html.includes('SSR 测试作品'));
 content.settings.design={version:1,enabled:true,pages:[{id:'home',slug:'',title:'首页',blocks:[{id:'hero',type:'hero',title:'独立子站点',body:'已发布的设计',src:'',link:'',button:'',background:'#151719',color:'#ffffff',align:'left',width:100,padding:60,columns:2}]},{id:'about',slug:'about',title:'关于',blocks:[]}]};
 r=await request('sites/child-preview/');html=await r.text();assert.equal(r.status,200);assert.ok(html.includes('独立子站点'));assert.ok(html.includes('href="/lusion/sites/child-preview/about/"'));assert.ok(!html.includes('新的作品，即将相遇'));
 assert.equal((await request('sites/child-preview/about/')).status,200);assert.equal((await request('sites/child-preview/missing/')).status,404);
 content.siteKey='lusion-portfolio';delete content.settings.design;console.log('PASS dynamic tenant SSR, published design, page navigation and 404');
 mode='wrong-site';assert.equal((await request('')).status,503);mode='unavailable';assert.equal((await request('')).status,503);console.log('PASS reject wrong tenant and upstream failure without static fallback')
}finally{child.kill('SIGTERM');api.close();await new Promise(r=>child.once('exit',r))}
