<script setup lang="ts">
const container=ref<HTMLElement>();const paused=ref(false);const ready=ref(false)
let stop:(()=>void)|undefined;let redraw:(()=>void)|undefined
watch(paused,()=>redraw?.())
onMounted(async()=>{
 if(!container.value)return
 const THREE=await import('three')
 if(!container.value)return
 let renderer:InstanceType<typeof THREE.WebGLRenderer>
 try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'})}catch{return}
 const element=container.value; const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
 paused.value=motion.matches
 renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));renderer.setClearColor('#11151b');renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3
 element.prepend(renderer.domElement);renderer.domElement.setAttribute('aria-hidden','true')
 const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(34,1,.1,100);camera.position.set(0,0,20)
 scene.add(new THREE.HemisphereLight(0xe2e8ff,0x1a1c31,2))
 const light=new THREE.DirectionalLight(0xffffff,5);light.position.set(-4,6,7);scene.add(light)
 const rim=new THREE.DirectionalLight(0x789aff,1.5);rim.position.set(5,-2,2);scene.add(rim)
 const group=new THREE.Group();scene.add(group)
 const profile=[new THREE.Vector2(.31,-1.35),new THREE.Vector2(.35,-1.4),new THREE.Vector2(.53,-1.4),new THREE.Vector2(.6,-1.33),new THREE.Vector2(.6,1.33),new THREE.Vector2(.53,1.4),new THREE.Vector2(.35,1.4),new THREE.Vector2(.31,1.35),new THREE.Vector2(.31,-1.35)]
 const geometry=new THREE.LatheGeometry(profile,40)
 const materials=[0x0828d4,0xe6e9ed,0x141620].map(color=>new THREE.MeshStandardMaterial({color,roughness:.38,metalness:.22}))
 const objects: {mesh:InstanceType<typeof THREE.Group>;y:number;phase:number}[]=[]
 let seed=32;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
 for(let i=0;i<20;i++){
  const cross=new THREE.Group();const material=materials[i%3]!
  for(let axis=0;axis<3;axis++){const tube=new THREE.Mesh(geometry,material);if(axis===1)tube.rotation.z=Math.PI/2;if(axis===2)tube.rotation.x=Math.PI/2;cross.add(tube)}
  const col=i%5,row=Math.floor(i/5);cross.position.set((col-2)*2.45+(random()-.5)*1.2,(row-1.5)*2.3+(random()-.5), (random()-.5)*4)
  cross.rotation.set(random()*Math.PI,random()*Math.PI,random()*Math.PI);cross.scale.setScalar(.75+random()*.5);group.add(cross);objects.push({mesh:cross,y:cross.position.y,phase:random()*6})
 }
 let frame=0,active=true,last=0,time=0,targetX=0,targetY=0,disposed=false
 function resize(){if(disposed)return;const width=element.clientWidth,height=element.clientHeight;renderer.setSize(width,height);camera.aspect=width/height;camera.position.z=width<600?26:20;group.scale.setScalar(width<600?1.2:1.8);camera.updateProjectionMatrix();render()}
 function render(){renderer.render(scene,camera)}
 function tick(now:number){frame=0;if(disposed)return;const dt=Math.min((now-last)/1000,.05);last=now;time+=dt;group.rotation.y+=(targetX-group.rotation.y)*.035;group.rotation.x+=(targetY-group.rotation.x)*.035;for(const o of objects){o.mesh.rotation.y+=dt*.1;o.mesh.rotation.z+=dt*.04;o.mesh.position.y=o.y+Math.sin(time*.45+o.phase)*.26}render();if(!paused.value&&active&&!document.hidden)frame=requestAnimationFrame(tick)}
 function schedule(){if(frame)cancelAnimationFrame(frame);frame=0;if(!disposed&&!paused.value&&active&&!document.hidden){last=performance.now();frame=requestAnimationFrame(tick)}else if(!disposed)render()}
 redraw=schedule
 function pointer(e:PointerEvent){if(paused.value)return;const rect=element.getBoundingClientRect();targetX=((e.clientX-rect.left)/rect.width-.5)*.3;targetY=((e.clientY-rect.top)/rect.height-.5)*.18}
 function preference(){paused.value=motion.matches;schedule()}
 const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(element)
 const intersection=new IntersectionObserver(entries=>{active=!!entries[0]?.isIntersecting;schedule()});intersection.observe(element)
 document.addEventListener('visibilitychange',schedule);element.addEventListener('pointermove',pointer);motion.addEventListener('change',preference)
 resize();ready.value=true;schedule()
 stop=()=>{disposed=true;cancelAnimationFrame(frame);resizeObserver.disconnect();intersection.disconnect();document.removeEventListener('visibilitychange',schedule);element.removeEventListener('pointermove',pointer);motion.removeEventListener('change',preference);geometry.dispose();materials.forEach(m=>m.dispose());renderer.dispose();renderer.domElement.remove();redraw=undefined}
})
onBeforeUnmount(()=>stop?.())
</script>
<template><div ref="container" class="sculpture" role="group" aria-label="蓝、白、黑色几何雕塑缓缓旋转"><div v-if="!ready" class="scene-fallback" aria-hidden="true"><span>✚</span><span>✚</span><span>✚</span></div><button v-if="ready" class="scene-pause" :aria-label="paused?'播放装饰动画':'暂停装饰动画'" :aria-pressed="paused" @click="paused=!paused">{{paused?'▶':'Ⅱ'}}</button></div></template>