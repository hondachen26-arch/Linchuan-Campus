import {Reflector} from 'three/addons/objects/Reflector.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {decodeLCP3,isLCP3} from './model-codec.js'
import {campusStudents} from './avatar.js'
import {buildClassrooms} from './classrooms.js'
import {buildHall} from './hall.js'
import {buildSurroundings} from './surroundings.js'
import {makeSnow} from './snow.js'
async function saveCachedModel(url,cacheName,chunks){
 if(!url||!chunks.length)return
 try{
  const blob=new Blob(chunks,{type:'application/octet-stream'})
  if(window.caches){
   const cache=await caches.open(cacheName)
   const abs=new URL(url,location.href).href
   const keys=await cache.keys()
   await Promise.all(keys.filter(k=>k.url.includes('campus.bin')&&k.url!==abs).map(k=>cache.delete(k)))
   await cache.put(url,new Response(blob,{headers:{'Content-Type':'application/octet-stream','Content-Length':String(blob.size)}}))
   return
  }
 }catch{}
 try{
  const buf=await new Blob(chunks).arrayBuffer()
  const r=indexedDB.open('linchuan-campus-idb',1)
  r.onupgradeneeded=()=>{r.result.createObjectStore('models')}
  r.onsuccess=()=>{
   const tx=r.result.transaction('models','readwrite'),store=tx.objectStore('models')
   store.clear();store.put(buf,url)
  }
 }catch{}
}
export async function unpack(s,onProgress){
 if(typeof s!=='string'){
  const response=await s
  if(!response.ok)throw Error('Model download failed')
  const fromCache=!!window.__campusHit
  if(fromCache)return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const total=Number(response.headers.get('content-length'))||(typeof modelBytes==='number'?modelBytes:0)
  let stream=response.body
  if(typeof TransformStream!=='undefined'&&stream){
   let loaded=0,last=0
   const chunks=[]
   stream=stream.pipeThrough(new TransformStream({
    transform(chunk,controller){
     chunks.push(chunk.slice())
     loaded+=chunk.byteLength
     const now=performance.now()
     if(onProgress&&(now-last>50||loaded===total)){last=now;onProgress(loaded,total)}
     controller.enqueue(chunk)
    },
    flush(){
     if(window.__campusUrl)saveCachedModel(window.__campusUrl,window.__campusCache||'linchuan-campus-v1',chunks)
    }
   }))
  }
  return new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 }
 const bytes=Uint8Array.from(atob(s),ch=>ch.charCodeAt(0))
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
// Mirror the real skyline, trees, pavilion and bridge on the existing inland water footprint.
function lakeMirror(geometry,time){
 const source=Reflector.ReflectorShader
 const shader={...source,
  vertexShader:'varying vec2 bank;\n'+source.vertexShader.replace('vUv =','bank=position.xy; vUv ='),
  fragmentShader:'varying vec2 bank; uniform float clockTime;\n'+source.fragmentShader
   .replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
     vec2 p=bank;
     float t=clockTime;
     float ripple=sin(p.y*3.2+.6*t+sin(p.x*1.5+.5*t))+.45*sin(p.y*5.1-.5*t+cos(p.x*2.1+.4*t));
     float wave=sin(p.x*2.0+p.y*2.8-.4*t)+.45*sin(p.y*4.6+sin(p.x*2.4)+.5*t);
     vec2 distortion=vec2(wave*.00045,ripple*.00085)*smoothstep(2.,18.,vUv.w);
     vec2 uv=clamp(vUv.xy/vUv.w+distortion,vec2(.002),vec2(.998));
     vec4 base=texture2D(tDiffuse,uv);
     float fresnel=1.-clamp(cameraPosition.y/max(vUv.w,.01),0.,1.);
     vec3 deep=color*(.88+.06*sin(p.x*.42+p.y*.28)+.04*wave);
     vec3 lake=mix(deep,base.rgb*vec3(.90,.95,.88),.42+.36*fresnel*fresnel);
     lake+=.022*pow(max(0.,ripple*.62),8.);
   `).replace('blendOverlay( base.rgb, color )','lake')
 }
 const geo=geometry.clone().translate(0,-.06,0).rotateX(Math.PI/2)
 const mirror=new Reflector(geo,{shader,color:0x3d5136,textureWidth:innerWidth>800?768:384,textureHeight:innerWidth>800?768:384,multisample:0,clipBias:.0001})
 mirror.rotation.x=-Math.PI/2
 mirror.position.y=.06
 mirror.material.uniforms.clockTime=time
 return mirror
}
// Partition only the continuous perimeter railing, so that getting near one gate
// does not submit the bars on all four sides of the campus.
function railSections(g){
 const p=g.attributes.position,idx=g.index.array,sections=new Map()
 for(let i=0;i<idx.length;i+=3){
  const cell=32*Math.floor(p.getX(idx[i])/80)+Math.floor(p.getZ(idx[i])/80)
  if(!sections.has(cell))sections.set(cell,[])
  sections.get(cell).push(idx[i],idx[i+1],idx[i+2])
 }
 return Array.from(sections.values(),indices=>{
  const section=new T.BufferGeometry()
  section.setAttribute('position',p)
  section.setAttribute('normal',g.attributes.normal)
  section.setIndex(indices)
  const bounds=new T.Box3(),point=new T.Vector3()
  for(const i of indices)bounds.expandByPoint(point.fromBufferAttribute(p,i))
  section.boundingBox=bounds
  section.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
  return section
 })
}

// Keep the original meshes for picking and close views. Build a single vertex-coloured
// shell per distant building from its existing faces, without changing the GLB.
function buildingLevels(scene,buildings){
 const blocks=new Map()
 for(const mesh of buildings){
  const id=mesh.userData.id
  if(!/^(TEACH_|DORM_|CONN_|INFO|HALL|STAFF|ADMIN|CANTEEN|GYM|YOUTH|U01)/.test(id))continue
  const m=mesh.material
  if(m.transparent||m.map||/窗灯|灯罩|礼堂檐灯|走廊内墙|礼堂绿玻|采光透玻/.test(m.name))continue
  if(!blocks.has(id))blocks.set(id,[])
  blocks.get(id).push(mesh)
 }
 const levels=[],material=new T.MeshLambertMaterial({vertexColors:true})
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 for(const parts of blocks.values()){
  const positions=[],normals=[],colors=[],indices=[]
  for(const {geometry:g,material:m} of parts){
   if(/楼梯不锈钢|不锈钢栏杆|楼梯踢面|楼梯防滑条|楼梯侧帮|梯间墙裙|楼梯间陶砖隔墙|教室内墙|教室门木|教室地砖|讲台台阶|深灰金属/.test(m.name))continue
   const {position:p,normal:n}=g.attributes,index=g.index.array
   const nArr=n.array,nScale=n.normalized?1/127:1
   const ids=new Int32Array(p.count).fill(-1)
   const rgb=m.color.toArray()
   if(/玻璃|浅窗/.test(m.name)){rgb[0]+=.03;rgb[1]+=.045;rgb[2]+=.06}
   function vertex(i){
    if(ids[i]<0){
     ids[i]=positions.length/3
     positions.push(p.getX(i),p.getY(i),p.getZ(i))
     normals.push(nArr[i*3]*nScale,nArr[i*3+1]*nScale,nArr[i*3+2]*nScale)
     colors.push(...rgb)
    }
    return ids[i]
   }
   // Drop sub-pixel trim on the repeated rectangular facade panels only.
   const panels=index.length%36===0&&p.count*3===index.length*2&&index.length>720
   for(let i=0;i<index.length;i+=3){
    const u=index[i],v=index[i+1],w=index[i+2]
    if(panels){
     a.fromBufferAttribute(p,u)
     b.fromBufferAttribute(p,v).sub(a)
     c.fromBufferAttribute(p,w).sub(a)
     if(b.cross(c).lengthSq()<.09)continue
    }
    indices.push(vertex(u),vertex(v),vertex(w))
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices);g.computeBoundingBox()
  const shell=new T.Mesh(g,material)
  shell.castShadow=shell.receiveShadow=true
  scene.add(shell)
  levels.push({shell,parts,bounds:g.boundingBox})
 }
 return eye=>{
  for(const {shell,parts,bounds} of levels){
   const far=bounds.distanceToPoint(eye)>(shell.visible?55:68)&&!parts[0].material.wireframe
   shell.visible=far
   for(const mesh of parts)mesh.visible=!far
  }
 }
}

export async function makeScene(canvas,onStage){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.05
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.shadowMap.autoUpdate=false
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.15,2200)
 const fromCache=!!window.__campusHit
 if(!fromCache)onStage?.('download',0,typeof modelBytes==='number'?modelBytes:0)
 const raw=await unpack(dataGLB,(loaded,total)=>onStage?.('download',loaded,total))
 if(!isLCP3(raw))throw new Error('Unsupported campus model format')
 if(!window.__campusHit){
  onStage?.('build')
  await new Promise(r=>requestAnimationFrame(r))
 }
 const decoded=decodeLCP3(raw)
 const sun=new T.DirectionalLight(),hemi=new T.HemisphereLight()
 sun.target.position.set(0,0,105)
 scene.add(sun,sun.target,hemi)
 sun.castShadow=true
 const sr=innerWidth>800?2048:1536
 sun.shadow.mapSize.set(sr,sr)
 Object.assign(sun.shadow.camera,{left:-388,right:388,top:370,bottom:-370,near:10,far:1500})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.11
 sun.shadow.bias=-.00012
 let lake,mirror
 const closeDetails=[],surfaces=[],buildings=[],pillars=[],lamps=new Set(),time={value:0},evening={value:0}
 for(const [x0,y0,z0,x1,y1,z1] of decoded.pillars)pillars.push(new T.Box3(new T.Vector3(x0,y0,z0),new T.Vector3(x1,y1,z1)))
 let netTex=null
 if(decoded.netBytes){
  const blobUrl=URL.createObjectURL(new Blob([decoded.netBytes],{type:decoded.netMime||'image/png'}))
  const img=new Image()
  netTex=new T.Texture(img)
  netTex.flipY=false;netTex.wrapS=netTex.wrapT=T.RepeatWrapping;netTex.colorSpace=T.SRGBColorSpace
  img.onload=()=>{netTex.needsUpdate=true;URL.revokeObjectURL(blobUrl)}
  img.src=blobUrl
 }
 const mats=decoded.mats.map(info=>{
  const n=info.name,porch=!!info.porch
  const m=new T.MeshStandardMaterial({name:n,roughness:info.rough,metalness:info.metal})
  m.color.setRGB(info.color[0],info.color[1],info.color[2])
  if(n==='菱形球网'){
   m.transparent=true;m.opacity=info.opacity
   if(netTex)m.map=netTex
  }
  m.side=n==='菱形球网'?T.DoubleSide:T.FrontSide;m.roughness=n==='黑花岗岩'?.38:n==='汉白玉'?.68:.93
  if(n==='菱形球网'){m.depthWrite=false;m.forceSinglePass=true}
  if(n==='楼梯不锈钢'||n==='不锈钢栏杆'){m.roughness=.24;m.metalness=.35}
  if(n==='采光透玻'||n==='场馆透玻'){m.transparent=true;m.opacity=.36;m.roughness=.12;m.metalness=.15;m.side=T.DoubleSide;m.depthWrite=false}
  if(n==='礼堂幕墙透玻'){m.transparent=true;m.opacity=.30;m.roughness=.12;m.metalness=.26;m.side=T.DoubleSide;m.depthWrite=false}
  if(n==='礼堂采光透玻'){m.transparent=true;m.opacity=.22;m.roughness=.10;m.metalness=.18;m.side=T.DoubleSide;m.depthWrite=false}
  if(n==='教室玻璃'){m.transparent=true;m.opacity=.28;m.roughness=.08;m.metalness=.28;m.side=T.DoubleSide;m.depthWrite=false}
  if(n==='教室内墙'||n==='教室地砖'||n==='若士楼白框'){m.emissive=new T.Color(0x282520);m.emissiveIntensity=.24;m.roughness=.92;m.side=T.DoubleSide}
  if(n==='若士楼地砖'){m.emissive=new T.Color(0x2a261e);m.emissiveIntensity=.22;m.roughness=.38;m.metalness=.06;m.side=T.DoubleSide}
  if(/窗灯|灯罩|礼堂檐灯/.test(n))lamps.add(m)
  const isWater=n.includes('水面')
  let cacheKey=''
  if(porch||isWater||/灰白幕墙|红叶绿篱|陶砖|砖红|铺装|场地|草坪|玻璃|浅窗|窗灯|礼堂绿玻|走廊内墙|教室地砖|若士楼地砖|礼堂米黄石/.test(n)){
   cacheKey=isWater?'water':porch?'hall-stone':n.includes('幕墙')?'curtain':n.includes('绿篱')?'hedge':n==='礼堂绿玻'?'hall-glass':n==='走廊内墙'?'corridor':/玻璃|窗灯|浅窗|翠绿玻璃/.test(n)?'glass':n==='教室地砖'?'tile60':n==='若士楼地砖'?'tile80':n==='礼堂米黄石'?'hall-seam':n.includes('铺装')?'pave':/场地|草坪/.test(n)?'turf':'brick'
   m.onBeforeCompile=shader=>{
    shader.uniforms.clockTime=time;shader.uniforms.evening=evening
    shader.vertexShader='varying vec3 wp;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wp=position;')
    const noise='float grain=fract(sin(dot(floor(wp*5.0),vec3(12.9898,78.233,57.39)))*43758.5);'
    const style=isWater?'diffuseColor.rgb*=1.+.04*sin(wp.z*5.+sin(wp.x*2.)+clockTime);'
    :porch?`
      vec2 center=wp.xz-vec2(172.,255.);
      float radial=length(center/vec2(25.,20.));
      float edge=abs(radial-1.)*20.;
      float fascia=exp(-abs(wp.y-11.64)*5.-edge*.85);
      float cornice=exp(-abs(wp.y-14.85)*3.);
      float arch=exp(-edge*.42)*(.36+.64*pow(abs(cos(atan(center.y,center.x)*8.)),4.));
      totalEmissiveRadiance+=evening*vec3(1.,.64,.26)*(1.85*fascia+.42*cornice+.41*arch)*smoothstep(0.,5.,center.y);
      diffuseColor.rgb*=.92+.08*grain;
     `
    :n.includes('幕墙')?'vec2 uv=vec2(wp.x+wp.z,wp.y)/1.18; vec2 seam=abs(fract(uv)-.5)/max(fwidth(uv),vec2(.001)); diffuseColor.rgb*=.94+.055*grain-.24*(1.-smoothstep(.0,.95,min(seam.x,seam.y)));'
    :n.includes('绿篱')?'diffuseColor.rgb*=.81+.36*grain;'
    :n==='礼堂绿玻'?`
      vec3 view=normalize(cameraPosition-wp);
      vec3 outward=normalize(vec3((wp.x-172.)/484.,0.,(wp.z-255.)/289.));
      vec3 reflected=reflect(-view,outward);
      float fresnel=pow(1.-abs(dot(view,outward)),3.);
      float skyline=smoothstep(-.06,.12,reflected.y+.03*sin(reflected.x*32.));
      diffuseColor.rgb=mix(vec3(.016,.075,.068),vec3(.15,.32,.34),skyline*.7+fresnel*.3);
      float az=atan((wp.z-255.)/17.,(wp.x-172.)/22.);
      float bay=fract(az*10.186);
      float horizon=.13+.026*sin(27.*reflected.x)+.02*cos(81.*reflected.x);
      float trees=smoothstep(-.02,.02,horizon-abs(reflected.y));
      totalEmissiveRadiance+=(1.-evening)*vec3(.04,.075,.074)*(1.-trees)*(.6+fresnel);
      float band=abs(wp.y-11.66);
      float spill=exp(-band*1.6)+exp(-abs(wp.y-14.72)*1.2);
      float pane=fract(az*5.093+.06*reflected.x);
      float strips=(1.-smoothstep(.03,.09,abs(wp.y-6.8+.26*reflected.y)))*(1.-smoothstep(.18,.24,abs(pane-.5)));
      totalEmissiveRadiance+=evening*(vec3(.13,.079,.032)*spill+vec3(1.,.96,.72)*strips
        +vec3(.18,.22,.16)*(.3+.7*bay)*(.35+.65*smoothstep(9.,13.,17.-wp.y))+vec3(.065,.13,.18)*skyline);
     `
    :n==='走廊内墙'?`
      float h=fract(wp.y/3.6);
      float lamp=pow(.5+.5*cos(wp.x*.8),2.);
      totalEmissiveRadiance+=evening*vec3(.94,.68,.39)*(.08+.48*h*h)*(.44+.56*lamp);
     `
    :/玻璃|窗灯|浅窗|翠绿玻璃/.test(n)?`
      vec3 ray=reflect(normalize(wp-cameraPosition),normalize(cross(dFdx(wp),dFdy(wp))));
      float lightSky=smoothstep(-.12,.42,ray.y);
      diffuseColor.rgb+=vec3(.10,.16,.21)*lightSky;
      totalEmissiveRadiance*=.83+.17*smoothstep(.0,.72,fract(wp.y/3.6));
     `
    :n==='教室地砖'?'vec2 cell=abs(fract(wp.xz/0.60)-.5)/max(fwidth(wp.xz/0.60),vec2(.001));diffuseColor.rgb*=.97+.025*grain-.08*(1.-smoothstep(.15,.9,min(cell.x,cell.y)));'
    :n==='若士楼地砖'?'vec2 cell=abs(fract(wp.xz/0.80)-.5)/max(fwidth(wp.xz/0.80),vec2(.001));diffuseColor.rgb*=.98+.02*grain-.07*(1.-smoothstep(.12,.85,min(cell.x,cell.y)));'
    :n==='礼堂米黄石'?'vec2 st=vec2((wp.x+wp.z)/1.10,wp.y/0.75);vec2 sg=abs(fract(st)-.5)/max(fwidth(st),vec2(.001));diffuseColor.rgb*=.95+.04*grain-.12*(1.-smoothstep(.08,.85,min(sg.x,sg.y)));'
    :n.includes('铺装')?'vec2 cell=abs(fract(wp.xz*.67)-.5)/max(fwidth(wp.xz*.67),vec2(.001));diffuseColor.rgb*=.97+.04*grain-.105*(1.-smoothstep(.2,1.,min(cell.x,cell.y)));'
    :/场地|草坪/.test(n)?'diffuseColor.rgb*=.94+.12*grain+.052*sin(wp.x*.55)*cos(wp.z*.63);'
    :'diffuseColor.rgb*=.92+.1*grain+.03*sin(wp.y*32.);'
    shader.fragmentShader='varying vec3 wp; uniform float clockTime,evening;\n'+shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n'+noise+style)
   }
   m.customProgramCacheKey=()=>cacheKey
  }
  return m
 })
 for(const b of decoded.batches){
  const m=mats[b.m],id=b.id,range=b.r
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(b.pos,3))
  g.setAttribute('normal',new T.Int8BufferAttribute(b.norm,3,true))
  if(b.uv)g.setAttribute('uv',new T.BufferAttribute(b.uv,2))
  g.setIndex(new T.BufferAttribute(b.idx,1))
  g.computeBoundingBox()
  g.computeBoundingSphere()
  const mesh=new T.Mesh(g,m)
  if(b.rail){
   mesh.receiveShadow=true
   closeDetails.push({mesh,range})
   scene.add(mesh)
   continue
  }
  if(range)closeDetails.push({mesh,range})
  if(m.name==='湖水面'){
   lake=mesh
   mirror=lakeMirror(mesh.geometry,time)
   scene.add(mirror)
  }
  mesh.userData.id=id
  mesh.castShadow=!/场馆透玻|菱形球网|教室玻璃|礼堂幕墙透玻|礼堂采光透玻|场地|草坪|铺装|水面|道路/.test(m.name)
  mesh.receiveShadow=true
  if(id)buildings.push(mesh)
  if(/场地|草坪|铺装|水面|道路|球场|跑道/.test(m.name))surfaces.push(mesh)
  scene.add(mesh)
 }
 // The lake and narrow canal share a single mesh. Its bounding sphere covers
 // most of the campus, so test smaller pieces before paying for a second view.
 const waterTiles=new Map(),frustum=new T.Frustum(),vp=new T.Matrix4()
 if(lake){
  const g=lake.geometry,p=g.attributes.position,idx=g.index.array,point=new T.Vector3()
  for(let i=0;i<idx.length;i+=3){
   const tile=Math.floor(p.getZ(idx[i])/20)
   if(!waterTiles.has(tile))waterTiles.set(tile,new T.Box3())
   const bounds=waterTiles.get(tile)
   for(let j=0;j<3;j++)bounds.expandByPoint(point.fromBufferAttribute(p,idx[i+j]))
  }
 }
 const waterBounds=[...waterTiles.values()]
 // Mirror texture coordinates are stored alongside the previous reflection,
 // so a static camera only needs to refresh moving objects occasionally.
 if(mirror){
  const renderMirror=mirror.onBeforeRender,lastView=new T.Matrix4()
  const eye=new T.Vector3(),orientation=new T.Quaternion()
  let refreshed=-Infinity
  mirror.onBeforeRender=function(...args){
   const now=performance.now()
   const stable=lastView.equals(vp)
   const smallPan=camera.position.y>8&&eye.distanceToSquared(camera.position)<16&&orientation.angleTo(camera.quaternion)<.08
   if(!this.forceUpdate&&(stable||smallPan)&&now-refreshed<(stable?250:100))return
   lastView.copy(vp);eye.copy(camera.position);orientation.copy(camera.quaternion);refreshed=now
   renderMirror.apply(this,args)
  }
 }
 const updateLevels=buildingLevels(scene,buildings)
 const sky=new T.Mesh(new T.SphereGeometry(1650,40,20),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{zen:{value:new T.Color()},edge:{value:new T.Color()},brightness:{value:1},clockTime:time},
   vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 v;uniform vec3 zen,edge;uniform float brightness,clockTime;
   float hash(vec2 p){return fract(sin(dot(p,vec2(36.2,13.72)))*4382.31);}
   float noise(vec2 p){vec2 i=floor(p),u=smoothstep(0.,1.,fract(p));return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
   void main(){vec3 d=normalize(v);vec2 uv=d.xz/(.1+max(d.y,0.))*2.5+vec2(clockTime*.0028,clockTime*.0012);float c=noise(uv)*.6+noise(uv*2.7)*.3+noise(uv*7.)*.1;
   vec3 col=mix(edge,zen,smoothstep(0.,.78,d.y));col=mix(col,vec3(1.,.97,.93),brightness*.86*smoothstep(.54,.81,c)*smoothstep(.02,.25,d.y));
   float sunGlow=pow(max(0.,dot(d,normalize(vec3(.52,.72,.61)))),24.);
   col+=vec3(1.,.92,.76)*sunGlow*.28*brightness;
   if(brightness<.2)col=mix(col,vec3(.085,.134,.21),smoothstep(.37,.83,c)*.63*smoothstep(.01,.32,d.y));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
   }`}))
 scene.add(sky)
 const ground=new T.Mesh(new T.PlaneGeometry(3200,3200),new T.MeshLambertMaterial({color:0x7d9978}))
 ground.rotation.x=-Math.PI/2;ground.position.y=-1.76;ground.receiveShadow=true;scene.add(ground)
 const box=new T.BoxGeometry()
 const surroundings=buildSurroundings(scene,plan),cityGround=new T.Color(0xd7dfda)
 const moves=[]
 const wardrobe=[]
 const students=campusStudents(scene,camera,frustum,wardrobe)
 // All 14 cars use the same six parts. One instance buffer also serves the mirror.
 const cars=new T.InstancedMesh(box,new T.MeshLambertMaterial(),14*6)
 const part=new T.Object3D(),car=new T.Object3D(),paint=new T.Color()
 const eastColors=[0xfdf9ed,0x40617e,0xa8482d,0x2d3742,0x6f7f8a,0xc79434,0xd8dce0,0x3b6e5c]
 cars.frustumCulled=false
 scene.add(cars)
 function cube(x,y,z,w,h,d,color){
  part.position.set(x,y,z);part.scale.set(w,h,d);part.updateMatrix()
  cars.setMatrixAt(cars.count,part.matrix.premultiply(car.matrix))
  cars.setColorAt(cars.count,paint.set(color))
  cars.count++
 }
 moves.push(t=>{
  cars.count=0
  for(let i=0;i<14;i++){
   const east=i>=6,j=east?i-6:i,d=j%2?1:-1
   if(east){
    const p=(t*(10.5+(j%3)*1.4)+j*82)%630
    const x=d>0?(j%4<2?268.2:264.4):(j%4<2?280.8:284.6)
    car.position.set(x,0,d>0?-305+p:325-p)
   }else car.position.set(((t*9+j*78)%355-177)*d+95,0,344+6*d)
   car.rotation.y=east?Math.PI/2:0;car.updateMatrix()
   cube(0,.63,0,4.5,.82,1.85,east?eastColors[j]:eastColors[j%3])
   cube(0,1.24,0,2.75,.66,1.66,0x344957)
   for(let u of [-1,1])for(let v of [-1,1])cube(1.44*u,.28,.88*v,.62,.58,.19,0x243036)
  }
  cars.instanceMatrix.needsUpdate=true
 })
 // Campus micro-props (swjtu-3d): park benches & paired recycling bins.
 {
  const dm=new T.Object3D(),cc=new T.Color()
  const benchCoords=[]
  for(const z of [110,150,190,230])benchCoords.push([93.2,z,Math.PI/2],[113.8,z,-Math.PI/2])
  for(const z of [-22,-55,-88])benchCoords.push([171.5,z,Math.PI/2])
  const bWood=new T.InstancedMesh(box,new T.MeshLambertMaterial({color:0x9c6b43}),benchCoords.length*2)
  const bIron=new T.InstancedMesh(box,new T.MeshLambertMaterial({color:0x2b333b}),benchCoords.length*2)
  const bins=new T.InstancedMesh(box,new T.MeshLambertMaterial({color:0xffffff}),benchCoords.length*2)
  benchCoords.forEach(([x,z,ry],i)=>{
   const cs=Math.cos(ry),sn=Math.sin(ry)
   // Seat slat + backrest slat
   dm.position.set(x,.46,z);dm.rotation.set(0,ry,0);dm.scale.set(1.7,.08,.48);dm.updateMatrix();bWood.setMatrixAt(i*2,dm.matrix)
   dm.position.set(x-sn*.21,.76,z-cs*.21);dm.rotation.set(0,ry,0);dm.scale.set(1.7,.34,.06);dm.updateMatrix();bWood.setMatrixAt(i*2+1,dm.matrix)
   // Two side iron legs
   for(const [k,lx] of [[0,-.68],[1,.68]]){
    dm.position.set(x+cs*lx,.24,z-sn*lx);dm.rotation.set(0,ry,0);dm.scale.set(.08,.46,.42);dm.updateMatrix();bIron.setMatrixAt(i*2+k,dm.matrix)
   }
   // Paired green/blue recycling bins beside every bench
   for(const [k,lx,hex] of [[0,1.25,0x2e7d52],[1,1.62,0x2e6ca4]]){
    dm.position.set(x+cs*lx,.42,z-sn*lx);dm.rotation.set(0,ry,0);dm.scale.set(.30,.78,.28);dm.updateMatrix()
    bins.setMatrixAt(i*2+k,dm.matrix);bins.setColorAt(i*2+k,cc.setHex(hex))
   }
  })
  bWood.castShadow=bIron.castShadow=bins.castShadow=true;scene.add(bWood,bIron,bins)
 }
 // Natural swjtu-3d-inspired instanced forest: branched trunks, 1024px 5-species atlas incl. weeping willows (sp=4)
 function buildForest(items){
  if(!items||!items.length)return {leafMat:null,topMat:null,cover:null,shadows:null}
  let s=4235;const rnd=()=>(s=(48271*s)%2147483647)/2147483647
  const atlas=document.createElement('canvas');atlas.width=atlas.height=1024
  const ac=atlas.getContext('2d')
  const cw=1024/3,ch=512
  const palettes=[
   ['#1a3920','#2a592f','#427a3d','#629a4f'],
   ['#255029','#3d7637','#619e47','#88be58'],
   ['#7b5c17','#ab8324','#d7ad36','#f3d558'],
   ['#183623','#265232','#3c723e','#5b924e'],
   ['#3a5b24','#557e2e','#7ba33b','#a5c653'], // weeping willow (垂柳)
  ]
  const crownSeed=s
  function paintCrowns(colors){
   ac.clearRect(0,0,1024,1024)
   s=crownSeed
   palettes.forEach((natural,q)=>{
    const pal=colors||natural
    const ox=(q%3)*cw,oy=Math.floor(q/3)*ch,cx=ox+cw/2
    if(q===4){
     // Natural rounded weeping willow dome with wispy short trailing fronds (trunk stays visible below).
     ac.strokeStyle='#4c3a2a';ac.lineCap='round'
     for(const [dx,dy,w] of [[0,-165,10],[-62,-130,7],[65,-128,7],[-104,-82,5],[106,-84,5]]){
      ac.lineWidth=w;ac.beginPath();ac.moveTo(cx,oy+472);ac.quadraticCurveTo(cx+dx*.4,oy+472+dy*.62,cx+dx,oy+318+dy*.45);ac.stroke()
     }
     // Rounded leafy upper crown dome (oy+55..oy+325)
     for(let j=0;j<280;j++){
      const a=rnd()*Math.PI*2,rad=Math.pow(rnd(),.58)
      const lx=cx+Math.cos(a)*rad*(cw*.42)+(rnd()-.5)*16
      const ly=oy+192+Math.sin(a)*rad*128+(rnd()-.5)*14
      if(ly>oy+332||ly<oy+48||lx<ox+18||lx>ox+cw-18)continue
      const tier=Math.min(3,Math.max(0,Math.floor((1-(ly-oy)/345)*3.4+rnd()*.9)))
      ac.fillStyle=pal[tier]
      ac.save();ac.translate(lx,ly);ac.rotate(rnd()*Math.PI)
      ac.beginPath();ac.ellipse(0,0,10+rnd()*14,5+rnd()*8,0,0,Math.PI*2);ac.fill();ac.restore()
     }
     // Delicate short draping willow shoots hanging just below the crown edge
     for(let j=0;j<42;j++){
      const sx=ox+34+rnd()*(cw-68)
      const dist=Math.abs(sx-cx)/(cw*.44)
      if(dist>1)continue
      const topY=oy+158+dist*dist*68+rnd()*36
      const len=65+rnd()*60
      const sway=(rnd()-.5)*14
      ac.strokeStyle=pal[Math.min(3,Math.floor(rnd()*3.2))]
      ac.lineWidth=1.8+rnd()*1.0
      ac.beginPath();ac.moveTo(sx,topY);ac.quadraticCurveTo(sx+sway,topY+len*.55,sx+sway*.5,Math.min(oy+362,topY+len));ac.stroke()
      for(let k=0;k<7;k++){
       const tt=k/6,lx=sx+sway*tt*(1-tt*.3),ly=topY+len*tt
       if(ly>oy+362)break
       ac.fillStyle=pal[Math.min(3,Math.max(0,Math.floor((1-tt)*2.2+rnd()*1.5)))]
       ac.beginPath();ac.ellipse(lx+(rnd()-.5)*4,ly,3.5+rnd()*3.0,5.0+rnd()*4.0,(rnd()-.5)*.5,0,Math.PI*2);ac.fill()
      }
     }
     return
    }
    ac.strokeStyle='#4a3728';ac.lineCap='round'
    for(const [dx,dy,w] of [[0,-165,11],[-68,-115,7],[72,-120,7],[-105,-58,5],[102,-65,5],[-34,-210,5],[38,-205,5]]){
     ac.lineWidth=w;ac.beginPath();ac.moveTo(cx,oy+472);ac.quadraticCurveTo(cx+dx*.4,oy+472+dy*.6,cx+dx,oy+300+dy*.6);ac.stroke()
    }
    for(let j=0;j<420;j++){
     const a=rnd()*Math.PI*2,rad=Math.pow(rnd(),.60)
     const lx=cx+Math.cos(a)*rad*(cw*.42)+(rnd()-.5)*22
     const ly=oy+212+Math.sin(a)*rad*175+(rnd()-.5)*20
     if(ly>oy+408||ly<oy+26||lx<ox+18||lx>ox+cw-18)continue
     const tier=Math.min(3,Math.max(0,Math.floor((1-(ly-oy)/430)*3.4+rnd()*.95)))
     ac.fillStyle=pal[tier]
     ac.save();ac.translate(lx,ly);ac.rotate(rnd()*Math.PI)
     ac.beginPath();ac.ellipse(0,0,11+rnd()*18,6+rnd()*11,0,0,Math.PI*2);ac.fill();ac.restore()
    }
   })
  }
  paintCrowns()
  const treeTex=new T.CanvasTexture(atlas);treeTex.colorSpace=T.SRGBColorSpace;treeTex.anisotropy=4
  const leafMat=new T.MeshLambertMaterial({map:treeTex,alphaTest:.40,side:T.DoubleSide,vertexColors:true})
  leafMat.shadowSide=T.DoubleSide
  leafMat.onBeforeCompile=shader=>{
   shader.uniforms.clockTime=time
   shader.vertexShader='uniform float clockTime; varying float vAlign;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    float gust=sin(clockTime*1.45+transformed.x*.42+transformed.z*.31)*.65+sin(clockTime*2.35-transformed.x*.19)*.35;
    float lift=clamp((transformed.y-1.8)/7.0,0.0,1.0);
    transformed.x+=gust*.11*lift;
    transformed.z+=gust*.05*lift;
    #include <project_vertex>
    vec3 fn=normalize(normalMatrix*objectNormal);
    vAlign=abs(dot(fn,normalize(mvPosition.xyz)));
   `)
   shader.fragmentShader='varying float vAlign;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nif(vAlign<.16)discard;')
  }
  const topCan=document.createElement('canvas');topCan.width=topCan.height=192
  const tc=topCan.getContext('2d')
  for(let j=0;j<420;j++){
   const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*76,x=96+Math.cos(a)*r,y=96+Math.sin(a)*r
   const lum=Math.min(252,Math.floor(210-r*.90+42*rnd()+.22*(x-y)))
   tc.fillStyle=`rgb(${lum},${lum},${lum})`;tc.beginPath();tc.arc(x,y,5+rnd()*13,0,Math.PI*2);tc.fill()
  }
  const topTex=new T.CanvasTexture(topCan);topTex.colorSpace=T.SRGBColorSpace
  const topMat=new T.MeshBasicMaterial({map:topTex,alphaTest:.34})
  const shCan=document.createElement('canvas');shCan.width=shCan.height=96
  const sc=shCan.getContext('2d'),sg=sc.createRadialGradient(48,48,0,48,48,47)
  sg.addColorStop(0,'#0e1b08c8');sg.addColorStop(.3,'#1220107a');sg.addColorStop(.74,'#1825102c');sg.addColorStop(1,'#18251000')
  sc.fillStyle=sg;sc.fillRect(0,0,96,96)
  const shMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(shCan),transparent:true,depthWrite:false,opacity:.78})
  const trunkMat=new T.MeshLambertMaterial({color:0x4a3728})
  const whiteMat=new T.MeshLambertMaterial({color:0xebe6d8})
  // Branched trunk geometry: tapered main trunk + 3 diverging upper boughs.
  const mainT=new T.CylinderGeometry(.11,.20,1,8)
  const boughs=[0,2.1,4.2].map(ba=>{
   const bg=new T.CylinderGeometry(.042,.085,.56,6)
   bg.translate(0,.28,0);bg.rotateZ(.48);bg.rotateY(ba);bg.translate(0,.34,0)
   return bg
  })
  const branchedTrunk=mergeGeometries([mainT,...boughs])
  const n=items.length,pos=[],uv=[],col=[],idx=[]
  const trunks=new T.InstancedMesh(branchedTrunk,trunkMat,n)
  const sleeves=new T.InstancedMesh(new T.CylinderGeometry(.196,.214,1.02,8),whiteMat,n)
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),shMat,n)
  const cover=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),topMat,n)
  const dummy=new T.Object3D(),tint=new T.Color()
  items.forEach(([x,z,h,sp=0],k)=>{
   const spIdx=Math.min(4,Math.max(0,sp))
   const ang=rnd()*Math.PI,w=h*(spIdx===2?.70:spIdx===4?.92:.88)*(.86+rnd()*.26)
   const u0=(spIdx%3)/3,v0=spIdx<3?.5:0
   const shade0=.82+rnd()*.24
   const c=new T.Color(shade0*(.94+rnd()*.1),shade0,shade0*(.92+rnd()*.1))
   const cards=6
   for(let j=0;j<cards;j++){
    const th=ang+j*Math.PI/cards,cs=Math.cos(th),sn=Math.sin(th),st=pos.length/3
    const pitch=spIdx===4?(j%2===0?.22:-.24):(j%2===0?.24:-.28)
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
     const tx=(a-.5)*w*(j>2?.93:1),tz=(b-.35)*w*pitch
     const y=spIdx===4?h*(.24+b*.76):h*(.20+b*.82*(j>2?.95:1))
     pos.push(x+cs*tx+tz*sn,y,z-sn*tx+tz*cs)
     uv.push(u0+.006+a*(1/3-.012),v0+.006+b*(.5-.012))
     const br=b?1.0:(spIdx===4?.62:.48)
     col.push(c.r*br,c.g*br,c.b*br)
    }
    idx.push(st,st+1,st+2,st,st+2,st+3)
   }
   dummy.position.set(x,h*.28,z);dummy.rotation.set(0,ang,0);dummy.scale.set(1,h*.56,1);dummy.updateMatrix()
   trunks.setMatrixAt(k,dummy.matrix)
   dummy.position.set(x,.51,z);dummy.scale.set(1,1,1);dummy.updateMatrix()
   sleeves.setMatrixAt(k,dummy.matrix)
   dummy.position.set(x,.055,z);dummy.rotation.set(0,0,0);dummy.scale.set(w*1.32,1,w*1.22);dummy.updateMatrix()
   shadows.setMatrixAt(k,dummy.matrix)
   dummy.position.set(x,h*.75,z);dummy.rotation.set(0,ang,0);dummy.scale.set(w*.86,1,w*.82);dummy.updateMatrix()
   cover.setMatrixAt(k,dummy.matrix)
   tint.setHSL(spIdx===2?.12+rnd()*.03:spIdx===4?.21+rnd()*.03:.24+rnd()*.06,spIdx===2?.68:spIdx===4?.46:.36+rnd()*.14,spIdx===2?.52:spIdx===4?.42:.30+rnd()*.13,T.SRGBColorSpace)
   cover.setColorAt(k,tint)
  })
  const fg=new T.BufferGeometry()
  fg.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  fg.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  fg.setAttribute('color',new T.Float32BufferAttribute(col,3))
  fg.setIndex(idx);fg.computeVertexNormals()
  const foliage=new T.Mesh(fg,leafMat)
  foliage.castShadow=trunks.castShadow=sleeves.castShadow=true
  foliage.receiveShadow=trunks.receiveShadow=sleeves.receiveShadow=true
  cover.visible=false
  scene.add(trunks,sleeves,foliage,shadows,cover)
  // Keep canopy geometry and all wind animation unchanged across seasons.
  const original=cover.instanceColor.array.slice()
  const colors={autumn:['#ae6415','#e69a12','#ffd134','#ffed87'],winter:['#9cb4c8','#c4d7e5','#eaf4fe','#ffffff']}
  let current
  function setSeason(season){
   const palette=colors[season]
   if(current===palette)return
   current=palette
   paintCrowns(palette)
   treeTex.needsUpdate=true
   if(!palette)cover.instanceColor.array.set(original)
   else for(let i=0;i<n;i++){
    tint.set(palette[2+i%2])
    cover.setColorAt(i,tint)
   }
   cover.instanceColor.needsUpdate=true
  }
  return {leafMat,topMat,cover,shadows,setSeason}
 }
 const forest=buildForest(plan.tree_list)
 const classrooms=buildClassrooms(scene,plan.classrooms,pillars)
 const hall=buildHall(scene,plan.hallRails)
 // Signs face south, towards the entrances.
 function venueSign(text,x,y,z,w,h,bg){
  const c=document.createElement('canvas')
  c.width=1024;c.height=Math.round(1024*h/w)
  const ctx=c.getContext('2d')
  ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height)
  ctx.fillStyle='#ffe5a3';ctx.fillRect(0,c.height-9,c.width,9)
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.floor(c.height*.47)+'px Microsoft YaHei'
  ctx.fillText(text,512,c.height/2,900)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
  panel.geometry.translate(x,y,z);panel.geometry.computeBoundingBox();scene.add(panel);closeDetails.push({mesh:panel,range:75})
 }
 venueSign('临川一中   ·   羽毛球混合团体赛',-87,2.45,-16.22,13,3.5,'#ba4930')
 const stalls=['面点','粉面','家常菜','小炒','套餐','蒸菜','汤品']
 for(let i=0;i<13;i++) venueSign(String(i+1).padStart(2,'0')+'   '+stalls[i%7],-21+i*4,3.31,-39.87,3.9,.7,'#83442c')
 const glow=new T.Group()
 const sprite=document.createElement('canvas');sprite.width=sprite.height=128
 const ctx=sprite.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64)
 for(let [p,c] of [[0,'#fff6bc'],[.12,'#ffcb7299'],[.46,'#ffad5333'],[1,'#ffa64e00']])gradient.addColorStop(p,c)
 ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
 const map=new T.CanvasTexture(sprite),pool=new T.MeshBasicMaterial({map,color:0xffd298,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.41})
 const halo=new T.SpriteMaterial({map,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
 // A narrow highlight follows the eye on wet paving. Batch all lamp footprints together.
 const bulbs=[]
 for(const [x,z,kind=0,...offsets] of plan.lights){
   for(const dx of offsets.length?offsets:[0]){
     const star=new T.Sprite(halo);star.position.set(x+dx,kind===1?6.81:kind===2?3.85:5.05,z)
     star.scale.setScalar(kind===0?6:4.2);glow.add(star)
     bulbs.push([x+dx,z,.105,star.position.y])
   }
 }
 // The curved entrance is above grade, with a separate lower landing at the foot of the stairs.
 for(let j=-3;j<=3;j++){
   bulbs.push([172+5.8*j,255+20*Math.sqrt(1-(5.8*j/25)**2),3.43,11.6])
   if(j>=-2&&j<=0)bulbs.push([172+5.8*j,296,.09,11.6])
 }
 const patch=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
 const pools=new T.InstancedMesh(patch,pool,bulbs.length)
 const glints=new T.InstancedMesh(patch,pool.clone(),bulbs.length)
 glints.material.opacity=.86;glints.frustumCulled=false
 const blot=new T.Object3D()
 bulbs.forEach(([x,z,y],i)=>{
   blot.position.set(x,y,z);blot.scale.set(y>3?7:18,1,y>3?7:18);blot.updateMatrix();pools.setMatrixAt(i,blot.matrix)
 })
 glow.add(pools,glints)
 moves.push(()=>{
   if(!glow.visible)return
   const eye=camera.position
   glints.visible=eye.y<55
   if(!glints.visible)return
   bulbs.forEach(([x,z,y,h],i)=>{
     const a=eye.x-x,b=eye.z-z,d=Math.max(.1,Math.hypot(a,b))
     const length=Math.min(y>3?4:13,d*(h-y)/(h+Math.max(0,eye.y)-y))
     blot.position.set(x+.38*length*a/d,y+.006,z+.38*length*b/d)
     blot.rotation.y=Math.atan2(a,b);blot.scale.set(1.18,1,length*1.52)
     blot.updateMatrix();glints.setMatrixAt(i,blot.matrix)
   })
   glints.instanceMatrix.needsUpdate=true
 })
 scene.add(glow)
 const themes=[
   [0xfff0d4,2.48,0xdaf0ff,0xd8c9ae,1.24,0xcce4f5,0x4b96df,.00074,1],
   [0xffae63,2.45,0xffe2ca,0xe8b094,1.22,0xffd4ae,0x7781be,.00115,.68],
   [0xb6ceff,.40,0xa7cafa,0x9596b0,.46,0x35485d,0x071326,.00195,.026]]
 function light(i){
   renderer.toneMappingExposure=[1.05,1.02,.96][i]
   glow.visible=i===2
   surroundings.setTheme(i)
   classrooms.setTheme(i)
   hall.setTheme(i)
   if(forest.leafMat){
     forest.leafMat.color.set([0xffffff,0xffd9b0,0x8297ab][i])
     forest.leafMat.emissive.set(i===2?0x0c1a1c:0)
   }
   if(forest.topMat)forest.topMat.color.set([0xffffff,0xffd4aa,0x758c9d][i])
   if(forest.shadows)forest.shadows.visible=i!==2
   if(mirror)mirror.material.uniforms.color.value.set([0x4b7064,0x4d4b30,0x142629][i])
   const [c,p,up,down,b,fog,zen,density,cloud]=themes[i]
   sun.color.set(c);sun.intensity=p;sun.position.set(i===1?-510:330,i===1?222:470,392)
   hemi.color.set(up);hemi.groundColor.set(down);hemi.intensity=b
   scene.fog=new T.FogExp2(fog,density);scene.fog.base=density
   const u=sky.material.uniforms;u.zen.value.set(zen);u.edge.value.set(fog);u.brightness.value=cloud
   evening.value=[0,.21,1][i]
   for(const m of lamps){
     const fixture=/灯罩|檐灯/.test(m.name)
     m.emissive.set(m.name==='自习窗灯'?0xfff2d4:m.name==='灯罩'?0xffecd2:m.name==='礼堂檐灯'?0xffae48:0xffc481)
     m.emissiveIntensity=evening.value*(fixture?3.2:1.12)
   }
   if(mirror)mirror.forceUpdate=true
   renderer.shadowMap.needsUpdate=true
 }
 light(0)
 // Match only planted surfaces. Signs, painted courts and tracks keep their own finish.
 const planting=[]
 for(const m of mats){
  const lawn=/^(场地|草坪|庭院草坪)$/.test(m.name)
  const tree=/^香樟/.test(m.name)
  if(lawn||tree||/花坛深绿|连廊灌木深|溪岸灌木|溪岸芦苇|金叶女贞|绿篱/.test(m.name)){
   planting.push({m,original:m.color.clone(),autumn:lawn?0xc19a50:tree?0xffc32e:0xb68724,
    winter:lawn?0xd8e3eb:tree?0xf7fbff:0xc3d5df})
  }
 }
 let groundTint=0x7d9978,snow
 function setSeason(season){
  if(season==='winter'&&!snow){
   snow=makeSnow(renderer,buildings,time,evening)
   scene.add(snow)
  }
  if(snow)snow.visible=season==='winter'
  forest.setSeason?.(season)
  surroundings.setSeason(season)
  groundTint=season==='winter'?0xc6d3dd:season==='autumn'?0xad905d:0x7d9978
  for(const item of planting){
   if(item[season])item.m.color.setHex(item[season])
   else item.m.color.copy(item.original)
  }
  if(mirror)mirror.forceUpdate=true
 }
 return {wardrobe,setSeason,scene,camera,renderer,buildings,surfaces,pillars,classrooms,hall,light,draw(t,walking=false,dt=.016,player=null){
   ground.material.color.set(groundTint).lerp(cityGround,T.MathUtils.smoothstep(camera.position.y,70,345)*(1-evening.value))
   scene.fog.density=scene.fog.base*Math.min(1,700/Math.max(700,camera.position.y*1.32))
   const near=walking?.06:Math.max(.12,camera.position.y*.034)
   if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix()}
   if(forest.cover)forest.cover.visible=camera.position.y>46
   updateLevels(camera.position)
   for(const {mesh,range} of closeDetails)mesh.visible=mesh.geometry.boundingBox.distanceToPoint(camera.position)<range
   camera.updateMatrixWorld()
   frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   if(mirror){
     mirror.visible=waterBounds.some(box=>box.distanceToPoint(camera.position)<(box.max.x-box.min.x>14?90:32)&&frustum.intersectsBox(box))
     lake.visible=!mirror.visible
   }
   time.value=t;sky.position.copy(camera.position);students(t,player);moves.forEach(f=>f(t));classrooms.update(t,camera,frustum,dt);hall.update(t,camera);renderer.render(scene,camera)
 }}
}
