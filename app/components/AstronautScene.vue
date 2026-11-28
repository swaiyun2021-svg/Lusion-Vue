<script setup lang="ts">
// 结尾宇航员场景：使用 Lusion 原站的真实宇航员模型（经 scripts/bake-astronaut.mjs 烘焙）
// 与贴图，在隧道/星空中缓慢漂浮。仅客户端渲染，SSR 阶段输出静态占位。
const container = ref<HTMLElement>()
const paused = ref(false)
const ready = ref(false)
const failed = ref(false)
let stop: (() => void) | undefined
let redraw: (() => void) | undefined
watch(paused, () => redraw?.())

const BASE = '/astronaut/'

function parseBaked(buf: ArrayBuffer, THREE: any) {
  const dv = new DataView(buf)
  const vertexCount = dv.getUint32(0, true)
  const indexCount = dv.getUint32(4, true)
  const o = 8
  const pos = new Float32Array(buf, o, vertexCount * 3)
  const nor = new Float32Array(buf, o + vertexCount * 3 * 4, vertexCount * 3)
  const uv = new Float32Array(buf, o + vertexCount * 6 * 4, vertexCount * 2)
  const idx = new Uint16Array(buf, o + vertexCount * 8 * 4, indexCount)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setIndex(new THREE.BufferAttribute(idx, 1))
  g.computeBoundingSphere()
  return g
}

onMounted(async () => {
  if (!container.value) return
  const element = container.value
  let THREE: any
  try { THREE = await import('three') } catch { failed.value = true; return }
  if (!container.value) return

  let renderer: any
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
  } catch { failed.value = true; return }

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  paused.value = motion.matches
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
  renderer.setClearColor(0x06080f, 1)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.25
  element.prepend(renderer.domElement)
  renderer.domElement.setAttribute('aria-hidden', 'true')

  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(0x06080f, 0.045)
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120)
  camera.position.set(0, 0, 6.2)

  // 灯光：冷色主光 + 暖色边缘光，模拟隧道尽头光源打在宇航服上
  scene.add(new THREE.HemisphereLight(0xbcd2ff, 0x0a0c14, 1.6))
  const key = new THREE.DirectionalLight(0xffffff, 3.2)
  key.position.set(-3, 3, 5)
  scene.add(key)
  const rim = new THREE.DirectionalLight(0x6f8cff, 2.2)
  rim.position.set(4, -2, -3)
  scene.add(rim)
  const warm = new THREE.PointLight(0xffb27a, 18, 30)
  warm.position.set(-6, 1, -8)
  scene.add(warm)

  const astronaut = new THREE.Group()
  scene.add(astronaut)
  const disposables: any[] = []

  async function loadBaked(name: string) {
    const res = await fetch(`${BASE}baked/${name}.bin`)
    if (!res.ok) throw new Error(`baked ${name}: ${res.status}`)
    return parseBaked(await res.arrayBuffer(), THREE)
  }
  function loadTexture(loader: any, name: string, srgb = false) {
    return new Promise<any>((resolve, reject) => {
      loader.load(`${BASE}textures/${name}.webp`, (t: any) => {
        if (srgb) t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4)
        resolve(t)
      }, undefined, reject)
    })
  }

  try {
    const texLoader = new THREE.TextureLoader()
    const [helmet, glass, gloves, pack, helmetBase, helmetNor, helmetArm, glovesBase, glovesNor, glovesArm, packBase, packNor, packArm] = await Promise.all([
      loadBaked('helmet'), loadBaked('helmet_glass'), loadBaked('glove_shoes'), loadBaked('wearpack'),
      loadTexture(texLoader, 'astronaut_helmet_base', true),
      loadTexture(texLoader, 'astronaut_helmet_nor'),
      loadTexture(texLoader, 'astronaut_helmet_arm'),
      loadTexture(texLoader, 'astronaut_glove_shoes_base', true),
      loadTexture(texLoader, 'astronaut_glove_shoes_nor'),
      loadTexture(texLoader, 'astronaut_glove_shoes_arm'),
      loadTexture(texLoader, 'astronaut_wearpack_base', true),
      loadTexture(texLoader, 'astronaut_wearpack_nor'),
      loadTexture(texLoader, 'astronaut_wearpack_arm'),
    ])
    const geometries = [helmet, glass, gloves, pack]
    const textures = [helmetBase, helmetNor, helmetArm, glovesBase, glovesNor, glovesArm, packBase, packNor, packArm]
    disposables.push(...geometries, ...textures)

    const suit = (base: any, nor: any, arm: any, roughness: number) => new THREE.MeshStandardMaterial({
      map: base, normalMap: nor, roughnessMap: arm, metalnessMap: arm,
      color: 0xffffff, roughness, metalness: 0.35, normalScale: new THREE.Vector2(0.9, 0.9),
    })
    const helmetMat = suit(helmetBase, helmetNor, helmetArm, 0.42)
    const glovesMat = suit(glovesBase, glovesNor, glovesArm, 0.62)
    const packMat = suit(packBase, packNor, packArm, 0.55)
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0a1a33, metalness: 0.6, roughness: 0.08, transmission: 0.25,
      transparent: true, opacity: 0.82, clearcoat: 1, clearcoatRoughness: 0.04,
      side: THREE.DoubleSide,
    })
    disposables.push(helmetMat, glovesMat, packMat, glassMat)

    const parts: [any, any][] = [[helmet, helmetMat], [gloves, glovesMat], [pack, packMat], [glass, glassMat]]
    for (const [geo, mat] of parts) {
      const mesh = new THREE.Mesh(geo, mat)
      astronaut.add(mesh)
    }

    // 面部贴图：贴在面罩内侧，让头盔里隐约透出脸
    const face = await new Promise<any>(resolve => {
      new THREE.TextureLoader().load(`${BASE}textures/face.png`, (t: any) => { t.colorSpace = THREE.SRGBColorSpace; resolve(t) }, undefined, () => resolve(null))
    }).catch(() => null)
    if (face) {
      textures.push(face)
      const faceMat = new THREE.MeshBasicMaterial({ map: face, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
      const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), faceMat)
      facePlane.position.set(0, 0.78, 0.12)
      astronaut.add(facePlane)
      disposables.push(faceMat, facePlane.geometry)
    }

    // 隧道：向远处延伸的环 + 星点，营造"Step into a new world"的纵深
    const ringGeo = new THREE.TorusGeometry(3.4, 0.012, 6, 96)
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x2a3a6a, transparent: true, opacity: 0.35 })
    const rings: any[] = []
    for (let i = 0; i < 14; i++) {
      const ring = new THREE.Mesh(ringGeo, ringMat)
      ring.position.z = -i * 2.1
      ring.rotation.z = i * 0.18
      scene.add(ring)
      rings.push(ring)
    }
    disposables.push(ringGeo, ringMat)

    const starCount = 420
    const starPos = new Float32Array(starCount * 3)
    let seed = 7
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
    for (let i = 0; i < starCount; i++) {
      const a = rand() * Math.PI * 2
      const r = 2.4 + rand() * 9
      starPos[i * 3] = Math.cos(a) * r
      starPos[i * 3 + 1] = Math.sin(a) * r
      starPos[i * 3 + 2] = -rand() * 40 + 6
    }
    const starGeo = new THREE.BufferGeometry()
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
    const starMat = new THREE.PointsMaterial({ color: 0x9db4ff, size: 0.035, transparent: true, opacity: 0.75, sizeAttenuation: true })
    const stars = new THREE.Points(starGeo, starMat)
    scene.add(stars)
    disposables.push(starGeo, starMat)

    // 宇航员整体朝向：让飞行姿势正对镜头并略微倾斜
    astronaut.rotation.set(-0.12, 0.28, -0.08)
    astronaut.position.set(0, 0, 0)
    astronaut.scale.setScalar(1.25)

    let frame = 0, active = true, disposed = false, last = 0, time = 0, targetX = 0, targetY = 0

    function resize() {
      if (disposed) return
      const w = element.clientWidth, h = element.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.position.z = w < 640 ? 7.6 : 6.2
      camera.updateProjectionMatrix()
      render()
    }
    function render() { renderer.render(scene, camera) }
    function tick(now: number) {
      frame = 0
      if (disposed) return
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      time += dt
      astronaut.rotation.y += (0.28 + targetX - astronaut.rotation.y) * 0.02
      astronaut.rotation.x += (-0.12 + targetY - astronaut.rotation.x) * 0.02
      astronaut.position.y = Math.sin(time * 0.6) * 0.12
      astronaut.position.x = Math.sin(time * 0.35) * 0.08
      for (let i = 0; i < rings.length; i++) {
        rings[i]!.rotation.z += dt * 0.03
      }
      stars.rotation.z += dt * 0.006
      render()
      if (!paused.value && active && !document.hidden) frame = requestAnimationFrame(tick)
    }
    function schedule() {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
      if (!disposed && !paused.value && active && !document.hidden) {
        last = performance.now()
        frame = requestAnimationFrame(tick)
      } else if (!disposed) render()
    }
    redraw = schedule
    function pointer(e: PointerEvent) {
      if (paused.value) return
      const rect = element.getBoundingClientRect()
      targetX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.5
      targetY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.28
    }
    function preference() { paused.value = motion.matches; schedule() }

    const ro = new ResizeObserver(resize)
    ro.observe(element)
    const io = new IntersectionObserver(entries => { active = !!entries[0]?.isIntersecting; schedule() })
    io.observe(element)
    document.addEventListener('visibilitychange', schedule)
    element.addEventListener('pointermove', pointer)
    motion.addEventListener('change', preference)

    resize()
    ready.value = true
    schedule()

    stop = () => {
      disposed = true
      cancelAnimationFrame(frame)
      ro.disconnect(); io.disconnect()
      document.removeEventListener('visibilitychange', schedule)
      element.removeEventListener('pointermove', pointer)
      motion.removeEventListener('change', preference)
      disposables.forEach(d => d.dispose?.())
      renderer.dispose()
      renderer.domElement.remove()
      redraw = undefined
    }
  } catch (err) {
    console.error('[AstronautScene] load failed', err)
    failed.value = true
  }
})

onBeforeUnmount(() => stop?.())
</script>

<template>
  <div ref="container" class="astronaut" role="group" aria-label="宇航员在隧道星空中缓慢漂浮的三维场景">
    <div v-if="!ready && !failed" class="scene-fallback" aria-hidden="true"><span>✚</span><span>✚</span><span>✚</span></div>
    <div v-if="failed" class="scene-fallback scene-error" aria-hidden="true"><span>宇航员场景不可用</span></div>
    <div v-if="ready" class="astronaut-caption" aria-hidden="true">
      <span class="mono">STEP INTO A NEW WORLD</span>
      <span class="mono">✦ &nbsp; ASTRONAUT / 01</span>
    </div>
    <button v-if="ready" class="scene-pause" :aria-label="paused?'播放宇航员动画':'暂停宇航员动画'" :aria-pressed="paused" @click="paused=!paused">{{paused?'▶':'Ⅱ'}}</button>
  </div>
</template>
