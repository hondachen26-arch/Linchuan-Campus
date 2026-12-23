import * as T from 'three'

// Photo-matched urban surroundings strictly outside the campus boundary and outer roads.
export function buildSurroundings(scene, plan) {
  const poly = plan.boundary || []
  const group = new T.Group()
  group.name = 'surrounding-city'
  scene.add(group)

  let seed = 202612
  const rnd = () => (seed = (48271 * seed) % 2147483647) / 2147483647

  function inPoly(x, z) {
    let inside = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, zi] = poly[i], [xj, zj] = poly[j]
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
    }
    return inside
  }
  function segDist(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)))
    return Math.hypot(px - (ax + t * dx), pz - (az + t * dz))
  }
  function polyDist(x, z) {
    let best = 1e9
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const d = segDist(x, z, poly[j][0], poly[j][1], poly[i][0], poly[i][1])
      if (d < best) best = d
    }
    return best
  }
  function southRoadZ(x) {
    if (x >= -18) return 344
    if (x >= -50) return 344 + (-18 - x) / 32 * 4
    if (x >= -125) return 348 + (-50 - x) / 75 * 12
    return 360 + (-125 - x) / 75 * 14
  }
  function hitsRoad(x, z, w, d) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2
    const rz = southRoadZ(x)
    if (z1 > rz - 15 && z0 < rz + 15 && x1 > -300 && x0 < 305) return true // 学成路
    if (x1 > 250 && x0 < 301 && z1 > -365 && z0 < 470) return true // 才都大道
    if (z1 > -358 && z0 < -343 && x1 > 45 && x0 < 295) return true // 翰林路
    // 临川大道 NW diagonal corridor
    const rad = Math.hypot(w, d) * 0.42 + 11
    if (segDist(x, z, -194, -233, 94, -434) < rad) return true
    return false
  }
  function canPlace(x, z, w, d, pad = 11) {
    if (hitsRoad(x, z, w, d)) return false
    const pts = [
      [x, z], [x - w / 2, z - d / 2], [x + w / 2, z - d / 2],
      [x + w / 2, z + d / 2], [x - w / 2, z + d / 2],
      [x, z - d / 2], [x, z + d / 2], [x - w / 2, z], [x + w / 2, z],
    ]
    for (const [px, pz] of pts) {
      if (inPoly(px, pz) || polyDist(px, pz) < pad) return false
    }
    return true
  }

  // Shared materials with procedural facade windows & night glow
  const uNight = { value: 0 }
  const slabMat = new T.MeshLambertMaterial({ color: 0xffffff })
  slabMat.onBeforeCompile = s => {
    s.uniforms.uNight = uNight
    s.vertexShader = 'varying vec3 vWp; varying vec3 vWn;\n' + s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvec4 wp4=instanceMatrix*vec4(position,1.0);vWp=wp4.xyz;vWn=normalize(mat3(instanceMatrix)*normal);'
    )
    s.fragmentShader = 'uniform float uNight; varying vec3 vWp; varying vec3 vWn;\n' + s.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float isWall = step(abs(vWn.y), 0.5);
      vec2 uv = vec2(vWp.x + vWp.z, vWp.y) / vec2(3.6, 3.1);
      vec2 cell = floor(uv);
      vec2 f = fract(uv);
      float winX = smoothstep(0.18, 0.22, f.x) * (1.0 - smoothstep(0.78, 0.82, f.x));
      float winY = smoothstep(0.22, 0.27, f.y) * (1.0 - smoothstep(0.74, 0.79, f.y));
      float isWin = winX * winY * isWall;
      float hash = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
      float slabBand = 1.0 - smoothstep(0.0, 0.08, abs(f.y - 0.04));
      vec3 glassCol = mix(vec3(0.20, 0.28, 0.34), vec3(0.32, 0.42, 0.48), step(0.5, hash));
      float lit = step(0.62, hash) * uNight;
      glassCol = mix(glassCol, vec3(1.0, 0.78, 0.44), lit);
      diffuseColor.rgb *= 1.0 - slabBand * 0.14 * isWall;
      diffuseColor.rgb = mix(diffuseColor.rgb, glassCol, isWin * 0.88);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.81,.85,.84), .89*smoothstep(65.,320.,cameraPosition.y)*(1.-uNight));`
    ).replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(0.95, 0.70, 0.34) * (isWin * step(0.66, hash) * uNight * 0.9);`
    )
  }

  // Street-front commercial fascia CanvasTexture (colorful signage + recessed glass)
  const shopCan = document.createElement('canvas')
  shopCan.width = 512; shopCan.height = 64
  const sc = shopCan.getContext('2d')
  const signCols = ['#c2352c', '#1e5d9e', '#2d8b57', '#d97222', '#263952', '#e8e2d5', '#b53848', '#2f6d80']
  for (let i = 0; i < 8; i++) {
    sc.fillStyle = '#202b33'
    sc.fillRect(i * 64, 24, 64, 40)
    sc.fillStyle = '#536875'
    sc.fillRect(i * 64 + 4, 28, 56, 32)
    sc.fillStyle = '#1b242c'
    sc.fillRect(i * 64 + 14, 32, 36, 28)
    sc.fillStyle = signCols[(i + 1) % signCols.length]
    sc.fillRect(i * 64 + 1, 2, 62, 20)
    sc.fillStyle = 'rgba(255,255,255,0.72)'
    sc.fillRect(i * 64 + 10, 9, 44, 6)
  }
  const shopTex = new T.CanvasTexture(shopCan)
  shopTex.colorSpace = T.SRGBColorSpace
  shopTex.wrapS = T.RepeatWrapping
  shopTex.repeat.set(3, 1)
  const shopMat = new T.MeshLambertMaterial({ map: shopTex })
  const plainMat = new T.MeshLambertMaterial({ color: 0xffffff })

  // Buckets for InstancedMeshes
  const slabs = []   // { x, y, z, w, h, d, col, ry? }
  const solids = []  // plain roofs, balconies, awnings, penthouses, hipped roofs
  const hipped = []  // pitched red roof caps (ConeGeometry 4 sides)
  const shops = []   // ground-floor shop strips

  const addSlab = (x, z, w, d, h, col, y0 = 0, ry = 0) => {
    slabs.push({ x, y: y0 + h / 2 - 1.7, z, w, h, d, col, ry })
  }
  const addSolid = (x, z, w, d, h, col, y0 = 0, ry = 0) => {
    solids.push({ x, y: y0 + h / 2 - 1.7, z, w, h, d, col, ry })
  }
  const addHip = (x, z, w, d, h, col, y0 = 0) => {
    hipped.push({ x, y: y0 + h / 2 - 1.7, z, w, h, d, col })
  }
  const addShop = (x, z, w, d, h = 4.4, ry = 0) => {
    shops.push({ x, y: h / 2 - 1.7, z, w, h, d, ry })
  }

  // Helper: ~12F warm dusty-terracotta residential-over-shop slab along 学成路 (Fig. 1 red-circled style)
  function addSouthShopSlab(x, z, w, d, h, ry = 0) {
    if (!canPlace(x, z, w, d, 10)) return
    const cr = Math.cos(ry), sr = Math.sin(ry)
    addShop(x, z, w + 0.3, d + 0.3, 4.2, ry)
    addSolid(x, z, w + 0.9, d + 0.9, 0.35, 0xc8cbc9, 4.2, ry)
    addSlab(x, z, w, d, h - 4.55, 0xbc6747, 4.55, ry)
    const nCol = Math.max(2, Math.floor(w / 14))
    for (let i = 0; i < nCol; i++) {
      const dx = -w / 2 + (i + 0.5) * (w / nCol)
      const bx = x + dx * cr, bz = z - dx * sr
      addSlab(bx, bz, 3.4, d + 0.55, h - 4.55, 0xdfe3e6, 4.55, ry)
      addSolid(bx, bz, 3.6, 4.2, 2.2, 0xcfd4d9, h, ry)
    }
    addSolid(x, z, w + 0.55, d + 0.55, 0.55, 0xe2e5e8, h, ry)
  }

  // Helper: Warm muted residential high-rise with windowed balcony stacks (no candy-cane stripes!)
  function addBrickHighRise(x, z, w, d, h) {
    if (!canPlace(x, z, w, d, 12)) return
    addSlab(x, z, w, d, h, 0x9e5544)
    for (const dx of [-w * 0.28, 0, w * 0.28]) {
      addSlab(x + dx, z, 3.8, d + 0.65, h - 0.8, 0xdce0e4, 0.8)
      addSolid(x + dx, z, 4.2, d * 0.55, 2.4, 0xd3d8dc, h)
    }
    addSolid(x, z, w + 0.6, d + 0.6, 0.8, 0xdadce0, h - 0.3)
  }

  // === ZONE 1: SOUTH ACROSS 学成路 — 3-Tier Height Layout (Fig. 1) ===
  // Row 1: Uniform tall ~12F street-facing terracotta slabs ALL along 学成路 (red-circled style)
  addSouthShopSlab(-14, 372, 54, 14, 37.5, 0)
  addSouthShopSlab(56, 372, 68, 14, 38.0, 0)
  addSouthShopSlab(154, 372, 74, 14, 38.5, 0)
  addSouthShopSlab(224, 372, 46, 14, 37.5, 0)
  addSouthShopSlab(-78, 381, 56, 14, 37.5, -0.155)
  addSouthShopSlab(-142, 392, 56, 14, 38.0, -0.175)
  addSouthShopSlab(-206, 404, 56, 14, 37.5, -0.180)
  addSouthShopSlab(-266, 415, 50, 14, 37.0, -0.180)
  // Detailed 3D bus stop shelter (公交站台) grounded on the south canal sidewalk (z = 329.7).
  const busStop = new T.Group()
  busStop.name = 'south-bus-stop'
  const bsSteel = new T.MeshLambertMaterial({ color: 0x2d3a42 })
  const bsTeal = new T.MeshLambertMaterial({ color: 0x1e6f78 })
  const bsPlat = new T.MeshLambertMaterial({ color: 0xd4d6d2 })
  const bsGlass = new T.MeshLambertMaterial({ color: 0x9ec5cc, transparent: true, opacity: 0.65 })
  const bsWood = new T.MeshLambertMaterial({ color: 0xb37845 })
  const bsLightMat = new T.MeshStandardMaterial({ color: 0xfff2cf, emissive: 0xffe4a0, emissiveIntensity: 0.15, roughness: 0.3 })
  const bsBox = (w, h, d, mat, x, y, z) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat)
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    busStop.add(m)
    return m
  }
  // Raised boarding platform (y = 0.00 .. 0.14)
  bsBox(10.4, 0.14, 2.5, bsPlat, 46.0, 0.07, 329.7)
  // 3 rear columns & cantilevered roof arms
  for (const bx of [41.8, 46.0, 50.2]) {
    bsBox(0.16, 2.75, 0.16, bsSteel, bx, 0.14 + 2.75 / 2, 328.9)
    bsBox(0.14, 0.12, 2.25, bsSteel, bx, 2.78, 329.9)
  }
  // Cantilevered canopy, teal front fascia trim, skylight panes & recessed ceiling lights
  bsBox(9.6, 0.14, 2.45, bsSteel, 46.0, 2.86, 329.85)
  bsBox(9.64, 0.16, 0.10, bsTeal, 46.0, 2.86, 331.08)
  for (const gx of [43.9, 48.1]) {
    bsBox(3.75, 0.05, 1.85, bsGlass, gx, 2.94, 329.85)
    bsBox(2.2, 0.05, 0.22, bsLightMat, gx, 2.77, 329.75)
  }
  // Illuminated route-map & transit lightbox CanvasTexture
  const lbCan = document.createElement('canvas')
  lbCan.width = 512; lbCan.height = 256
  const lbc = lbCan.getContext('2d')
  lbc.fillStyle = '#f5f7f8'; lbc.fillRect(0, 0, 512, 256)
  lbc.fillStyle = '#1e6f78'; lbc.fillRect(0, 0, 512, 54)
  lbc.fillStyle = '#ffffff'; lbc.font = 'bold 26px sans-serif'
  lbc.fillText('临川一中站  LINCHUAN NO.1', 20, 36)
  const routes = [['1路', '#c8342d'], ['7路', '#1e5d9e'], ['15路', '#2d8b57'], ['22路', '#d97222'], ['B1路', '#263952']]
  routes.forEach(([label, col], idx) => {
    const ry = 76 + idx * 34
    lbc.fillStyle = col; lbc.fillRect(18, ry, 58, 24)
    lbc.fillStyle = '#fff'; lbc.font = 'bold 16px sans-serif'
    lbc.fillText(label, 28, ry + 18)
    lbc.strokeStyle = '#9aa8b2'; lbc.lineWidth = 3
    lbc.beginPath(); lbc.moveTo(92, ry + 12); lbc.lineTo(486, ry + 12); lbc.stroke()
    for (let s = 0; s < 8; s++) {
      lbc.fillStyle = s === 3 ? '#d6302a' : '#1e6f78'
      lbc.beginPath(); lbc.arc(102 + s * 54, ry + 12, s === 3 ? 6 : 4, 0, Math.PI * 2); lbc.fill()
    }
  })
  const lbTex = new T.CanvasTexture(lbCan)
  lbTex.colorSpace = T.SRGBColorSpace
  const lbMat = new T.MeshStandardMaterial({ map: lbTex, emissive: 0xffffff, emissiveMap: lbTex, emissiveIntensity: 0.12, roughness: 0.35 })
  for (const lx of [43.9, 48.1]) {
    bsBox(3.74, 1.78, 0.14, bsSteel, lx, 1.52, 328.96)
    bsBox(3.52, 1.58, 0.17, lbMat, lx, 1.52, 328.96)
  }
  // Wooden waiting bench (right bay)
  for (const bx of [46.8, 48.1, 49.4]) {
    bsBox(0.10, 0.34, 0.42, bsSteel, bx, 0.31, 329.45)
  }
  for (const sz of [329.31, 329.45, 329.59]) {
    bsBox(3.2, 0.06, 0.11, bsWood, 48.1, 0.48, sz)
  }
  // Standing bus route pole sign (east end)
  const bsPole = new T.Mesh(new T.CylinderGeometry(0.05, 0.055, 2.95, 10), bsSteel)
  bsPole.position.set(51.4, 1.5, 330.5)
  bsPole.castShadow = true
  busStop.add(bsPole)
  const psCan = document.createElement('canvas')
  psCan.width = 128; psCan.height = 192
  const psc = psCan.getContext('2d')
  psc.fillStyle = '#ffffff'; psc.fillRect(0, 0, 128, 192)
  psc.fillStyle = '#1e5d9e'; psc.fillRect(0, 0, 128, 66)
  psc.fillStyle = '#ffffff'; psc.font = 'bold 26px sans-serif'; psc.fillText('临川一中', 12, 42)
  psc.fillStyle = '#1e6f78'; psc.fillRect(18, 84, 92, 54)
  psc.fillStyle = '#ffffff'; psc.font = 'bold 22px sans-serif'; psc.fillText('BUS', 40, 120)
  psc.fillStyle = '#c8342d'; psc.fillRect(10, 152, 108, 22)
  const psTex = new T.CanvasTexture(psCan)
  psTex.colorSpace = T.SRGBColorSpace
  const psMat = new T.MeshLambertMaterial({ map: psTex })
  bsBox(0.62, 0.95, 0.08, psMat, 51.4, 2.15, 330.5)
  // Two-compartment street trash bin (west end)
  bsBox(0.72, 0.92, 0.42, bsSteel, 40.7, 0.60, 329.4)
  bsBox(0.32, 0.06, 0.44, bsTeal, 40.53, 1.08, 329.4)
  bsBox(0.32, 0.06, 0.44, new T.MeshLambertMaterial({ color: 0x2d8b57 }), 40.87, 1.08, 329.4)
  group.add(busStop)
  // Leave gaps behind the shopfronts and keep only a few distant towers.
  const lowPalette = [0xd6ccb8, 0xcab9a4, 0xd4d2cc, 0xc28a74, 0xc8bfb2]
  for (const [x, setback] of [[-248, 49], [-191, 49], [-104, 72], [-42, 72], [45, 44], [141, 61], [205, 61]]) {
    const z = southRoadZ(x) + 28 + setback
    const w = 34 + rnd() * 6, d = 12.5, h = 21 + rnd() * 2.5
    const ry = x < -30 ? -0.16 : 0
    if (!canPlace(x, z, w, d, 12)) continue
    addSlab(x, z, w, d, h, lowPalette[Math.floor(rnd() * lowPalette.length)], 0, ry)
    addSolid(x, z, w + 0.5, d + 0.5, 0.45, 0xdcdfe2, h, ry)
  }
  for (const [x, z, h] of [[-220, 536, 59], [-162, 531, 65], [-14, 489, 54], [101, 528, 73], [164, 516, 68]]) {
    addSlab(x, z, 29, 17, h, rnd() > 0.5 ? 0xc9beae : 0xb8c0c4)
  }

  // === ZONE 2: WEST NEIGHBORHOOD CLEAR OF NEW WEST OUTER RIVER (Fig. 3, 4) ===
  const westRows = [
    [-228, 260, 36], [-244, 215, 38], [-258, 168, 40], [-270, 120, 42],
    [-284, 72, 42], [-300, 24, 42], [-316, -24, 40], [-330, -74, 38],
  ]
  for (const [wx, wz, ww] of westRows) {
    const h = 19 + rnd() * 4, d = 11.5 + rnd() * 1.5
    if (!canPlace(wx, wz, ww, d, 20)) continue
    addSlab(wx, wz, ww, d, h, 0xe4e2dc)
    // Terracotta-red end bays & slate roofs matching Photo 7 left
    addSolid(wx - ww * 0.42, wz, ww * 0.17, d + 0.3, h, 0x9b4537)
    addSolid(wx + ww * 0.42, wz, ww * 0.17, d + 0.3, h, 0x9b4537)
    addSolid(wx, wz, ww + 0.6, d + 0.6, 0.7, rnd() > 0.4 ? 0x525f6c : 0x3b6f98, h)
    addSolid(wx, wz, ww * 0.3, d * 0.55, 2.2, 0xd8dce0, h + 0.7)
  }
  // Far-west slender high-rise clusters (Photo 5 top-right & Photo 7 top-left)
  for (const [x, z] of [[-383, -115], [-402, -56], [-376, 90], [-342, 233], [-365, 290]]) {
    addSlab(x, z, 26, 17, 56 + rnd() * 20, rnd() > 0.5 ? 0xd9dbd9 : 0xc6c1b7)
  }

  // === ZONE 3: NORTH SIDE BEHIND 信息大楼 / 食堂 / 风雨操场 (Photos 4, 6, 8) ===
  // 5 NE Blue-Roofed 校外居民楼 (exact coordinates from satellite layout)
  for (const rz of [-135.25, -169.0, -202.5, -235.75, -269.25]) {
    if (canPlace(200.75, rz, 51.5, 15.0, 12)) {
      addSlab(200.75, rz, 51.5, 15.0, 19.5, 0xd9d2c7)
      addSolid(200.75, rz, 52.3, 15.8, 0.85, 0x3a77a8, 19.5)
      addHip(200.75, rz, 52.0, 15.5, 2.6, 0x356e9c, 20.2)
    }
  }
  // Immediate North Urban Village / Town Houses (Photos 6 & 8 middle band)
  const villageCols = [0xe2ddd4, 0xd4cbc0, 0xcfc4b7, 0xb88f7b, 0xcdcfcf]
  const roofSheds = [0x9c3b32, 0x386c96, 0x525f6b]
  for (let z = -146; z >= -250; z -= 48) {
    for (let x = -191; x <= 156; x += 49) {
      const w = 13 + rnd() * 7, d = 9 + rnd() * 4, h = 13 + rnd() * 8
      const jx = x + (rnd() - 0.5) * 4, jz = z + (rnd() - 0.5) * 3
      if (!canPlace(jx, jz, w, d, 13)) continue
      addSlab(jx, jz, w, d, h, villageCols[Math.floor(rnd() * villageCols.length)])
      if (rnd() < 0.58) {
        addSolid(jx, jz, w + 0.5, d + 0.5, 0.65, roofSheds[Math.floor(rnd() * roofSheds.length)], h)
      }
      addSolid(jx + (rnd() - 0.5) * w * 0.3, jz, 3.2, 3.0, 2.1, 0xd9dde0, h + 0.5)
    }
  }
  // Tall white cylindrical water/signal tower behind 风雨操场 (Photo 6 top-center)
  if (canPlace(-78, -138, 6, 6, 12)) {
    const wtMat = new T.MeshLambertMaterial({ color: 0xe8eaec })
    const shaft = new T.Mesh(new T.CylinderGeometry(1.1, 1.5, 30, 12), wtMat)
    shaft.position.set(-78, 13.3, -138)
    const tank = new T.Mesh(new T.CylinderGeometry(4.2, 2.6, 5.5, 16), new T.MeshLambertMaterial({ color: 0xd0d6dc }))
    tank.position.set(-78, 29.8, -138)
    const cap = new T.Mesh(new T.ConeGeometry(4.4, 2.0, 16), new T.MeshLambertMaterial({ color: 0x9aa4ad }))
    cap.position.set(-78, 33.5, -138)
    group.add(shaft, tank, cap)
  }
  // Northern High-Rise Horizon (Photo 8 top skyline)
  for (const [nx, nz, w, d, h, col] of [
    [-142, -302, 42, 14, 52, 0xe6e8ea],
    [-82, -302, 42, 14, 52, 0xe2e4e6],
    [10, -316, 44, 15, 58, 0x465360],
    [72, -316, 44, 15, 58, 0x495663],
    [134, -316, 44, 15, 58, 0x45515e],
  ]) {
    if (canPlace(nx, nz, w, d, 16)) {
      addSlab(nx, nz, w, d, h, col)
      addSolid(nx, nz, w + 0.6, d + 0.6, 1.2, col === 0x465360 || col === 0x495663 || col === 0x45515e ? 0x36414c : 0xd0d5da, h)
      addSolid(nx, nz, w * 0.35, d * 0.5, 3.0, 0xcad0d6, h + 1.0)
    }
  }
  // Far-NE & far-north skyline behind 翰林路
  for (let x = -210; x <= 440; x += 146) {
    const z = -395 - rnd() * 55
    const w = 26 + rnd() * 16, d = 15 + rnd() * 6, h = 58 + rnd() * 30
    if (canPlace(x, z, w, d, 18)) {
      addSlab(x, z, w, d, h, [0xd7d9dc, 0xc8c2b7, 0xb6bec4, 0xcab2a0][Math.floor(rnd() * 4)])
      addSolid(x, z, w * 0.45, d * 0.55, 3.2, 0xcfd5da, h)
    }
  }

  // === ZONE 4: EAST SIDE ACROSS 才都大道 — Continuous zero-gap first row (Fig. 4) ===
  const eastCols = [0xd9cdb9, 0xcfb295, 0xd2c4ae, 0xc9b79e]
  for (let curZ = -260; curZ < 350; ) {
    const w = 28 + Math.floor(rnd() * 8)
    const h = 20.5 + rnd() * 5.5, d = 15, x = 320
    const z = curZ + w / 2
    curZ += w
    if (canPlace(x, z, d, w, 12)) {
      addShop(x, z, d + 0.3, w - 0.04, 4.2)
      addSlab(x, z, d, w - 0.02, h - 4.2, eastCols[Math.floor(rnd() * eastCols.length)], 4.2)
      addSolid(x, z, d + 0.55, w - 0.06, 0.75, rnd() > 0.45 ? 0x8e3c34 : 0x4b5c69, h)
    }
  }
  for (const [x, z] of [[398, -222], [411, -163], [373, -32], [394, 134], [381, 201], [371, 345]]) {
    addSlab(x, z, 23, 31, 44 + rnd() * 30, rnd() > 0.5 ? 0xd5d2cb : 0xbbc2c6)
  }

  // Build InstancedMeshes cleanly
  function commit(list, geo, mat, cast = false) {
    if (!list.length) return null
    const im = new T.InstancedMesh(geo, mat, list.length)
    const m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), c = new T.Color()
    list.forEach((b, i) => {
      p.set(b.x, b.y, b.z)
      q.setFromAxisAngle(new T.Vector3(0, 1, 0), b.ry || 0)
      s.set(b.w, b.h, b.d)
      m4.compose(p, q, s)
      im.setMatrixAt(i, m4)
      if (b.col !== undefined) im.setColorAt(i, c.setHex(b.col))
    })
    im.receiveShadow = true
    im.castShadow = cast
    group.add(im)
    return im
  }
  const boxGeo = new T.BoxGeometry(1, 1, 1)
  const hipGeo = new T.ConeGeometry(0.71, 1, 4).rotateY(Math.PI / 4)
  plainMat.onBeforeCompile = s => {
    s.uniforms.uNight = uNight
    s.fragmentShader = 'uniform float uNight;\n' + s.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.79,.78),.90*smoothstep(65.,320.,cameraPosition.y)*(1.-uNight));')
  }
  commit(slabs, boxGeo, slabMat, true)
  commit(solids, boxGeo, plainMat, false)
  commit(hipped, hipGeo, plainMat, false)
  commit(shops, boxGeo, shopMat, false)

  // === OUTER BOULEVARD & PERIMETER STREET TREES (2 draw calls) ===
  const bTrees = []
  const pushT = (x, z, h = 8.2) => {
    if (!inPoly(x, z)) bTrees.push({ x, z, h })
  }
  for (let x = -230; x <= 250; x += 15) {
    if (x < 60 || x > 148) pushT(x, 362, 7.8 + rnd() * 2.2) // 学成路 south curb
  }
  for (let z = -310; z <= 350; z += 16) {
    if (z < 12 || z > 62) pushT(250, z, 8.2 + rnd() * 2.0)  // 才都大道 west curb
    pushT(299, z, 8.2 + rnd() * 2.0)                        // 才都大道 east curb
  }
  for (let i = 0; i < 18; i++) {
    const t = i / 17
    pushT(-182 - t * 110, 315 - t * 412, 8.0 + rnd() * 2.2)  // Outer west river bank
  }
  let setSeason=()=>{}
  if (bTrees.length) {
    const tTrunks = new T.InstancedMesh(new T.CylinderGeometry(0.16, 0.26, 1, 7), new T.MeshLambertMaterial({ color: 0x4d3b2c }), bTrees.length)
    const tCrowns = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ color: 0xffffff }), bTrees.length * 3)
    const dummy = new T.Object3D(), col = new T.Color()
    const greens = [0x315f34, 0x43743b, 0x2c5633, 0x568743]
    bTrees.forEach(({ x, z, h }, i) => {
      dummy.position.set(x, h * 0.28, z); dummy.scale.set(1, h * 0.56, 1); dummy.updateMatrix()
      tTrunks.setMatrixAt(i, dummy.matrix)
      const offsets = [[0, 0.72, 0, 0.34, 0.27], [-0.17, 0.65, 0.14, 0.25, 0.22], [0.16, 0.68, -0.14, 0.24, 0.21]]
      offsets.forEach(([ox, oy, oz, sr, sy], k) => {
        dummy.position.set(x + h * ox, h * oy, z + h * oz)
        dummy.scale.set(h * sr, h * sy, h * sr)
        dummy.updateMatrix()
        tCrowns.setMatrixAt(i * 3 + k, dummy.matrix)
        tCrowns.setColorAt(i * 3 + k, col.setHex(greens[(i + k) % greens.length]))
      })
    })
    setSeason=season=>{
      const colors=season==='autumn'?[0xf7b90c,0xe89711,0xffdf38,0xfcca1d]:
        season==='winter'?[0xe2edf8,0xffffff,0xbecfe5,0xf5fbff]:greens
      for(let i=0;i<tCrowns.count;i++)tCrowns.setColorAt(i,col.setHex(colors[(Math.floor(i/3)+i%3)%4]))
      tCrowns.instanceColor.needsUpdate=true
    }
    group.add(tTrunks, tCrowns)
  }

  return {
    setSeason,
    setTheme(i) {
      uNight.value = i === 2 ? 1.0 : i === 1 ? 0.28 : 0.0
      lbMat.emissiveIntensity = i === 2 ? 0.78 : i === 1 ? 0.35 : 0.12
      bsLightMat.emissiveIntensity = i === 2 ? 1.15 : i === 1 ? 0.45 : 0.15
    },
  }
}
