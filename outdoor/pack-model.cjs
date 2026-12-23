// Node-only build helper: transforms glTF 2.0 GLB into a compact pre-batched LCP3 binary.
// Matches the exact batching, rail partitioning, material deduplication, and pillar bounds in scene.js.
'use strict'

const RANGE_95 = /羽球网|餐桌枫木|餐厅钢架|方格吊顶|柱脚瓷砖|球线|网架钢|球柱/
const RANGE_48 = /POLICE|光 荣 榜|习近平|临川第一中学$/
const RANGE_105_MAT = /校训金字|校徽绛红|铜字|花瓣/
const RANGE_105_NAME = /^[不忘初心]$/
const RANGE_125 = /瓦楞/
const RANGE_140 = /花簇|芦苇|红檵木|红叶石楠|溪岸灌木|金叶女贞|连廊灌木|连廊红檵木/
const RANGE_165 = /校界栏杆|礼堂檐灯/
const PILLAR_RE = /廊柱|架空柱|高架立柱/
const PORCH_RE = /白模|浅灰|米白石材|礼堂石柱/

function mulMat4(a, b) {
  const out = new Float64Array(16)
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3]
    out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3
    out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3
    out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3
    out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3
  }
  return out
}

function nodeLocalMat(node) {
  if (node.matrix) return Float64Array.from(node.matrix)
  const [tx, ty, tz] = node.translation || [0, 0, 0]
  const [qx, qy, qz, qw] = node.rotation || [0, 0, 0, 1]
  const [sx, sy, sz] = node.scale || [1, 1, 1]
  const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz
  const xx = qx * x2, xy = qx * y2, xz = qx * z2
  const yy = qy * y2, yz = qy * z2, zz = qz * z2
  const wx = qw * x2, wy = qw * y2, wz = qw * z2
  return Float64Array.from([
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    tx, ty, tz, 1,
  ])
}

function normalMat3(m) {
  // Inverse-transpose of upper-left 3x3 of column-major 4x4 matrix m.
  const a00 = m[0], a01 = m[4], a02 = m[8]
  const a10 = m[1], a11 = m[5], a12 = m[9]
  const a20 = m[2], a21 = m[6], a22 = m[10]
  const b00 = a11 * a22 - a12 * a21
  const b01 = a12 * a20 - a10 * a22
  const b02 = a10 * a21 - a11 * a20
  const det = a00 * b00 + a01 * b01 + a02 * b02
  if (Math.abs(det) < 1e-12) return [1, 0, 0, 0, 1, 0, 0, 0, 1]
  const inv = 1 / det
  // Cofactor matrix divided by det equals inverse-transpose (row-major -> apply directly).
  return [
    b00 * inv, b01 * inv, b02 * inv,
    (a02 * a21 - a01 * a22) * inv, (a00 * a22 - a02 * a20) * inv, (a01 * a20 - a00 * a21) * inv,
    (a01 * a12 - a02 * a11) * inv, (a02 * a10 - a00 * a12) * inv, (a00 * a11 - a01 * a10) * inv,
  ]
}

function readAccessor(gltf, bin, accIdx) {
  const a = gltf.accessors[accIdx]
  const bv = gltf.bufferViews[a.bufferView]
  const offset = (bv.byteOffset || 0) + (a.byteOffset || 0)
  const compCount = a.type === 'SCALAR' ? 1 : a.type === 'VEC2' ? 2 : a.type === 'VEC3' ? 3 : 4
  const total = a.count * compCount
  const buf = bin.buffer, byteOff = bin.byteOffset + offset
  let arr
  if (a.componentType === 5126) {
    arr = new Float32Array(total)
    const src = new Float32Array(buf, byteOff, total)
    arr.set(src)
  } else if (a.componentType === 5125) {
    arr = new Uint32Array(total)
    const src = new Uint32Array(buf, byteOff, total)
    arr.set(src)
  } else if (a.componentType === 5123) {
    arr = new Uint16Array(total)
    const src = new Uint16Array(buf, byteOff, total)
    arr.set(src)
  } else if (a.componentType === 5121) {
    arr = new Uint8Array(total)
    arr.set(new Uint8Array(buf, byteOff, total))
  } else {
    throw new Error(`Unsupported componentType ${a.componentType}`)
  }
  return { count: a.count, compCount, arr }
}

function getRange(matName, nodeName) {
  if (RANGE_95.test(matName)) return 95
  if (RANGE_48.test(nodeName)) return 48
  if (RANGE_105_MAT.test(matName) || RANGE_105_NAME.test(nodeName)) return 105
  if (RANGE_125.test(matName)) return 125
  if (RANGE_140.test(matName)) return 140
  if (RANGE_165.test(matName) || nodeName.includes('中央栏杆竖档')) return 165
  return 0
}

function encodeGLB(glbBuffer) {
  const buf = Buffer.isBuffer(glbBuffer) ? glbBuffer : Buffer.from(glbBuffer)
  const magic = buf.readUInt32LE(0)
  if (magic !== 0x46546c67) throw new Error('Input is not a valid glTF 2.0 GLB')
  const jsonLen = buf.readUInt32LE(12)
  const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen))
  const binChunkOffset = 20 + jsonLen
  const binLen = buf.readUInt32LE(binChunkOffset)
  const bin = buf.subarray(binChunkOffset + 8, binChunkOffset + 8 + binLen)

  // Extract single embedded texture for 菱形球网 if present.
  let netMime = '', netBytes = Buffer.alloc(0)
  const netMat = (gltf.materials || []).find(m => m.name === '菱形球网')
  const texRef = netMat?.pbrMetallicRoughness?.baseColorTexture
  if (texRef !== undefined) {
    const tex = gltf.textures?.[texRef.index]
    const img = tex ? gltf.images?.[tex.source] : null
    if (img && img.bufferView !== undefined) {
      const bv = gltf.bufferViews[img.bufferView]
      const start = bv.byteOffset || 0
      netBytes = Buffer.from(bin.subarray(start, start + bv.byteLength))
      netMime = img.mimeType || 'image/png'
    }
  }

  // Deduplicate materials by (name + porch).
  const matList = []
  const matKeyMap = new Map()
  function getMatIndex(gltfMat, porch) {
    const name = gltfMat?.name || ''
    const pbr = gltfMat?.pbrMetallicRoughness || {}
    const bc = pbr.baseColorFactor || [1, 1, 1, 1]
    const key = `${name}|${porch}`
    if (matKeyMap.has(key)) return matKeyMap.get(key)
    const idx = matList.length
    matKeyMap.set(key, idx)
    matList.push({
      name,
      porch: porch ? 1 : 0,
      color: [bc[0], bc[1], bc[2]],
      rough: pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 1,
      metal: pbr.metallicFactor !== undefined ? pbr.metallicFactor : 0,
      opacity: bc[3] !== undefined ? bc[3] : 1,
    })
    return idx
  }

  const pillars = []
  const batchesMap = new Map()
  const railBatches = []

  function getBatch(key, matIdx, id, range, hasUv) {
    let b = batchesMap.get(key)
    if (!b) {
      b = { matIdx, id, range, hasUv: hasUv ? 1 : 0, rail: 0, pos: [], norm: [], uv: [], idx: [], vCount: 0 }
      batchesMap.set(key, b)
    }
    return b
  }

  const IDENTITY = Float64Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])

  function visitNode(nodeIdx, parentMat) {
    const node = gltf.nodes[nodeIdx]
    const worldMat = mulMat4(parentMat, nodeLocalMat(node))
    if (node.mesh !== undefined) {
      const mesh = gltf.meshes[node.mesh]
      const id = (node.extras && node.extras.layout_id) || (mesh.extras && mesh.extras.layout_id) || ''
      const nodeName = node.name || ''
      const nm = normalMat3(worldMat)
      const isPillar = PILLAR_RE.test(nodeName)
      const m0 = worldMat[0], m1 = worldMat[1], m2 = worldMat[2]
      const m4 = worldMat[4], m5 = worldMat[5], m6 = worldMat[6]
      const m8 = worldMat[8], m9 = worldMat[9], m10 = worldMat[10]
      const m12 = worldMat[12], m13 = worldMat[13], m14 = worldMat[14]

      for (const prim of mesh.primitives) {
        const gltfMat = gltf.materials[prim.material]
        const matName = gltfMat?.name || ''
        const porch = (id === 'HALL' && PORCH_RE.test(matName)) ? 1 : 0
        const matIdx = getMatIndex(gltfMat, porch)
        const range = getRange(matName, nodeName)
        const wantUv = matName === '菱形球网' && prim.attributes.TEXCOORD_0 !== undefined

        const pAcc = readAccessor(gltf, bin, prim.attributes.POSITION)
        const nAcc = prim.attributes.NORMAL !== undefined ? readAccessor(gltf, bin, prim.attributes.NORMAL) : null
        const uAcc = wantUv ? readAccessor(gltf, bin, prim.attributes.TEXCOORD_0) : null
        const iAcc = prim.indices !== undefined ? readAccessor(gltf, bin, prim.indices) : null
        const vc = pAcc.count

        const wPos = new Float32Array(vc * 3)
        const wNorm = new Float32Array(vc * 3)
        let minX = Infinity, minY = Infinity, minZ = Infinity
        let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity

        for (let i = 0; i < vc; i++) {
          const x = pAcc.arr[i * 3], y = pAcc.arr[i * 3 + 1], z = pAcc.arr[i * 3 + 2]
          const wx = m0 * x + m4 * y + m8 * z + m12
          const wy = m1 * x + m5 * y + m9 * z + m13
          const wz = m2 * x + m6 * y + m10 * z + m14
          wPos[i * 3] = wx
          wPos[i * 3 + 1] = wy
          wPos[i * 3 + 2] = wz
          if (isPillar) {
            if (wx < minX) minX = wx
            if (wy < minY) minY = wy
            if (wz < minZ) minZ = wz
            if (wx > maxX) maxX = wx
            if (wy > maxY) maxY = wy
            if (wz > maxZ) maxZ = wz
          }
          if (nAcc) {
            const nx = nAcc.arr[i * 3], ny = nAcc.arr[i * 3 + 1], nz = nAcc.arr[i * 3 + 2]
            const tnx = nm[0] * nx + nm[1] * ny + nm[2] * nz
            const tny = nm[3] * nx + nm[4] * ny + nm[5] * nz
            const tnz = nm[6] * nx + nm[7] * ny + nm[8] * nz
            const len = Math.hypot(tnx, tny, tnz) || 1
            wNorm[i * 3] = tnx / len
            wNorm[i * 3 + 1] = tny / len
            wNorm[i * 3 + 2] = tnz / len
          } else {
            wNorm[i * 3 + 1] = 1
          }
        }
        if (isPillar && vc > 0) pillars.push([minX, minY, minZ, maxX, maxY, maxZ])

        const indices = iAcc ? iAcc.arr : Uint32Array.from({ length: vc }, (_, i) => i)

        if (matName === '校界栏杆') {
          // Partition triangles into 80m cells matching railSections in scene.js.
          const sections = new Map()
          for (let i = 0; i < indices.length; i += 3) {
            const i0 = indices[i], i1 = indices[i + 1], i2 = indices[i + 2]
            const cell = 32 * Math.floor(wPos[i0 * 3] / 80) + Math.floor(wPos[i0 * 3 + 2] / 80)
            let sec = sections.get(cell)
            if (!sec) {
              sec = { remap: new Map(), pos: [], norm: [], idx: [], vCount: 0 }
              sections.set(cell, sec)
            }
            for (const vi of [i0, i1, i2]) {
              let nv = sec.remap.get(vi)
              if (nv === undefined) {
                nv = sec.vCount++
                sec.remap.set(vi, nv)
                sec.pos.push(wPos[vi * 3], wPos[vi * 3 + 1], wPos[vi * 3 + 2])
                sec.norm.push(wNorm[vi * 3], wNorm[vi * 3 + 1], wNorm[vi * 3 + 2])
              }
              sec.idx.push(nv)
            }
          }
          for (const sec of sections.values()) {
            railBatches.push({
              matIdx, id, range: 165, hasUv: 0, rail: 1,
              pos: [new Float32Array(sec.pos)],
              norm: [new Float32Array(sec.norm)],
              uv: [],
              idx: [new Uint32Array(sec.idx)],
              vCount: sec.vCount,
            })
          }
          continue
        }

        const bKey = `${matIdx}|${id}|${range}`
        const b = getBatch(bKey, matIdx, id, range, wantUv)
        const base = b.vCount
        b.pos.push(wPos)
        b.norm.push(wNorm)
        if (wantUv) b.uv.push(uAcc.arr)
        const offIdx = new Uint32Array(indices.length)
        for (let i = 0; i < indices.length; i++) offIdx[i] = indices[i] + base
        b.idx.push(offIdx)
        b.vCount += vc
      }
    }
    if (node.children) {
      for (const ch of node.children) visitNode(ch, worldMat)
    }
  }

  const sceneIdx = gltf.scene !== undefined ? gltf.scene : 0
  for (const rootIdx of gltf.scenes[sceneIdx].nodes) visitNode(rootIdx, IDENTITY)

  const allBatches = [...batchesMap.values(), ...railBatches]
  const batchMeta = []
  const dataChunks = []

  for (const b of allBatches) {
    const vc = b.vCount
    const ic = b.idx.reduce((s, a) => s + a.length, 0)
    const i16 = vc <= 65535 ? 1 : 0

    // Flatten position and quantize to 0.5mm (2000 units/m) -> signed 24-bit planar deltas.
    const posFlat = new Int32Array(vc * 3)
    let off = 0
    for (const chunk of b.pos) {
      for (let i = 0; i < chunk.length; i++) {
        const q = Math.round(chunk[i] * 2000)
        if (q <= -8388600 || q >= 8388600) throw new Error(`Vertex coordinate overflow at ${chunk[i]}`)
        posFlat[off++] = q
      }
    }
    const pBytes = Buffer.allocUnsafe(vc * 9)
    let px = 0, py = 0, pz = 0
    for (let i = 0; i < vc; i++) {
      const dx = posFlat[i * 3] - px; px = posFlat[i * 3]
      const dy = posFlat[i * 3 + 1] - py; py = posFlat[i * 3 + 1]
      const dz = posFlat[i * 3 + 2] - pz; pz = posFlat[i * 3 + 2]
      pBytes[i] = dx & 255
      pBytes[vc + i] = (dx >> 8) & 255
      pBytes[vc * 2 + i] = (dx >> 16) & 255
      pBytes[vc * 3 + i] = dy & 255
      pBytes[vc * 4 + i] = (dy >> 8) & 255
      pBytes[vc * 5 + i] = (dy >> 16) & 255
      pBytes[vc * 6 + i] = dz & 255
      pBytes[vc * 7 + i] = (dz >> 8) & 255
      pBytes[vc * 8 + i] = (dz >> 16) & 255
    }
    dataChunks.push(pBytes)

    // Flatten normal and quantize to signed Int8 planar streams.
    const nBytes = Buffer.allocUnsafe(vc * 3)
    let vi = 0
    for (const chunk of b.norm) {
      for (let i = 0; i < chunk.length; i += 3) {
        nBytes[vi] = Math.max(-127, Math.min(127, Math.round(chunk[i] * 127))) & 255
        nBytes[vc + vi] = Math.max(-127, Math.min(127, Math.round(chunk[i + 1] * 127))) & 255
        nBytes[vc * 2 + vi] = Math.max(-127, Math.min(127, Math.round(chunk[i + 2] * 127))) & 255
        vi++
      }
    }
    dataChunks.push(nBytes)

    // Optional UV stream for 菱形球网.
    if (b.hasUv) {
      const uvFlat = new Float32Array(vc * 2)
      let uOff = 0
      for (const chunk of b.uv) {
        uvFlat.set(chunk, uOff)
        uOff += chunk.length
      }
      dataChunks.push(Buffer.from(uvFlat.buffer, uvFlat.byteOffset, uvFlat.byteLength))
    }

    // Indices: planar byte delta encoding.
    const bpe = i16 ? 2 : 4
    const iBytes = Buffer.allocUnsafe(ic * bpe)
    let prev = 0, ii = 0
    for (const chunk of b.idx) {
      for (let i = 0; i < chunk.length; i++) {
        const cur = chunk[i]
        const d = (cur - prev) | 0
        prev = cur
        iBytes[ii] = d & 255
        iBytes[ic + ii] = (d >> 8) & 255
        if (!i16) {
          iBytes[ic * 2 + ii] = (d >> 16) & 255
          iBytes[ic * 3 + ii] = (d >> 24) & 255
        }
        ii++
      }
    }
    dataChunks.push(iBytes)

    batchMeta.push({
      m: b.matIdx,
      id: b.id,
      r: b.range,
      vc,
      ic,
      i16,
      uv: b.hasUv,
      rail: b.rail,
    })
  }

  const meta = {
    pillars,
    netMime,
    netLen: netBytes.length,
    mats: matList,
    batches: batchMeta,
  }
  const metaBuf = Buffer.from(JSON.stringify(meta), 'utf8')
  const header = Buffer.allocUnsafe(8)
  header.writeUInt32LE(0x3350434c, 0) // 'LCP3'
  header.writeUInt32LE(metaBuf.length, 4)
  return Buffer.concat([header, metaBuf, netBytes, ...dataChunks])
}

exports.encodeGLB = encodeGLB
