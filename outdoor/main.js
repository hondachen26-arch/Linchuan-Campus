import {campusClock} from './campus-clock.js'
import {alumniBoard} from './alumni.js'
import {makePlayer} from './avatar.js'
import * as T from 'three'
import {makeScene,unpack} from './scene.js'
const $=id=>document.getElementById(id), canvas=$('world')
const icons={
 leaf:'M20 3C17 6 9 3 5 9a7 7 0 0 0 10 9c5-3 5-10 5-15ZM3 21 14 10',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 bell:'M5 10a7 7 0 0 1 14 0c0 5 2 5 2 7H3c0-2 2-2 2-7M10 20q2 3 4 0M12 2v1',
 expand:'M6 9l6 6 6-6',
 school:'M2 9l10-6 10 6M4 9v11m4-9v9m4-9v9m4-9v9m4-11v11M2 20h20',
 fold:'M5 9l7 7 7-7',
 search:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M19 19l-1.5-1.5M5 19l1.5-1.5M19 5l-1.5 1.5',
 pin:'M19 10q0 5-7 12Q5 15 5 10a7 7 0 1 1 14 0M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 photo:'M3 6h5l2-3h4l2 3h5q1 0 1 2v11H2V8q0-2 1-2M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 home:'M2 4h6M2 4v6M22 4h-6M22 4v6M2 20h6M2 20v-6M22 20h-6M22 20v-6M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2Q12 12 12 14m0 3v.15',
 prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',x:'M5 5l14 14M19 5L5 19',
 fly:'M2 5l20-2-7 19-4-11zM11 11L22 3',
 walk:'M15 4a1.7 1.7 0 1 1-3.4 0A1.7 1.7 0 1 1 15 4M6 13l1-4 5-2-2 8-5 6M10 15l5 2 2 5M12 7l3 5 4 1',
 tour:'M9 7l8 5-8 5zM22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
 full:'M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3',
 unfull:'M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3',
 rotate:'M16.5 3.5l3 3-3 3M4 11V8a2 2 0 0 1 2-2h13M7.5 20.5l-3-3 3-3M20 13v3a2 2 0 0 1-2 2H5',
 frontDoor:'M13 4h3a2 2 0 0 1 2 2v14M2 20h20M13 4l-7 2v14l7-2V4M10 12h.01',
 backDoor:'M11 4H8a2 2 0 0 0-2 2v14M2 20h20M11 4l7 2v14l-7-2V4M14 12h.01',
 bulb:'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.7.6 1 1.4 1 2.3h6c0-.9.3-1.7 1-2.3A7 7 0 0 0 12 2',
 ac:'M3 4h18v10H3zM3 10h18M7 17v2m5-2v4m5-4v2',
 fan:'M12 12a2 2 0 1 0 0 .01M12 10c0-3 1.5-6 4-6s2 3 0 6m-2 2c3 0 6 1.5 6 4s-3 2-6 0m-2-2c0 3-1.5 6-4 6s-2-3 0-6m2-2c-3 0-6-1.5-6-4s3-2 6 0',
 curtain:'M3 4h18M5 4v16c3-1 4-4 4-8V4m10 0v16c-3-1-4-4-4-8V4',
 board:'M3 5h18v12H3zM12 5v12M8 21l4-4 4 4',
 screen:'M2 4h20v13H2zM8 21h8M12 17v4'}
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[b.dataset.icon]+'"/></svg>'))
const pi=Math.PI,clamp=T.MathUtils.clamp,V=T.Vector3
let timer
function toast(s){clearTimeout(timer);$('tip').textContent=s;$('tip').style.opacity=1;timer=setTimeout(()=>$('tip').style.opacity=0,2700)}
async function start(){
 if(window.__campusHit)document.documentElement.classList.add('cached-open')
 const loadText=$('loadText'),loadFill=document.querySelector('#loadBar span')
 const setLoad=(stage,loaded=0,total=0)=>{
  if(stage==='download'){
   if(total>0){
    const pct=Math.min(100,Math.round(loaded/total*100))
    if(loadText)loadText.textContent=`正在载入上顿渡校区… ${pct}% (${(loaded/1048576).toFixed(1)}/${(total/1048576).toFixed(1)} MB)`
    if(loadFill)loadFill.style.width=pct+'%'
   }else{
    if(loadText)loadText.textContent='正在载入上顿渡校区…'
    if(loadFill)loadFill.style.width='35%'
   }
  }else if(stage==='build'){
   if(loadText)loadText.textContent='正在构建三维校园…'
   if(loadFill)loadFill.style.width='100%'
  }
 }
 const [gridBuf,{scene,camera,renderer,buildings,surfaces,pillars,classrooms,hall,light,draw,wardrobe,setSeason}]=await Promise.all([
  unpack(mask),
  makeScene(canvas,setLoad),
 ])
 const grid=new Uint8Array(gridBuf)
 const all=[['ALL','全校总览',0,107],...plan.spots,['GARDEN','校训花坛',104,279],['LAKE','北湖凉亭',-65,-40],['POND','南湖折桥',-16.5,278.0],['YARD','楼间花坛',17,175],['NET','球场围网',-91,224.4]]
 const byId=Object.fromEntries(all.map(s=>[s[0],s]))
 const path=['ALL','GATE','GARDEN','HALL','STATUE','TEACH_E1','INFO','CANTEEN','LAKE','GYM','TRACK','TEACH_W2','POND','ADMIN']
 const land={ALL:[84,322],GATE:[84,327],GARDEN:[104,291],HALL:[166,298],STATUE:[104,262],INFO:[106,38],CANTEEN:[3,35],GYM:[-80,41],TRACK:[-100,199],EAST_GATE:[252,40],U02:[-104,-84],LAKE:[-60,-26],POND:[-10,297],YARD:[-19,175],NET:[-89,238],TOWER:[78,322],ADMIN:[38,301],STAND:[-123,131],FLAG:[105,89],U01:[227,268]}
 function surface(x,z){
  let u=Math.round((x+280)*2),v=Math.round((z+170)*2)
  const q=u<0||v<0||u>=1120||v>=1100?255:grid[v*1120+u]
  return q===255?null:q/20
 }
 // Cast against the visible roof shape, not the rectangular flight exclusion zone.
 const roofMeshes=buildings.filter(m=>/^(TEACH_|CONN_|DORM_|AUX_|INFO|HALL|STAFF|ADMIN|CANTEEN|GYM|YOUTH|U01|STAND)/.test(m.userData.id))
 const down=new T.Raycaster(new V(),new V(0,-1,0)),roofHits=[]
 function roofAt(x,z){
  down.ray.origin.set(x,100,z)
  roofHits.length=0
  for(const mesh of roofMeshes){
   const {min,max}=mesh.geometry.boundingBox
   if(max.y<4||x<min.x||x>max.x||z<min.z||z>max.z)continue
   mesh.raycast(down,roofHits)
  }
  let top=null
  for(const hit of roofHits)if(!top||hit.distance<top.distance)top=hit
  return top&&top.point.y>=4&&top.face.normal.y>.7?top.point.y:null
 }
 function surfaceAt(x,z,curY,tread=false){
  let best=null,bestD=99
  const consider=h=>{
   if(h===null)return
   const d=Math.abs(h-curY)
   if(d<=.72&&d<bestD){best=h;bestD=d}
  }
  consider(surface(x,z))
  if(plan.decks){
   for(const d of plan.decks){
    if(x>=d.x0&&x<=d.x1&&z>=d.z0&&z<=d.z1){
     const h=d.y1===undefined?d.y0:d.y0+(d.y1-d.y0)*(d.eastWest?(x-d.x0)/(d.x1-d.x0):(z-d.z0)/(d.z1-d.z0))
     // The ground mask overlaps the first flight. Follow the ramp for
     // navigation, but use the ten actual treads from model.py for feet.
     if(d.y1!==undefined&&Math.abs(h-curY)<=.72){
      const steps=d.steps||10
      const base=Math.min(d.y0,d.y1),stepH=Math.abs(d.y1-d.y0)/steps
      return tread?base+.04+stepH*clamp(Math.ceil((h-base)/stepH),1,steps):h
     }
     consider(h)
    }
   }
  }
  if(best===null&&curY>=3.28&&(!tread||curY>18.01)){
   const roof=roofAt(x,z)
   // A rider can step down from low roof equipment, but not off the building.
   if(roof!==null&&best===null&&curY>=roof&&curY-roof<=1)return roof
   consider(roof)
  }
  return best
 }
 function nearest(x,z){
  if(surface(x,z)!=null&&!hitsWall(x,surface(x,z),z))return [x,z]
  for(let r=.5;r<100;r+=.5)for(let i=0;i<48;i++){
   let a=i*pi/24,u=x+r*Math.sin(a),v=z+r*Math.cos(a)
   if(surface(u,v)!=null&&!hitsWall(u,surface(u,v),v))return [u,v]
  }
  return land.ALL
 }
 let current='ALL',walking=false,tour=false,paused=matchMedia('(prefers-reduced-motion)').matches,labels=true,night=0
 let eyeOffset=null,pendingYaw=0,pendingTilt=0
 let yaw=.43,tilt=.72,dist=550,focus=new V(),clock=0,travel=0,stepGoal=null,transition,keys={},joy=[0,0]
 const player=makePlayer(scene,wardrobe),roles=['boy','girl','baby']
 let steer=0
 let firstPerson=false,followDistance=Infinity
 const eyePitch=.06
 let chase=4.85,role=0,ride=false,air=false,front=false,laugh=0,range=1,heading=0,landing=null
 let jumpY=0,jumpVy=0,landRecoil=0
 const flight={lift:0,rise:0,bank:0,speed:0}
 const wasdScale=.6
 // Corridor meshes batch several floors by material. Keep separate face bounds
 // for their slabs, rails and posts instead of filling the entire building.
 // Deferred until walking or camera collision checks are actually needed.
 const walls=new Map(),connBounds=[],cameraParts=new Map(),point=new V()
 const wallCell=(x,z)=>Math.floor(x/4)*1024+Math.floor(z/4)
 let walkDataReady=false
 function ensureWalkData(){
  if(walkDataReady)return
  walkDataReady=true
  for(const {geometry:g,material,userData:{id}} of buildings){
   if(!g.boundingBox)g.computeBoundingBox()
   if(/^(陶砖|砖红|连廊深红砖|楼梯间陶砖隔墙)$/.test(material.name)){
    const p=g.attributes.position,index=g.index
    for(let i=0;i<(index?index.count:p.count);i+=3){
     const face=new T.Triangle()
     if(index)face.setFromAttributeAndIndices(p,index.getX(i),index.getX(i+1),index.getX(i+2))
     else face.setFromAttributeAndIndices(p,i,i+1,i+2)
     const {a,b,c}=face
     if(Math.max(a.y,b.y,c.y)-Math.min(a.y,b.y,c.y)<.45||Math.abs(face.getNormal(point).y)>.05)continue
     const box=new T.Box3().setFromPoints([a,b,c]).expandByScalar(.36)
     for(let x=Math.floor(box.min.x/4);x<=Math.floor(box.max.x/4);x++)
      for(let z=Math.floor(box.min.z/4);z<=Math.floor(box.max.z/4);z++){
       const key=wallCell(x*4,z*4)
       if(!walls.has(key))walls.set(key,[])
       walls.get(key).push(face)
      }
    }
   }
   if(id.startsWith('CONN_'))connBounds.push(g.boundingBox.clone().expandByScalar(.32))
  }
  for(const mesh of buildings){
   const g=mesh.geometry
   if(!g.index||g.index.count<1500||mesh.material.name==='楼梯不锈钢')continue
   const parts=[],p=g.attributes.position
   for(let i=0;i<g.index.count;i+=384){
    const end=Math.min(i+384,g.index.count),box=new T.Box3()
    for(let j=i;j<end;j++)box.expandByPoint(point.fromBufferAttribute(p,g.index.getX(j)))
    const part=new T.BufferGeometry()
    part.setAttribute('position',p);part.setIndex(g.index);part.setDrawRange(i,end-i)
    part.boundingBox=box;part.boundingSphere=box.getBoundingSphere(new T.Sphere())
    parts.push(new T.Mesh(part,mesh.material))
   }
   cameraParts.set(mesh,parts)
  }
 }
 // The handrails flank the gap between each pair of parallel flights.
 // Keep the whole body clear, including at the bends on the landings.
 const dividers=plan.decks.filter(d=>d.y1<=.5&&d.y0>d.y1).map(d=>{
  const v=d.eastWest?d.z0-.15:d.x1+.05
  return d.eastWest
   ?new T.Box3(new V(d.x0-.3,0,v-.55),new V(d.x1+.3,19,v+.55))
   :new T.Box3(new V(v-.55,0,d.z0-.3),new V(v+.55,19,d.z1+.3))
 })
 for(const d of plan.decks){
  if(d.y1===undefined||Math.abs(d.y1-18)>.05)continue
  if(d.eastWest)dividers.push(new T.Box3(new V(d.x1-.32,17.8,d.z1-.06),new V(d.x1+.28,19.5,d.z1+2.55)))
  else dividers.push(new T.Box3(new V(d.x0-(d.x1-d.x0)-.2,17.8,d.z1-.32),new V(d.x0+.22,19.5,d.z1+.28)))
 }
 const bodyBox=new T.Box3()
 function hitsWall(x,y,z){
  ensureWalkData()
  point.set(x,y,z)
  if(dividers.some(box=>box.containsPoint(point)))return true
  bodyBox.min.set(x-.285,y+.28,z-.285)
  bodyBox.max.set(x+.285,y+1.1,z+.285)
  if(pillars.some(box=>box.intersectsBox(bodyBox)))return true
  if(classrooms?.hitsFurniture(x,y,z)||hall?.hitsFurniture(x,y,z))return true
  bodyBox.min.set(x-.36,y+.24,z-.36)
  bodyBox.max.set(x+.36,y+1.55,z+.36)
  return walls.get(wallCell(x,z))?.some(face=>bodyBox.intersectsTriangle(face))??false
 }
 const skipAirMat=/灯罩|楼梯不锈钢|不锈钢栏杆|礼堂幕墙透玻|礼堂采光透玻|场地|草坪|铺装|水面|道路|球场|跑道|花瓣|花簇|绿篱|红檵木|红叶石楠|芦苇|灌木|女贞|香樟|树/
 const flyBox=new T.Box3(),flyTri=new T.Triangle(),flyV0=new V(),flyV1=new V(),flyV2=new V()
 const downRay=new T.Raycaster(new V(),new V(0,-1,0)),upRay=new T.Raycaster(new V(),new V(0,1,0)),vHits=[]
 function hitsAir(x,y,z){
  ensureWalkData()
  flyBox.min.set(x-.28,y+.14,z-.28)
  flyBox.max.set(x+.28,y+1.18,z+.28)
  if(classrooms?.hitsFurniture(x,y,z)||hall?.hitsFurniture(x,y,z))return true
  for(const mesh of buildings){
   if(skipAirMat.test(mesh.material.name)||!mesh.geometry.boundingBox.intersectsBox(flyBox))continue
   const g=mesh.geometry,p=g.attributes.position,parts=cameraParts.get(mesh)
   const idx=g.index?g.index.array:null
   const checkRange=(start,count)=>{
    const end=start+count
    if(idx){
     for(let i=start;i<end;i+=3){
      flyTri.setFromAttributeAndIndices(p,idx[i],idx[i+1],idx[i+2])
      if(flyBox.intersectsTriangle(flyTri))return true
     }
    }else{
     for(let i=start;i<end;i+=3){
      flyV0.fromBufferAttribute(p,i);flyV1.fromBufferAttribute(p,i+1);flyV2.fromBufferAttribute(p,i+2)
      flyTri.set(flyV0,flyV1,flyV2)
      if(flyBox.intersectsTriangle(flyTri))return true
     }
    }
    return false
   }
   if(parts){
    for(const part of parts){
     if(!part.geometry.boundingBox.intersectsBox(flyBox))continue
     if(checkRange(part.geometry.drawRange.start,part.geometry.drawRange.count))return true
    }
   }else if(checkRange(0,idx?idx.length:p.count))return true
  }
  return false
 }
 function raycastAir(ray){
  ensureWalkData()
  vHits.length=0
  for(const mesh of buildings){
   if(skipAirMat.test(mesh.material.name))continue
   const box=mesh.geometry.boundingBox
   if(box.distanceToPoint(ray.ray.origin)>ray.far||!ray.ray.intersectsBox(box))continue
   const parts=cameraParts.get(mesh)
   if(!parts)mesh.raycast(ray,vHits)
   else for(const part of parts){
    const bounds=part.geometry.boundingBox
    if(bounds.distanceToPoint(ray.ray.origin)<=ray.far&&ray.ray.intersectsBox(bounds))part.raycast(ray,vHits)
   }
  }
 }
 function flightLimits(x,z,y){
  let floor=(surface(x,z)??0)+.25,ceiling=75
  downRay.ray.origin.set(x,y+.55,z);downRay.far=Math.max(2,y+2)
  raycastAir(downRay)
  let topFloor=null
  for(const hit of vHits){
   if(!hit.face||hit.face.normal.y>.4||hit.point.y<=y+.25){
    if(topFloor===null||hit.point.y>topFloor)topFloor=hit.point.y
   }
  }
  if(topFloor!==null)floor=Math.max(floor,topFloor+.15)
  upRay.ray.origin.set(x,y+.55,z);upRay.far=75
  raycastAir(upRay)
  let lowCeil=null
  for(const hit of vHits){
   if(hit.point.y>y+.55&&(lowCeil===null||hit.point.y<lowCeil))lowCeil=hit.point.y
  }
  if(lowCeil!==null)ceiling=Math.min(ceiling,lowCeil-1.22)
  ceiling=Math.max(floor,ceiling)
  return {floor,ceiling}
 }
 let startHeight=0,verticalTime=0
 const padButtons=document.querySelectorAll('#pad button')
 const held=new Set()
 const pressed=code=>keys[code]||held.has(code)
 function releasePad(){
  held.clear()
  for(const b of padButtons)b.classList.remove('active')
 }
 for(const b of padButtons){
  const code=b.dataset.key
  b.oncontextmenu=e=>e.preventDefault()
  b.onpointerdown=e=>{
   if(e.pointerType!=='mouse'){
    e.preventDefault()
    if(tour)stop()
    if(held.has(code)){held.delete(code);b.classList.remove('active')}
    else{
     if(code==='KeyQ'||code==='KeyE'){
      const opp=code==='KeyQ'?'KeyE':'KeyQ'
      held.delete(opp)
      document.querySelector(`#pad button[data-key="${opp}"]`)?.classList.remove('active')
     }
     held.add(code);b.classList.add('active')
    }
    return
   }
   if(e.button!==0)return
   if(tour)stop()
   b.setPointerCapture(e.pointerId);held.add(code);b.classList.add('active')
  }
  b.onlostpointercapture=e=>{if(e.pointerType==='mouse'){held.delete(code);b.classList.remove('active')}}
 }
 $('controls').oncontextmenu=e=>e.preventDefault()
 $('fold').onclick=()=>{
  const closed=$('controls').classList.toggle('folded')
  const label=closed?'展开操作栏':'收起操作栏'
  $('fold').title=label+' T'
  $('fold').setAttribute('aria-label',label)
  $('fold').setAttribute('aria-expanded',String(!closed))
  releasePad()
 }
 function hints(){
  const actions=Array.from($('skills').children).filter(b=>!b.hidden)
  $('actionHint').textContent=walking?actions.map(b=>b.querySelector('kbd').textContent+' '+b.firstChild.textContent.trim()).join('   ·   '):''
  const move=ride?'W S 前后  ·  A D 转向':'W A S D 移动'
  const look=document.pointerLockElement===canvas?'移动鼠标环顾 · Alt 释放鼠标':'左键点击场景环顾 · Alt 释放鼠标'
  $('moveHint').textContent=tour?'自动巡游   ·   点击场景退出':[move,look,...(!walking||air?['Q 下降 / E 上升']:[]),'Shift 加速'].join('   ·   ')
 }
 function skills(){
  $('controls').classList.toggle('vertical',!walking||air)
  $('viewMode').firstChild.textContent=firstPerson?'第三人称 ':'第一人称 '
  $('front').hidden=firstPerson
  $('ride').hidden=role===2
  $('jump').hidden=role===2||ride
  $('laugh').hidden=$('soar').hidden=role!==2
  $('ride').querySelector('span').textContent=ride?'下车':'骑自行车'
  $('soar').querySelector('span').textContent=landing?'降落中':air?'降落':'飞行'
  $('front').firstChild.textContent=front?'看背面 ':'看正面 '
  hints()
  for(const [id,on] of Object.entries({ride,jump:jumpVy>0||jumpY>0,soar:air,front,laugh:laugh>0}))$(id).classList.toggle('active',on)
 }
 function beginLanding(){
  air=false;startHeight=focus.y;verticalTime=0
  const roof=roofAt(focus.x,focus.z)
  const onRoof=roof!==null&&roof<=focus.y
  const [x,z]=onRoof?[focus.x,focus.z]:nearest(focus.x,focus.z)
  landing=new V(x,onRoof?roof:surface(x,z),z)
  if(!onRoof&&plan.decks){
   let bestDeck=null
   for(const d of plan.decks){
    if(d.y1!==undefined||d.y0>focus.y+.15||focus.y-d.y0>3.6)continue
    if(focus.x>=d.x0&&focus.x<=d.x1&&focus.z>=d.z0&&focus.z<=d.z1&&(bestDeck===null||d.y0>bestDeck))bestDeck=d.y0
   }
   if(bestDeck!==null)landing.set(focus.x,bestDeck,focus.z)
  }
  // Guide the rider onto the nearest walkable part of this corridor deck.
  if(!onRoof&&connBounds.some(b=>b.containsPoint(focus))){
   for(const d of plan.decks){
    if(d.y1!==undefined||d.y0>focus.y||d.y0<=landing.y||z<d.z0||z>d.z1)continue
    const u=clamp(x,d.x0,d.x1)
    if(Math.abs(x-u)<1)landing.set(u,d.y0,z)
   }
  }
  stepGoal=null
  skills()
 }
 function switchRole(i){
  if(role===i)return
  if(air)beginLanding()
  role=i;ride=false;laugh=0;jumpY=jumpVy=landRecoil=0;skills()
 }
 $('ride').onclick=()=>{if(role!==2&&!landing){ride=!ride;if(ride)jumpY=jumpVy=landRecoil=0;heading=yaw;steer=0;stepGoal=null;skills()}}
 $('jump').onclick=()=>{
  if(!walking||role===2||ride||landing||air||jumpY>0||jumpVy>0)return
  jumpVy=5.4;landRecoil=0;skills()
 }
 $('viewMode').onclick=()=>{
  transition=null;front=false;firstPerson=!firstPerson;followDistance=Infinity
  pendingYaw=pendingTilt=0
  tilt=firstPerson?eyePitch:.155
  skills()
 }
 $('front').onclick=()=>{if(!firstPerson){front=!front;skills()}}
 $('laugh').onclick=()=>{
  if(role!==2||landing)return
  laugh=3;stepGoal=null;skills()
 }
 $('soar').onclick=()=>{
  if(role!==2||landing)return
  if(air){beginLanding();return}
  air=true;stepGoal=null;startHeight=focus.y;verticalTime=0;skills()
 }
 let forceLand=false,pseudoFull=false
 const isCoarse=()=>matchMedia('(pointer:coarse)').matches
 const vpW=()=>Math.round(window.visualViewport?.width||innerWidth)
 const vpH=()=>Math.round(window.visualViewport?.height||innerHeight)
 const isSimLand=()=>forceLand&&vpH()>vpW()
 const viewW=()=>isSimLand()?vpH():vpW()
 const viewH=()=>isSimLand()?vpW():vpH()
 const toViewXY=(cx,cy)=>isSimLand()?[cy,vpW()-cx]:[cx,cy]
 const toViewDelta=(dx,dy)=>isSimLand()?[dy,-dx]:[dx,dy]
 const fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement
 const canNativeFs=()=>!!(document.fullscreenEnabled||document.webkitFullscreenEnabled)
 camera.rotation.order='YXZ'
 let fullRatio,frameMs=16,lastMotion=-Infinity
 const previousCamera=new T.Matrix4()
 function resize(){
  const sim=isSimLand()
  document.body.classList.toggle('sim-landscape',sim)
  const w=viewW(),h=viewH()
  document.documentElement.style.setProperty('--sim-w',w+'px')
  document.documentElement.style.setProperty('--sim-h',h+'px')
  camera.aspect=w/h;camera.updateProjectionMatrix()
  fullRatio=Math.min(devicePixelRatio,1.55,Math.sqrt(2150000/Math.max(1,w*h)))
  renderer.setDrawingBufferSize(w,h,fullRatio)
 }
 // On a slow device reduce only the 3D buffer while moving. Keep the UI sharp
 // and avoid reallocating buffers on every frame of a drag.
 function motionResolution(dt,t){
  frameMs+=(dt*1000-frameMs)*.09
  camera.updateMatrix()
  if(!previousCamera.equals(camera.matrix)){
   previousCamera.copy(camera.matrix)
   lastMotion=t
   if(frameMs>27&&renderer.getPixelRatio()===fullRatio){
    renderer.setPixelRatio(Math.min(fullRatio*.82,1.05))
   }
  }else if(!pointers.size&&t-lastMotion>450&&renderer.getPixelRatio()!==fullRatio)renderer.setPixelRatio(fullRatio)
 }
 resize();window.onresize=()=>{
  stick.onpointercancel()
  const fit=!walking&&!eyeOffset&&current==='ALL'&&dist===Math.max(648,594/camera.aspect)
  resize();syncOrientUI();if(fit)dist=Math.max(648,594/camera.aspect)
 }
 window.visualViewport?.addEventListener('resize',()=>window.onresize())
 window.addEventListener('orientationchange',()=>setTimeout(()=>window.onresize(),120))
 function modes(){
  $('ui').classList.toggle('walking',walking)
  hints()
  for(let k of ['fly','walk','tour'])$(k).classList.toggle('active',k==='tour'?tour:!tour&&(k==='walk')===walking)
  $('spot').textContent=byId[current][1];$('number').textContent=String(all.indexOf(byId[current])+1).padStart(2,'0')
 }
 function visit(id,foot=false,pt=null,smooth=true){
  if(foot)ensureWalkData()
  releasePad()
  eyeOffset=null;pendingYaw=pendingTilt=bodyOffset=0
  const fromDist=walking?chase*range:dist
  flight.lift=flight.rise=flight.speed=flight.bank=0
  if(!foot)unlock()
  current=id;walking=foot;stepGoal=null;keys={}
  followDistance=Infinity
  ride=air=front=false;landing=null;laugh=0;jumpY=jumpVy=landRecoil=0;player.root.visible=foot;skills()
  const [,,x,z]=byId[id]
  if(foot){
   let [u,v]=nearest(...(pt||land[id]||[x,z+(/DORM/.test(id)?14:19)]))
   if(!pt)yaw=id==='ALL'||id==='GATE'?-.1:Math.atan2(u-x,v-z)
   focus.set(u,surface(u,v),v);tilt=firstPerson?eyePitch:.155;heading=yaw
  }else{
   yaw=id==='ALL'?.46:id==='EAST_GATE'?1.43:id==='U02'?-2.63:.24
   tilt=id==='ALL'?.79:id==='GATE'?.49:.61
   dist=({ALL:Math.max(648,594/camera.aspect),TRACK:246,GATE:113,GARDEN:44,LAKE:62,POND:59,TOWER:72,STATUE:49,FLAG:58,STAND:146,INFO:149,U02:62,EAST_GATE:84,B_N:146})[id]||124
   focus.set(id==='ALL'?17:x,id==='ALL'?2:/TEACH|INFO|DORM|ADMIN/.test(id)?8:3,id==='ALL'?154:z)
   if(id==='TOWER'){focus.set(69,13.7,304);yaw=.76;tilt=.17;dist=39}
   if(id==='GATE'){focus.set(101,7,306);yaw=.18;tilt=.24;dist=56}
   if(id==='HALL'){focus.set(170,8,268);yaw=-.24;tilt=.18;dist=56}
   if(id==='POND'){yaw=-.55;tilt=.66;dist=47}
   if(id==='ADMIN'){yaw=-.23;tilt=.53;dist=76}
   if(id==='FLAG'){focus.set(105,6,49);yaw=.065;tilt=.16;dist=56}
   if(id==='INFO'){focus.set(106,9,8);yaw=.35;tilt=.21;dist=84}
   if(id==='YARD'){focus.set(17,3.5,175);yaw=-pi/2;tilt=.18;dist=39}
   if(id==='NET'){focus.set(-91,2.65,224.4);yaw=.21;tilt=.17;dist=24}
   if(id.startsWith('TEACH_W')){
    focus.set(-5,10,z+10);yaw=-1.04;tilt=.24;dist=45
   }
  }
  transition=smooth?{fromDist,radius:fromDist,pos:camera.position.clone(),q:camera.quaternion.clone(),at:performance.now(),ms:foot?430:tour?2350:820}:null
  modes()
 }
 function stop(){
  // Resume orbiting from the displayed pose when input interrupts a camera flight.
  if(transition&&!walking){
   yaw=camera.rotation.y;tilt=-camera.rotation.x;dist=transition.radius
   camera.getWorldDirection(focus).multiplyScalar(dist).add(camera.position)
  }
  tour=false;transition=null;stepGoal=null;modes()
 }
 function go(id){stop();visit(id,walking && id!=='ALL');$('atlas').close()}
 function change(dir){let list=path.includes(current)?path:all.map(a=>a[0]);go(list[(list.indexOf(current)+dir+list.length)%list.length])}
 function move(dx,dz){
  let n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.22)),moved=false
  for(let i=0;i<n;i++)for(let [x,z] of [[dx/n,0],[0,dz/n]]){
   if(!x&&!z)continue
   if(air){
    const u=clamp(focus.x+x,-273,273),v=clamp(focus.z+z,-163,373)
    const gMin=(surface(u,v)??0)+.15
    if(!hitsAir(u,focus.y,v)){focus.x=u;focus.z=v;moved=true;continue}
    for(const dy of [.22,.45,.72,1.0,-.22,-.45]){
     const ny=focus.y+dy
     if(ny>=gMin&&!hitsAir(u,ny,v)&&(dy<=0||!hitsAir(focus.x,ny,focus.z))){
      const stepY=Math.sign(dy)*Math.min(Math.abs(dy),.22)
      if(!hitsAir(focus.x,focus.y+stepY,focus.z))focus.y+=stepY
      if(!hitsAir(u,focus.y,v)){focus.x=u;focus.z=v}
      moved=true;break
     }
    }
    continue
   }
   let h=surfaceAt(focus.x+x,focus.z+z,focus.y)
   if(h===null||hitsWall(focus.x+x,h,focus.z+z))continue
   focus.x+=x;focus.z+=z;focus.y=h;moved=true
  }
  return moved
 }
 function cycleStep(f,r,speed,dt){
  if(f||r)stepGoal=null
  let distance=clamp(f,-1,1)*speed
  let aim=yaw-heading
  if(stepGoal){
   const dx=stepGoal.x-focus.x,dz=stepGoal.z-focus.z,d=Math.hypot(dx,dz)
   aim=Math.atan2(-dx,-dz)-heading
   if(d<.35||(stepGoal.time-=dt)<=0)stepGoal=null
   else distance=Math.min(speed,d)
  }
  const follow=!!stepGoal||(!r&&distance>0&&Math.abs(aim)>.01)
  const input=follow?Math.atan2(Math.sin(aim),Math.cos(aim))*1.5:-r*.48
  steer=T.MathUtils.damp(steer,clamp(input,-.48,.48),9,dt)
  if(!distance)return
  // Integrate the rear axle's arc and keep the rider halfway between the wheels.
  const curvature=Math.tan(steer)/1.1
  const count=Math.ceil(Math.abs(distance)/.15),ds=distance/count
  for(let i=0;i<count;i++){
   const turn=ds*curvature,mid=heading+turn/2
   const x=focus.x-ds*Math.sin(mid)-.55*turn*Math.cos(mid)
   const z=focus.z-ds*Math.cos(mid)+.55*turn*Math.sin(mid)
   const h=surfaceAt(x,z,focus.y)
   if(h===null||hitsWall(x,h,z)){stepGoal=null;break}
   focus.set(x,h,z);heading+=turn
   if(r||stepGoal||!follow)yaw=heading
  }
 }
 function panBy(dx,dz){
  // A low orbit may start outside the map. Allow a gradual return, never snap back.
  focus.x=clamp(focus.x+dx,Math.min(-320,focus.x),Math.max(320,focus.x))
  focus.z=clamp(focus.z+dz,Math.min(-220,focus.z),Math.max(380,focus.z))
 }
 // The ground walk mask cannot represent overhead stairs or multiple floors.
 const boom=new T.Raycaster(),hits=[]
 function clearDistance(origin,offset,length){
  ensureWalkData()
  boom.set(origin,offset);boom.far=length+.3
  for(const mesh of buildings){
   // Thin balusters otherwise retract the camera at every post.
   if(mesh.material.name==='楼梯不锈钢'||mesh.material.name==='不锈钢栏杆'||mesh.material.name==='教室玻璃'||mesh.material.name==='礼堂幕墙透玻'||mesh.material.name==='礼堂采光透玻')continue
   const box=mesh.geometry.boundingBox
   if(box.distanceToPoint(origin)>boom.far||!boom.ray.intersectsBox(box))continue
   const parts=cameraParts.get(mesh)
   if(!parts)mesh.raycast(boom,hits)
   else for(const part of parts){
    const bounds=part.geometry.boundingBox
    if(bounds.distanceToPoint(origin)<=boom.far&&boom.ray.intersectsBox(bounds))part.raycast(boom,hits)
   }
  }
  for(const hit of hits)length=Math.min(length,Math.max(0,hit.distance-.3))
  hits.length=0
  if(offset.y<0)length=Math.min(length,(origin.y-focus.y-.25)/-offset.y)
  return length
 }
 let bodyOffset=0
 function stepHeight(forward,side=0){
  const a=player.root.rotation.y,s=Math.sin(a),c=Math.cos(a)
  return surfaceAt(focus.x-forward*s+side*c,focus.z-forward*c-side*s,focus.y,true)??focus.y
 }
 function update(dt,t){
  // Spread bursts of mouse events over frames without changing the total turn.
  if(pendingYaw||pendingTilt){
   const k=Math.abs(pendingYaw)+Math.abs(pendingTilt)<.0001?1:1-Math.exp(-dt*38)
   yaw+=pendingYaw*k
   tilt=clamp(tilt+pendingTilt*k,walking?-1.25:-1.55,walking&&!firstPerson?1.27:1.55)
   pendingYaw*=1-k;pendingTilt*=1-k
  }
  if(!paused)clock+=dt
  if(tour&&!paused){
   travel+=dt;yaw+=dt*.091
   if(travel>8){travel=0;visit(path[(path.indexOf(current)+1)%path.length])}
  }
  const fast=pressed('ShiftLeft')||keys.ShiftRight
  const forward=(+!!keys.KeyW)-(+!!keys.KeyS),right=(+!!keys.KeyD)-(+!!keys.KeyA)
  const up=tour?0:(+!!pressed('KeyE'))-(+!!pressed('KeyQ'))
  if(walking){
   const speed=(air?(fast?30:15):ride?(fast?13:7.6):(fast?7.2:2.75))*dt
   const turnKeys=(+!!keys.ArrowRight)-(+!!keys.ArrowLeft)
   if(!ride)yaw-=turnKeys*dt*1.8
   tilt=clamp(tilt+((+!!keys.ArrowDown)-(+!!keys.ArrowUp))*dt,-1.25,firstPerson?1.55:1.27)
   const x=focus.x,z=focus.z,y=focus.y
   if(laugh>0){
    laugh=Math.max(0,laugh-dt)
    if(!laugh)skills()
   }
   if(landing){
    focus.x=T.MathUtils.damp(x,landing.x,6,dt);focus.z=T.MathUtils.damp(z,landing.z,6,dt)
    if(Math.hypot(focus.x-landing.x,focus.z-landing.z)<.2)verticalTime+=dt
    const duration=Math.max(.48,(startHeight-landing.y)/17)
    focus.y=T.MathUtils.lerp(startHeight,landing.y,T.MathUtils.smoothstep(verticalTime,0,duration))
    flight.lift=T.MathUtils.smoothstep(focus.y-landing.y,0,3.4)
    tilt=T.MathUtils.damp(tilt,.155,3,dt)
    if(verticalTime>=duration){focus.copy(landing);landing=null;skills()}
   }else{
    const f=forward-joy[1],r=right+joy[0]
    const canMove=!laugh&&(!air||verticalTime>=1.9||focus.y>=startHeight+3.5)
    if(ride){
     cycleStep(f,r+turnKeys,speed*(forward?wasdScale:1),dt)
    }else if(canMove&&(f||r)){
     stepGoal=null
     const step=speed*(forward||right?wasdScale:1)/Math.max(1,Math.hypot(f,r))
     move((r*Math.cos(yaw)-f*Math.sin(yaw))*step,(-f*Math.cos(yaw)-r*Math.sin(yaw))*step)
    }else if(canMove&&stepGoal){
     const dx=stepGoal.x-x,dz=stepGoal.z-z,d=Math.hypot(dx,dz),step=Math.min(d,speed)
     if(d<.28||!move(dx/d*step,dz/d*step)||(stepGoal.time-=dt)<0)stepGoal=null
    }
    if(air){
     const {floor,ceiling}=flightLimits(focus.x,focus.z,focus.y)
     if(up&&focus.y>=Math.max(floor,startHeight+3.5))verticalTime=1.9
     if(verticalTime<1.9){
      verticalTime+=dt
      // Leave headroom for the lower beams and lamps at the exit.
      const target=Math.min(ceiling-.18,Math.max(35,floor))
      focus.y=T.MathUtils.lerp(startHeight,target,T.MathUtils.smoothstep(verticalTime,0,1.9))
     }else{
      const nextY=clamp(focus.y+up*(fast?8:4)*dt,floor,ceiling)
      if(!up)focus.y=clamp(Math.max(focus.y,floor),floor,ceiling)
      else if(!hitsAir(focus.x,nextY,focus.z))focus.y=nextY
     }
     flight.lift=T.MathUtils.smoothstep(verticalTime,0,.39)
     if(verticalTime<1)tilt=T.MathUtils.damp(tilt,.42,4,dt)
    }else{const sh=surfaceAt(focus.x,focus.z,focus.y);if(sh!==null)focus.y=T.MathUtils.damp(focus.y,sh,18,dt)}
   }
   const dx=focus.x-x,dz=focus.z-z,moving=Math.hypot(dx,dz)
   if(moving&&front){front=false;skills()}
   const target=moving?Math.atan2(-dx,-dz):yaw+(laugh||front?pi:0)
   const turn=Math.atan2(Math.sin(target-heading),Math.cos(target-heading))
   if(!ride)heading+=turn*(1-Math.exp(-(air?8:14)*dt))
   if(air||landing){
    const elapsed=Math.max(dt,.001)
    flight.rise=clamp((focus.y-y)/(23*elapsed),-1,1)
    flight.speed=T.MathUtils.damp(flight.speed,air?Math.min(1.35,moving/(14*elapsed)):0,6,dt)
    flight.bank=T.MathUtils.damp(flight.bank,air&&moving?clamp(turn*2.4,-1,1):0,7,dt)
   }else flight.bank=flight.speed=flight.rise=0
   const sprint=!!(fast&&!ride&&!air&&!landing&&!laugh&&moving>.001)
   player.root.rotation.y=ride?heading+(front?pi:0):firstPerson?yaw:heading
   let steps=null
   if(!ride&&!air&&!landing&&!laugh){
    const center=stepHeight()
    const ahead=moving?stepHeight(.4):center,behind=moving?stepHeight(-.4):center,rise=ahead-behind
    // Smooth the pelvis and chase camera, never the collision position.
    const target=focus.y+(moving?.12:1)*(center-focus.y)
    bodyOffset=clamp(T.MathUtils.damp(bodyOffset+y-focus.y,target-focus.y,20,dt),-.12,.24)
    if(Math.abs(center-focus.y)>.001||Math.abs(rise)>.025||Math.abs(bodyOffset)>.015||Math.abs(focus.y-y)>.025){
     steps={rise,height:stepHeight}
    }
   }else bodyOffset=0
   if(role!==2&&!ride&&!air&&!landing){
    if(jumpY>0||jumpVy>0){
     let nextJ=jumpY+jumpVy*dt-9.5*dt*dt
     jumpVy-=19*dt
     if(jumpVy>0){
      const {ceiling}=flightLimits(focus.x,focus.z,focus.y+jumpY)
      const maxJ=Math.max(0,ceiling-focus.y)
      if(nextJ>=maxJ){nextJ=maxJ;jumpVy=0}
     }
     if(nextJ<=0&&jumpVy<=0){
      jumpY=0;jumpVy=0;landRecoil=1;skills()
     }else jumpY=nextJ
    }
    if(landRecoil>0)landRecoil=Math.max(0,landRecoil-dt*5.5)
   }else{jumpY=jumpVy=landRecoil=0}
   player.root.position.copy(focus);player.root.position.y+=.08+bodyOffset+jumpY
   const jumpState=(jumpY>.001||jumpVy>.001||landRecoil>.001)?{y:jumpY,vy:jumpVy,recoil:landRecoil}:null
   player.pose(dt,t*.001,role,moving,ride,air||landing?flight:null,laugh,sprint,firstPerson,tilt,steer,steps,jumpState)
  }else{
   const arrows=(+!!keys.ArrowUp)-(+!!keys.ArrowDown),side=(+!!keys.ArrowRight)-(+!!keys.ArrowLeft)
   const f=(forward-joy[1])*wasdScale+arrows,r=(right+joy[0])*wasdScale+side
   if(f||r||up){
    if(tour||transition)stop()
    const step=(fast?2.2:1)*dt
    const limit=arrows||side?1:wasdScale
    // Q/E can bring the eye down while the orbit distance stays large.
    const height=focus.y+(eyeOffset?.y??dist*Math.sin(tilt))
    const speed=clamp(dist*.55,24,80)
    const pan=(arrows||side?speed:Math.min(speed,4+Math.max(1.6,height)))*step/Math.max(1,Math.hypot(f,r)/limit)
    panBy((r*Math.cos(yaw)-f*Math.sin(yaw))*pan,(-f*Math.cos(yaw)-r*Math.sin(yaw))*pan)
    focus.y+=up*Math.min(Math.max(6,dist*.1375),.75+.55*Math.max(1.6,height))*step
   }
   // Keep the camera above ground even when zooming or tilting after a descent.
   focus.y=clamp(focus.y,1.6-(eyeOffset?.y??dist*Math.sin(tilt)),350)
  }
  const fov=walking&&firstPerson?96:49
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
  camera.rotation.set(-tilt,yaw,0,'YXZ');camera.position.copy(focus)
  if(!walking)camera.position.add(eyeOffset??new V(0,0,dist).applyQuaternion(camera.quaternion))
  else if(firstPerson){
   player.root.visible=true
   player.eye(role,camera.position)
  }else{
   const offset=new V(0,0,1).applyQuaternion(camera.quaternion)
   const sprintCam=!!(walking&&(keys.ShiftLeft||keys.ShiftRight)&&!ride&&!air&&!landing&&!laugh&&(keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD))
   chase=T.MathUtils.damp(chase,role===2?(laugh?3.64:4.15+.72*flight.speed+(sprintCam?.45:0)):ride?5.6:4.85+(sprintCam?.45:0),11,dt)
   let length=chase*range*(viewH()<690&&viewH()>540?1.16:1)
   camera.position.y+=bodyOffset+jumpY*.55+(role===2?1.02:1.34)
   length=clearDistance(camera.position,offset,length)
   // Retract immediately; ease back out after clearing the obstacle.
   followDistance=length<followDistance?length:T.MathUtils.damp(followDistance,length,8,dt)
   player.root.visible=followDistance>1
   camera.position.addScaledVector(offset,followDistance)
  }
  if(transition){
   let p=clamp((t-transition.at)/transition.ms,0,1),q=p*p*(3-2*p)
   transition.radius=T.MathUtils.lerp(transition.fromDist,dist,q)
   camera.position.lerp(transition.pos,1-q);camera.quaternion.slerp(transition.q,1-q)
   if(!walking)camera.position.y+=Math.sin(p*pi)*33
   if(p===1)transition=null
  }
  motionResolution(dt,t)
  board.update(clock,walking?focus:null)
  draw(clock,walking,dt,walking?focus:null)
 }
 const ray=new T.Raycaster(),pointers=new Map()
 function pick(e){
  const [vx,vy]=toViewXY(e.clientX,e.clientY)
  ray.setFromCamera({x:vx/viewW()*2-1,y:1-vy/viewH()*2},camera)
  return ray.intersectObjects([...surfaces,...buildings],false)[0]
 }
 let freeLook=false
 function lockView(){
  if(freeLook)return
  stop()
  document.activeElement?.blur()
  freeLook=true
  try{
   if(!canvas.requestPointerLock)return lockFailed()
   canvas.requestPointerLock()?.catch(lockFailed)
  }catch{lockFailed()}
 }
 function lockFailed(){
  if(!freeLook||document.pointerLockElement===canvas)return
  freeLook=false
  toast('未能锁定鼠标，请允许浏览器锁定指针后重新点击场景')
 }
 document.addEventListener('pointerlockerror',lockFailed)
 document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement!==canvas){
   freeLook=false;pointers.clear();pendingYaw=pendingTilt=0
  }else if(!freeLook)unlock()
  hints()
 })
 document.addEventListener('mousemove',e=>{
  if(!freeLook||document.pointerLockElement!==canvas||document.querySelector('dialog[open]'))return
  const dx=e.movementX,dy=e.movementY
  if(!walking&&(e.buttons&2)){
   panBy(-(dx*Math.cos(yaw)+dy*Math.sin(yaw))*dist/viewH(),(dx*Math.sin(yaw)-dy*Math.cos(yaw))*dist/viewH())
   return
  }
  if(!walking&&!eyeOffset)eyeOffset=camera.position.clone().sub(focus)
  pendingYaw-=dx*(walking?.005:.0015)
  pendingTilt+=dy*(walking?.004:-.00125)
 })
 function unlock(){
  freeLook=false
  pendingYaw=pendingTilt=0
  if(document.pointerLockElement===canvas)document.exitPointerLock()
 }
 let drag=false,lastTap=0,oldGap=0
 function zoom(scale){
  if(walking&&firstPerson)return
  if(walking){range=clamp(range*scale,.93,1.55);return}
  const next=clamp(dist*scale,12,Math.max(1100,650/camera.aspect))
  if(eyeOffset)eyeOffset.addScaledVector(camera.getWorldDirection(new V()),dist-next)
  dist=next
 }
 canvas.onwheel=e=>{stop();zoom(Math.exp(e.deltaY*.001))}
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onpointerdown=e=>{
  if(e.pointerType==='mouse'){
   if(!freeLook){
    if(e.button===0&&!e.altKey)lockView()
   }else if(document.pointerLockElement===canvas){
    if(walking&&e.button===2&&role===2)$('laugh').click()
    if(walking&&e.button===0&&primary302)interact302(primary302)
   }
   return
  }
  stop();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);drag=pointers.size>1;oldGap=0
 }
 canvas.ondblclick=e=>{
  if(walking||!freeLook||document.pointerLockElement!==canvas||e.sourceCapabilities?.firesTouchEvents)return
  const hit=pick(e)
  if(hit)visit(current,true,[hit.point.x,hit.point.z])
 }
 canvas.onpointermove=e=>{
  const p=pointers.get(e.pointerId);if(!p)return
  const [dx,dy]=toViewDelta(e.clientX-p.clientX,e.clientY-p.clientY)
  if(!drag&&Math.hypot(dx,dy)<3)return
  pointers.set(e.pointerId,e);drag=true
  if(pointers.size>1){
   const [a,b]=pointers.values(),gap=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
   if(oldGap&&gap)zoom(oldGap/gap);oldGap=gap;return
  }
  if(walking){
   yaw-=dx*.005;tilt=clamp(tilt+dy*.004,-1.25,firstPerson?1.55:1.27)
  }else if(eyeOffset){
   // Keep the eye fixed relative to the pan anchor; rotate only the view.
   if(!eyeOffset)eyeOffset=camera.position.clone().sub(focus)
   yaw-=dx*.0012
   tilt=clamp(tilt-dy*.001,-1.55,1.55)
  }else{
   yaw-=dx*.005;tilt=clamp(tilt-dy*.004,.12,1.555)
  }
 }
 canvas.onlostpointercapture=e=>{if(!document.pointerLockElement)pointers.delete(e.pointerId)}
 canvas.onpointercancel=e=>{pointers.delete(e.pointerId);unlock()}
 canvas.onpointerup=e=>{
  if(e.pointerType==='mouse')return
  pointers.delete(e.pointerId);unlock()
  if(!drag&&walking&&role===2&&e.button===2)$('laugh').click()
  if(drag||e.button!==0)return
  if(rm302&&rm302.inZone(walking?focus:camera.position)){
   const [vx,vy]=toViewXY(e.clientX,e.clientY)
   ray.setFromCamera({x:vx/viewW()*2-1,y:1-vy/viewH()*2},camera)
   const hit302=rm302.pick(ray)
   if(hit302&&rm302UI.some(u=>u.item.id===hit302&&u.near)){interact302(hit302);return}
  }
  let h=pick(e);if(!h)return
  let id=h.object.userData.id
  if(walking){if(laugh||landing)return;stepGoal={x:h.point.x,z:h.point.z,time:3};return}
  if(id&&byId[id]&&buildings.includes(h.object)&&!surfaces.includes(h.object)){go(id);return}
  if(performance.now()-lastTap<360)visit(current,true,[h.point.x,h.point.z])
  lastTap=performance.now()
 }
 const stick=$('stick')
 stick.oncontextmenu=e=>e.preventDefault()
 stick.onpointerdown=e=>{e.preventDefault();stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
 stick.onpointermove=e=>{
  if(!stick.hasPointerCapture(e.pointerId))return
  let box=stick.getBoundingClientRect()
  const [x,y]=toViewDelta(e.clientX-(box.left+box.width/2),e.clientY-(box.top+box.height/2))
  let l=Math.max(32,Math.hypot(x,y))
  joy=[x/l,y/l];stick.firstChild.style.transform='translate('+joy[0]*32+'px,'+joy[1]*32+'px)'
 }
 stick.onpointerup=stick.onpointercancel=()=>{joy=[0,0];stick.firstChild.style.transform='none'}

 const symbols=[
  ['#2764ae','M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v7'],
  ['#167562','M3 20h18M5 20V5h14v15M9 20V9h6v11'],
  ['#b7662d','M5 21V3h14v18M3 21h18M9 7h1m4 0h1M9 11h1m4 0h1M10 21v-5h4v5'],
  ['#117f88','M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3v18M5 6q8 6 0 12M19 6q-8 6 0 12'],
  ['#76539a','M3 9l9-6 9 6zM6 12v6M12 12v6M18 12v6M3 21h18'],
  ['#478145','M12 21V11M12 16C1 16 4 7 8 7a4 4 0 0 1 8 0c5 0 7 9-4 9']
 ]
 const marks=[]
 for(const [id,name,x,z] of all.slice(1)){
  const b=document.createElement('button');b.className='tag'
  const [color,d]=symbols[/GATE|U02/.test(id)?1:/DORM|STAFF|CANTEEN|U01/.test(id)?2:/TRACK|STAND|GYM|NET|B_|TENNIS/.test(id)?3:/HALL|TOWER|STATUE|YOUTH/.test(id)?4:/POND|LAKE|GARDEN|YARD|PLAZA/.test(id)?5:0]
  b.style.left=b.style.top='0'
  b.style.setProperty('--type',color)
  b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>'
  b.append(name);b.onclick=()=>go(id);$('marks').append(b)
  const h=/TEACH|DORM|INFO|STAFF/.test(id)?24:/GATE|LAKE|POND|YARD|NET|TRACK|FLAG|STATUE|GARDEN|PLAZA|TENNIS|B_|U02/.test(id)?6:18
  marks.push({b,id,v:new V(x,h,z),half:24+name.length*6})
 }
 function tag(){
  const w=viewW(),h=viewH(),rects=[]
  for(const {b,id,v,half} of marks){
   if(!labels||walking||transition||dist>290&&!['GYM','GATE','TRACK','INFO','TEACH_W2','HALL','DORM_02','B_N','EAST_GATE'].includes(id))continue
   if(dist<290&&focus.distanceTo(v)>dist*.65)continue
   const p=v.clone().project(camera),x=(p.x+1)*w/2,y=(1-p.y)*h/2-12
   if(Math.abs(p.z)>1||x<half||x>w-half-(w<=850&&y<294?65:0)||y<105||y>h-120||x>w-190&&y>h-200)continue
   if(rects.some(([a,b,r])=>Math.abs(a-x)<half+r&&Math.abs(b-y)<51))continue
   rects.push([x,y,half,b])
   b.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-100%)'
   b.classList.toggle('sel',current===id)
  }
  for(const {b} of marks)b.style.display=rects.some(r=>r[3]===b)?'flex':'none'
 }
 const chart=document.createElement('canvas');chart.width=1120;chart.height=1100
 const ctx=chart.getContext('2d')
 ctx.scale(2,2);ctx.translate(280,170)
 const mapColors={spring:['#dbe6d8','#b3cf9e','#79b883'],autumn:['#f0e7d7','#e1c78e','#cb9e52'],winter:['#e1ebf1','#f6fbff','#c5d7e6']}
 let mapBase
 function paintMap(season){
  const [base,lawn,field]=mapColors[season]||mapColors.spring
  mapBase=base
  ctx.fillStyle=base;ctx.fillRect(-280,-170,560,550)
  function line(points,color,w=0){
   ctx.beginPath();for(let p of points)ctx.lineTo(...p)
   if(w){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke()}else{ctx.fillStyle=color;ctx.fill()}
  }
  line(plan.boundary,lawn)
  line([[-200,344],[260,344]],'#fffbed',20)
  for(const p of plan.paths)line(p,'#fffef1',5)
  for(const [k,p] of plan.blocks)line(p,k==='TRACK'?'#d28460':k.startsWith('PLAZA')?'#f4edda':/B_|TENNIS/.test(k)?'#84bcb7':'#bb866d')
  ctx.fillStyle=field;ctx.beginPath();ctx.roundRect(-143,55,87,160,35);ctx.fill()
  line(plan.river,'#4896b3')
 }
 const map=$('map'),radar=$('radar'),dots=[]
 function chartDraw(full){
  const c=(full?map:radar).getContext('2d')
  c.save()
  if(!full){const q=walking?1.3:.31;c.translate(180,180);c.scale(q,q);c.translate(-2*(focus.x+280),-2*(focus.z+170))}
  c.fillStyle=mapBase;c.fillRect(-700,-700,2600,2600);c.drawImage(chart,0,0)
  if(full){
   dots.length=0;c.font='bold 21px Microsoft Yahei';c.textAlign='center';c.textBaseline='middle'
   for(const [id,n,x,z] of all.slice(1)){
    if(['FLAG','TOWER','STAND','NET','YARD'].includes(id))continue
    const label=n.replace(/第(.)教学楼国际部/,'国际部 $1').replace(/第.教学楼/,'').replace('小卖铺等商店','商店')
    let u=(x+280)*2,v=(z+170)*2,w=c.measureText(label).width+18
    if(id==='POND')u-=25
    if(id==='U01')u+=24
    c.fillStyle=id===current?'#146451':'#fffdf2';c.beginPath();c.roundRect(u-w/2,v-17,w,34,9);c.fill()
    c.fillStyle=id===current?'white':'#234b43';c.fillText(label,u,v)
    dots.push([u,v,w,id])
   }
  }
  c.translate(2*(focus.x+280),2*(focus.z+170));c.rotate(-yaw)
  if(!full&&!walking)c.scale(2.4,2.4)
  c.beginPath();c.moveTo(0,-18);c.lineTo(12,13);c.lineTo(0,8);c.lineTo(-12,13);c.closePath();c.fillStyle='#146ee3';c.fill();c.strokeStyle='white';c.lineWidth=3;c.stroke();c.restore()
 }
 map.onclick=e=>{
  const r=map.getBoundingClientRect(),sim=isSimLand()
  const mw=sim?r.height:r.width,mh=sim?r.width:r.height
  const scale=Math.min(mw/1120,mh/1100)
  const [ox,oy]=toViewDelta(e.clientX-(r.left+r.width/2),e.clientY-(r.top+r.height/2))
  const x=ox/scale+560,y=oy/scale+550
  const hit=dots.find(([u,v,w])=>Math.abs(u-x)<w/2&&Math.abs(v-y)<18)
  if(hit)go(hit[3]);else{
   $('atlas').close();stop();const pos=nearest(x/2-280,y/2-170)
   if(walking)visit(current,true,pos);else{eyeOffset=null;focus.set(pos[0],2,pos[1]);dist=100}
  }
 }
 function go302(){
  stop();$('atlas').close()
  const room=plan.classrooms.find(([id,floor,num])=>id==='TEACH_W2'&&floor===3&&num===2)
  const x=room[8],z=1.65-room[9]
  visit(room[0],true,[x,z],false)
  focus.set(x,room[7],z);yaw=0;tilt=-.05;heading=0
  toast('已到达三教302 · 高三9班')
 }
 function enterHall(){
  stop();$('atlas').close()
  visit('HALL',true,[172,263],false)
  focus.set(172,3.4,263);yaw=heading=.87
  toast('已进入阶梯教室 · 若士楼')
 }
 function enterVenue(id){
  stop();$('atlas').close()
  const gym=id==='GYM'
  visit(id,true,gym?[-89,11]:[1,9],false)
  yaw=heading=gym?pi+.24:0
  tilt=.055
  toast(gym?'已进入风雨操场':'已进入食堂 · 一层')
 }
 const board=alumniBoard(scene)
 const besideBoard=()=>walking&&!air&&board.near(focus)
 $('boardPrompt').onclick=()=>{
  if(!besideBoard())return
  unlock();keys={};releasePad();stick.onpointercancel();stepGoal=null
  board.open()
 }
 function toBoard(){
  stop();$('atlas').close()
  visit('GARDEN',true,[96.8,295.9],false)
  yaw=heading=0;tilt=.06
 }
 const mapPlaces=[
  {name:'高三9班 · 三教302',keywords:'高三 9 班 三教 302',enter:go302},
  {name:'毕业留言板 · 南门',goTo:toBoard},
  ...all.map(([id,name])=>id==='HALL'?{id,name:name+' · 若士楼',enter:enterHall}:
    {id,name,enter:['GYM','CANTEEN'].includes(id)?()=>enterVenue(id):null})
 ]
 let enterableOnly=false
 function filterPlaces(only){
  enterableOnly=only
  $('allPlaces').setAttribute('aria-pressed',String(!only))
  $('enterablePlaces').setAttribute('aria-pressed',String(only))
  list()
 }
 function list(){
  const res=$('results'),query=$('query').value.replace(/\s/g,'')
  const places=mapPlaces.filter(({name,keywords='',enter})=>
   (!enterableOnly||enter)&&(name+keywords).replace(/\s/g,'').includes(query))
  res.replaceChildren()
  $('resultCount').textContent=places.length+' 个地点'
  for(const {id,name,enter,goTo} of places){
   const row=document.createElement('button'),label=document.createElement('span'),detail=document.createElement('small')
   label.textContent=name
   detail.textContent=enter?'可进入　›':'›'
   row.append(label,detail)
   row.classList.toggle('active',id===current)
   row.onclick=enter||goTo||(()=>id==='ALL'?$('home').click():go(id))
   res.append(row)
  }
  if(!places.length)res.textContent='未找到地点'
 }
 const rm302=classrooms?.room302||null,rm302UI=[]
 let primary302=null
 function interact302(id){
  if($('roomBar').hidden||!rm302UI.some(u=>u.item.id===id&&!u.btn.hidden))return
  const r=rm302.toggle(id,focus)
  if(r.msg)toast(r.msg)
  sync302Buttons()
 }
 function sync302Buttons(){
  for(const u of rm302UI){
   const on=u.item.getState()
   u.btn.classList.toggle('active',on)
   u.btn.title=u.item.label()
   u.label.textContent='E · '+u.item.label()
  }
 }
 if(rm302){
  for(const item of rm302.items){
   const btn=document.createElement('button')
   btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+(icons[item.id]||icons.board)+'"/></svg>'+item.name
   btn.onclick=()=>interact302(item.id)
   $('roomBar').append(btn)
   const dot=document.createElement('button'),label=document.createElement('span')
   dot.className='hotspot primary';dot.hidden=true;dot.append(label);dot.onclick=()=>interact302(item.id)
   $('targets').append(dot)
   rm302UI.push({item,btn,dot,label})
  }
  sync302Buttons()
 }
 function update302UI(){
  if(!rm302)return
  const pos=walking?focus:camera.position
  const active=!$('ui').hidden&&rm302.inZone(pos)
  if(!active&&!$('ui').classList.contains('in-302'))return
  $('ui').classList.toggle('in-302',active)
  const inside=active&&rm302.inRoom(pos),tmp=new V()
  let best=null,bestScore=Infinity,bx,by,hasButtons=false
  for(const u of rm302UI){
   const {id,anchor}=u.item
   const d=Math.hypot(anchor.x-pos.x,anchor.z-pos.z)
   u.near=active&&d<=2.1&&(inside||id==='frontDoor'||id==='backDoor')
   const show=inside||u.near
   if(u.btn.hidden===show)u.btn.hidden=!show
   hasButtons||=show
   if(!u.near)continue
   tmp.copy(anchor).project(camera)
   const w=viewW(),h=viewH()
   const x=(tmp.x+1)*w/2,y=(1-tmp.y)*h/2
   if(tmp.z<=-1||tmp.z>=1||x<24||x>w-24||y<40||y>h-100)continue
   const score=Math.hypot(tmp.x,tmp.y)+d*.18
   if(score<bestScore){best=u;bestScore=score;bx=x;by=y}
  }
  if($('roomBar').hidden===hasButtons)$('roomBar').hidden=!hasButtons
  if(primary302!==(best?.item.id||null)){
   primary302=best?.item.id||null
   $('targets').hidden=!best
   for(const u of rm302UI)u.dot.hidden=u!==best
  }
  if(best){
   best.dot.style.left=Math.round(bx)+'px';best.dot.style.top=Math.round(by)+'px'
   best.dot.classList.toggle('flip',bx>viewW()-160)
  }
 }
 $('query').oninput=list
 $('allPlaces').onclick=()=>filterPlaces(false)
 $('enterablePlaces').onclick=()=>filterPlaces(true)
 $('mini').onclick=$('search').onclick=()=>{unlock();stop();$('query').value='';filterPlaces(false);chartDraw(true);$('atlas').showModal()}
 $('help').onclick=()=>{unlock();stop();$('guide').showModal()}
 document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.parentElement.close())
 $('prev').onclick=()=>change(-1);$('next').onclick=()=>change(1)
 const picker=$('picker'),choices=$('chooseRole').elements.character
 $('walk').onclick=()=>{
  unlock();keys={};stick.onpointercancel()
  choices[role].checked=true
  $('origin').querySelector('b').textContent=walking?'当前位置':'出发地点 · '+(current==='ALL'?'南门':byId[current][1])
  $('depart').querySelector('span').textContent=walking?'继续漫游':'开始漫游'
  picker.showModal()
  choices[role].focus({preventScroll:true})
 }
 $('chooseRole').onsubmit=e=>{
  e.preventDefault()
  picker.close()
  stop()
  switchRole(roles.indexOf(choices.value))
  if(!walking)visit(current,true)
  toast(matchMedia('(pointer:fine)').matches?'左键点击场景环顾 · Alt 释放鼠标':'左手摇杆移动 · 右手滑动转向')
 }
 $('fly').onclick=()=>{stop();visit(current)}
 $('home').onclick=()=>{stop();$('atlas').close();visit('ALL')}
 $('tour').onclick=()=>{if(tour){stop();return}paused=false;tour=true;travel=0;visit('GATE');toast('自动巡游中 · 拖动退出')}
 const seasons=$('seasonMenu'),seasonButton=$('seasons')
 let season='spring',uniform='auto'
 const defaults={spring:'summer',summer:'summer',autumn:'autumn',winter:'winter'}
 let lastSeason,lastUniform
 function applySeason(){
  if(lastSeason!==season){
   setSeason(season)
   paintMap(season)
   chartDraw(false)
   lastSeason=season
  }
  const choice=uniform==='auto'?defaults[season]:uniform
  if(lastUniform!==choice)wardrobe.forEach(change=>change(choice))
  lastUniform=choice
  for(const b of seasons.querySelectorAll('button')){
   b.setAttribute('aria-pressed',String(b.dataset.season===season||b.dataset.uniform===uniform))
  }
  $('seasonName').textContent=seasons.querySelector('[data-season="'+season+'"]').textContent+'季'
  $('uniformName').textContent=seasons.querySelector('[data-uniform="'+choice+'"]').textContent
 }
 function showSeasons(open){
  seasons.hidden=!open
  seasonButton.setAttribute('aria-expanded',String(open))
 }
 seasonButton.onclick=()=>{
  if(!$('scheduleMenu').hidden)$('scheduleToggle').click()
  showSeasons(seasons.hidden)
 }
 seasons.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.season)season=b.dataset.season
  if(b.dataset.uniform)uniform=b.dataset.uniform
  applySeason()
 }
 document.addEventListener('pointerdown',e=>{
  if(!seasons.hidden&&!seasons.contains(e.target)&&!seasonButton.contains(e.target))showSeasons(false)
 })
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'||e.code==='KeyH')showSeasons(false)
 })
 applySeason()
 campusClock(i=>{if(night!==i){night=i;light(i)}},toast)
 $('light').onclick=()=>{night=(night+1)%3;light(night);toast(['晴昼','落日','夜色'][night])}
 $('tags').onclick=()=>{labels=!labels;$('tags').classList.toggle('active',labels);toast(labels?'显示地标':'隐藏地标')}
 $('photo').onclick=()=>{
  if(renderer.getPixelRatio()!==fullRatio)renderer.setPixelRatio(fullRatio)
  draw(clock,walking,.016,walking?focus:null);const link=document.createElement('a');link.href=canvas.toDataURL();link.download='临川一中-'+byId[current][1]+'.png';link.click()
 }
 function syncOrientUI(){
  const on=forceLand||(isCoarse()&&innerWidth>innerHeight)
  $('rotate').classList.toggle('active',on)
  const title=forceLand?'退出横屏':'切换横屏'
  $('rotate').title=title
  $('rotate').setAttribute('aria-label',title)
 }
 function syncFullUI(){
  const on=!!(fsEl()||pseudoFull)
  document.body.classList.toggle('pseudo-full',pseudoFull&&!fsEl())
  $('full').classList.toggle('active',on)
  const title=on?'退出全屏':'全屏'
  $('full').title=title
  $('full').setAttribute('aria-label',title)
  $('full').querySelector('path').setAttribute('d',icons[on?'unfull':'full'])
  resize();syncOrientUI()
 }
 $('rotate').onclick=async()=>{
  releasePad()
  if(forceLand){
   forceLand=false
   try{screen.orientation?.unlock?.()}catch{}
   resize();syncOrientUI();toast('已恢复竖屏')
   return
  }
  if(innerWidth>innerHeight){
   try{
    if(screen.orientation?.lock)await screen.orientation.lock('portrait')
    else toast('当前已是横屏，可点击全屏按钮全屏浏览')
   }catch{toast('当前已是横屏，可点击全屏按钮全屏浏览')}
   return
  }
  forceLand=true
  if(fsEl()&&screen.orientation?.lock){
   try{await screen.orientation.lock('landscape')}catch{}
  }
  resize();syncOrientUI();toast('已切换横屏 · 可点击全屏按钮全屏')
 }
 $('full').hidden=!isCoarse()&&!canNativeFs()
 $('full').onclick=async()=>{
  if(fsEl()){
   const exit=document.exitFullscreen||document.webkitExitFullscreen
   if(exit)return exit.call(document)
  }
  if(pseudoFull){
   pseudoFull=false;syncFullUI();toast('已退出全屏');return
  }
  if(canNativeFs()){
   try{
    const req=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen
    await req.call(document.documentElement)
    if(forceLand&&screen.orientation?.lock){
     try{await screen.orientation.lock('landscape')}catch{}
    }
    return
   }catch{}
  }
  pseudoFull=true;syncFullUI();toast('已开启沉浸全屏 · 再次点击退出')
 }
 const onFsChange=()=>{
  if(!fsEl()&&!forceLand&&screen.orientation?.unlock&&isCoarse())try{screen.orientation.unlock()}catch{}
  syncFullUI()
 }
 document.addEventListener('fullscreenchange',onFsChange)
 document.addEventListener('webkitfullscreenchange',onFsChange)
 syncOrientUI()
 window.onkeydown=e=>{
  if(e.key==='Alt'){
   if(document.pointerLockElement===canvas||freeLook){e.preventDefault();unlock()}
   return
  }
  if(e.target.matches?.('input[type=range]')&&e.code.startsWith('Arrow'))return
  const digit=/^Digit[123]$/.test(e.code)?Number(e.code.at(-1))-1:-1
  if(picker.open){
   if(digit>=0){
    const choice=choices[digit]
    choice.checked=true;choice.focus()
   }
   return
  }
  if(document.querySelector('dialog[open]')){
   if(e.code==='KeyM'&&e.target.tagName!=='INPUT')$('atlas').close()
   return
  }
  if(walking){
   if(e.code==='Escape')unlock()
   if(digit>=0){if(!e.repeat)switchRole(digit);return}
   if(e.code==='KeyE'&&besideBoard()&&!e.repeat){e.preventDefault();$('boardPrompt').click();return}
   if(e.code==='KeyE'&&!air&&primary302&&!e.repeat){e.preventDefault();interact302(primary302);return}
   const id={KeyV:'viewMode',KeyC:'front',KeyX:'ride',KeyL:'laugh',Space:role===2?'soar':'jump'}[e.code]
   if(id){e.preventDefault();if(!e.repeat)$(id).click();return}
  }
  keys[e.code]=true
  if(e.repeat)return
  const actions={KeyT:()=>$('fold').click(),KeyF:()=>$(walking?'fly':'walk').click(),KeyM:()=>$('mini').click(),KeyR:()=>go(current),KeyK:()=>$('photo').click(),
   KeyH:()=>{releasePad();$('ui').hidden=!$('ui').hidden},KeyP:()=>{paused=!paused;toast(paused?'暂停动态':'恢复动态')},
   KeyB:()=>{for(let m of new Set(buildings.map(o=>o.material)))m.wireframe=!m.wireframe},Escape:()=>{stop();$('ui').hidden=false}}
  actions[e.code]?.()
 }
 window.onkeyup=e=>keys[e.code]=false
 window.onblur=()=>{releasePad();pendingYaw=pendingTilt=0;keys={};pointers.clear();unlock();stick.onpointercancel()}
 const params=new URLSearchParams(location.search)
 visit(byId[params.get('spot')]?params.get('spot'):'ALL',params.has('walk'),null,false)
 let last=performance.now(),prevDraw=0,markerKey=''
 const lastView=new T.Matrix4()
 function loop(t){
  const dt=clamp((t-last)/1000,0,.08);last=t
  if(picker.open||$('alumni').open){requestAnimationFrame(loop);return}
  update(dt,t)
  $('boardPrompt').hidden=!besideBoard()
  update302UI()
  if(pendingYaw||pendingTilt||t-prevDraw>42||!prevDraw){
   const key=[current,walking,labels,!!transition,viewW(),viewH(),isSimLand(),$('ui').hidden].join('|')
   if(key!==markerKey||!lastView.equals(camera.matrixWorld)){
    tag();chartDraw(false);markerKey=key;lastView.copy(camera.matrixWorld)
   }
   prevDraw=t
  }
  requestAnimationFrame(loop)
 }
 loop(last);$('load').remove()
 if(window.__campusUrl&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
 if(params.has('map'))$('search').click()
}
start().catch(e=>{console.error(e);$('load').textContent='加载失败，请使用支持 WebGL 2 的浏览器并开启硬件加速。'})
