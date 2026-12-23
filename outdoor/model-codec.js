// Lightweight browser decoder for pre-batched LCP3 campus geometry.
export function isLCP3(buffer) {
  return buffer.byteLength >= 8 && new DataView(buffer, 0, 4).getUint32(0, true) === 0x3350434c
}

export function decodeLCP3(buffer) {
  const header = new DataView(buffer)
  if (header.getUint32(0, true) !== 0x3350434c) throw new Error('Invalid campus model format')
  const metaLen = header.getUint32(4, true)
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, metaLen)))
  let off = 8 + metaLen
  const bytes = new Uint8Array(buffer)
  const netBytes = meta.netLen ? bytes.subarray(off, off + meta.netLen) : null
  off += meta.netLen

  const batches = new Array(meta.batches.length)
  for (let bi = 0; bi < meta.batches.length; bi++) {
    const bm = meta.batches[bi]
    const vc = bm.vc, ic = bm.ic

    // Position: 9 planar bytes (24-bit signed delta at 0.5mm = 2000 units/m).
    const pos = new Float32Array(vc * 3)
    const p0 = off, p1 = p0 + vc, p2 = p1 + vc
    const p3 = p2 + vc, p4 = p3 + vc, p5 = p4 + vc
    const p6 = p5 + vc, p7 = p6 + vc, p8 = p7 + vc
    let px = 0, py = 0, pz = 0
    for (let i = 0; i < vc; i++) {
      px += bytes[p0 + i] | (bytes[p1 + i] << 8) | ((bytes[p2 + i] << 24) >> 8)
      py += bytes[p3 + i] | (bytes[p4 + i] << 8) | ((bytes[p5 + i] << 24) >> 8)
      pz += bytes[p6 + i] | (bytes[p7 + i] << 8) | ((bytes[p8 + i] << 24) >> 8)
      const k = i * 3
      pos[k] = px * 0.0005
      pos[k + 1] = py * 0.0005
      pos[k + 2] = pz * 0.0005
    }
    off += vc * 9

    // Normal: 3 planar Int8 bytes directly into normalized Int8Array (4x less RAM than Float32).
    const norm = new Int8Array(vc * 3)
    const n0 = off, n1 = n0 + vc, n2 = n1 + vc
    for (let i = 0; i < vc; i++) {
      const k = i * 3
      norm[k] = bytes[n0 + i]
      norm[k + 1] = bytes[n1 + i]
      norm[k + 2] = bytes[n2 + i]
    }
    off += vc * 3

    // Optional UV stream.
    let uv = null
    if (bm.uv) {
      const uvLen = vc * 8
      uv = new Float32Array(bytes.slice(off, off + uvLen).buffer)
      off += uvLen
    }

    // Indices: planar delta streams.
    const idx = bm.i16 ? new Uint16Array(ic) : new Uint32Array(ic)
    const i0 = off, i1 = i0 + ic
    let prev = 0
    if (bm.i16) {
      for (let i = 0; i < ic; i++) {
        prev = (prev + (bytes[i0 + i] | (bytes[i1 + i] << 8))) & 0xffff
        idx[i] = prev
      }
      off += ic * 2
    } else {
      const i2 = i1 + ic, i3 = i2 + ic
      for (let i = 0; i < ic; i++) {
        prev = (prev + (bytes[i0 + i] | (bytes[i1 + i] << 8) | (bytes[i2 + i] << 16) | (bytes[i3 + i] << 24))) >>> 0
        idx[i] = prev
      }
      off += ic * 4
    }

    batches[bi] = { m: bm.m, id: bm.id, r: bm.r, rail: bm.rail, pos, norm, uv, idx }
  }

  return { pillars: meta.pillars, netMime: meta.netMime, netBytes, mats: meta.mats, batches }
}
