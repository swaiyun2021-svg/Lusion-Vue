/**
 * 把 Lusion 原站的宇航员 .buf 模型 + 骨骼动画烘焙成浏览器可直接加载的二进制几何。
 *
 * 数据来源：../Lusion/source/lusion.co/assets/models/tunnels/astronaut_*.buf
 * 原站蒙皮算法（hoisted.CUO_IjfL.js computeTransform）：
 *   pos = qrotate(q1,pos)*w1 + bonePos1*w1 + qrotate(q2,pos)*w2 + bonePos2*w2
 *   qrotate(q,v) = v + 2*cross(q.xyz, cross(q.xyz,v) + q.w*v)
 * 动画纹理布局 frame-major：index = (frame*BONE_COUNT + bone)
 *
 * 输出：public/astronaut/baked/{part}.bin
 *   布局: u32 vertexCount, u32 indexCount,
 *         f32 position[3n], f32 normal[3n], f32 uv[2n], u16 index[m]
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SRC = path.resolve(ROOT, '../Lusion/source/lusion.co/assets/models/tunnels')
const OUT = path.join(ROOT, 'public/astronaut/baked')
const BONE_COUNT = 53
// 选取的动画帧：0 起始姿势；可通过 CLI 覆盖，便于挑选漂浮姿态
const FRAME = Number(process.argv[2] ?? 0)

function parseBuf(file) {
  const buf = fs.readFileSync(path.join(SRC, file))
  const headerLen = buf.readUInt32LE(0)
  const header = JSON.parse(buf.subarray(4, 4 + headerLen).toString('utf8'))
  let off = 4 + headerLen
  const out = {}
  for (const a of header.attributes) {
    const { id, componentSize: C, storageType: type } = a
    const count = id === 'indices' ? header.indexCount : header.vertexCount
    const total = count * C
    const bytes = type.endsWith('8Array') ? 1 : type.endsWith('16Array') ? 2 : 4
    const view = {
      Float32Array: b => new Float32Array(b.buffer, b.byteOffset, total),
      Uint16Array: b => new Uint16Array(b.buffer, b.byteOffset, total),
      Int16Array: b => new Int16Array(b.buffer, b.byteOffset, total),
      Uint8Array: b => new Uint8Array(b.buffer, b.byteOffset, total),
    }
    let arr
    try {
      arr = view[type](buf.subarray(off, off + total * bytes))
    } catch {
      throw new Error(`unsupported storageType ${type}`)
    }
    let values = Array.from(arr)
    if (a.needsPack) {
      const pc = a.packedComponents
      const k = pc.length
      const D = 2 ** (bytes * 8)
      const signed = type.startsWith('Int')
      const ne = signed ? D * 0.5 : 0
      const re = 1 / D
      values = values.map((v, i) => (v + ne) * re * pc[i % k].delta + pc[i % k].from)
    }
    out[id] = values
    off += total * bytes
  }
  return { header, data: out }
}

const anim = parseBuf('astronaut_animations.buf')
const bonePos = anim.data.position
const boneOrient = anim.data.orient
const boneAt = (bone, frame) => {
  const i = (frame * BONE_COUNT + bone) * 3
  const j = (frame * BONE_COUNT + bone) * 4
  return {
    p: [bonePos[i], bonePos[i + 1], bonePos[i + 2]],
    q: [boneOrient[j], boneOrient[j + 1], boneOrient[j + 2], boneOrient[j + 3]],
  }
}
const qrotate = ([x, y, z, w], v) => {
  // v + 2*cross(q.xyz, cross(q.xyz,v) + q.w*v)
  const cx = y * v[2] - z * v[1]
  const cy = z * v[0] - x * v[2]
  const cz = x * v[1] - y * v[0]
  const ix = cx + w * v[0]
  const iy = cy + w * v[1]
  const iz = cz + w * v[2]
  return [
    v[0] + 2 * (y * iz - z * iy),
    v[1] + 2 * (z * ix - x * iz),
    v[2] + 2 * (x * iy - y * ix),
  ]
}

const PARTS = ['helmet', 'helmet_glass', 'glove_shoes', 'wearpack']
fs.mkdirSync(OUT, { recursive: true })
for (const part of PARTS) {
  const { header, data } = parseBuf(`astronaut_${part}.buf`)
  const n = header.vertexCount
  const pos = data.position
  const nor = data.normal
  const uv = data.uv
  const bi = data.boneIndices
  const bw = data.boneWeights
  const idx = data.indices
  if (!pos || !nor || !uv || !bi || !bw) {
    console.warn(`skip ${part}: missing skin attrs`, Object.keys(data))
    continue
  }
  const bones = []
  for (let b = 0; b < BONE_COUNT; b++) bones.push(boneAt(b, FRAME))
  const outPos = new Float32Array(n * 3)
  const outNor = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const v = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]
    const nv = [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]]
    const b0 = bi[i * 2], b1 = bi[i * 2 + 1]
    const w0 = bw[i * 2], w1 = bw[i * 2 + 1]
    const { p: p0, q: q0 } = bones[b0]
    const { p: p1, q: q1 } = bones[b1]
    const r0 = qrotate(q0, v), r1 = qrotate(q1, v)
    const nr0 = qrotate(q0, nv), nr1 = qrotate(q1, nv)
    for (let k = 0; k < 3; k++) {
      outPos[i * 3 + k] = (r0[k] + p0[k]) * w0 + (r1[k] + p1[k]) * w1
      outNor[i * 3 + k] = nr0[k] * w0 + nr1[k] * w1
    }
    const nl = Math.hypot(outNor[i * 3], outNor[i * 3 + 1], outNor[i * 3 + 2]) || 1
    outNor[i * 3] /= nl; outNor[i * 3 + 1] /= nl; outNor[i * 3 + 2] /= nl
  }
  const outUv = new Float32Array(uv)
  const outIdx = new Uint16Array(idx)
  const buf = Buffer.alloc(8 + outPos.byteLength + outNor.byteLength + outUv.byteLength + outIdx.byteLength)
  let o = 0
  buf.writeUInt32LE(n, o); o += 4
  buf.writeUInt32LE(idx.length, o); o += 4
  Buffer.from(outPos.buffer).copy(buf, o); o += outPos.byteLength
  Buffer.from(outNor.buffer).copy(buf, o); o += outNor.byteLength
  Buffer.from(outUv.buffer).copy(buf, o); o += outUv.byteLength
  Buffer.from(outIdx.buffer).copy(buf, o)
  const dest = path.join(OUT, `${part}.bin`)
  fs.writeFileSync(dest, buf)
  const xs = [], ys = [], zs = []
  for (let i = 0; i < n; i++) { xs.push(outPos[i * 3]); ys.push(outPos[i * 3 + 1]); zs.push(outPos[i * 3 + 2]) }
  console.log(`${part}: verts=${n} tris=${idx.length / 3} bounds x[${Math.min(...xs).toFixed(2)},${Math.max(...xs).toFixed(2)}] y[${Math.min(...ys).toFixed(2)},${Math.max(...ys).toFixed(2)}] z[${Math.min(...zs).toFixed(2)},${Math.max(...zs).toFixed(2)}] -> ${(buf.length / 1024).toFixed(0)}KB`)
}
console.log(`baked frame ${FRAME} into ${OUT}`)
