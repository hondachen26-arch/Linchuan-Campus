import * as T from 'three'

export function alumniBoard(scene){
 const $=id=>document.getElementById(id)
 const dialog=$('alumni'),form=$('letter'),fields=form.elements
 const offline=location.protocol==='file:',storage='linchuan-alumni-v1'
 const boards=[96.8,111.2]
 const c=document.createElement('canvas')
 c.width=1024;c.height=430
 const ctx=c.getContext('2d')
 ctx.fillStyle='#fff9e9';ctx.fillRect(0,0,1024,430)
 ctx.strokeStyle='#ab4937';ctx.lineWidth=4;ctx.strokeRect(15,15,994,400)
 ctx.textAlign='center';ctx.fillStyle='#a23c32';ctx.font='34px Microsoft YaHei'
 ctx.fillText('临 川 一 中    ·    上 顿 渡 校 区',512,95)
 ctx.fillStyle='#16493e';ctx.font='bold 106px STKaiti,KaiTi,serif'
 ctx.fillText('毕业留言板',512,246)
 ctx.font='38px Microsoft YaHei';ctx.fillText('写给青春，也写给多年后的你',512,345)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 const face=new T.PlaneGeometry(3.46,1.45),ink=new T.MeshBasicMaterial({map})
 const halo=document.createElement('canvas')
 halo.width=halo.height=256
 const brush=halo.getContext('2d'),glow=brush.createRadialGradient(128,128,0,128,128,128)
 for(const [r,color] of [[0,'#15c59608'],[.6,'#12c29730'],[.76,'#00a88688'],[.81,'#00776d'],[.85,'#00776d'],[.86,'#fffad1'],[.91,'#fffad1'],[.92,'#008775'],[.97,'#008775'],[1,'#00c9a000']])glow.addColorStop(r,color)
 brush.fillStyle=glow;brush.fillRect(0,0,256,256)
 const texture=new T.CanvasTexture(halo);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8
 const base=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false})
 const ripple=new T.MeshBasicMaterial({color:0x00bd99,transparent:true,depthWrite:false,toneMapped:false})
 const disk=new T.PlaneGeometry(2.12,2.12),ring=new T.RingGeometry(.963,1,80),waves=[]
 const outline=new T.Shape()
 outline.moveTo(0,-.32)
 for(const [x,y] of [[.28,-.02],[.1,-.02],[.1,.29],[-.1,.29],[-.1,-.02],[-.28,-.02]])outline.lineTo(x,y)
 outline.closePath()
 const arrowGeo=new T.ExtrudeGeometry(outline,{depth:.1,bevelSize:.025,bevelThickness:.025,bevelSegments:2}).center()
 const aura=document.createElement('canvas')
 aura.width=aura.height=128
 const light=aura.getContext('2d'),fade=light.createRadialGradient(64,64,0,64,64,64)
 fade.addColorStop(0,'#fff6a6');fade.addColorStop(.45,'#ffcd4299');fade.addColorStop(1,'#ffad1600')
 light.fillStyle=fade;light.fillRect(0,0,128,128)
 const shine=new T.CanvasTexture(aura);shine.colorSpace=T.SRGBColorSpace
 const arrows=[]
 for(const x of boards){
  const panel=new T.Mesh(face,ink)
  panel.position.set(x,1.575,293.57);scene.add(panel)
  const marker=new T.Mesh(disk,base),wave=new T.Mesh(ring,ripple)
  marker.rotation.x=wave.rotation.x=-Math.PI/2
  marker.position.set(x,.057,295.15);wave.position.copy(marker.position)
  scene.add(marker,wave);waves.push(wave)
  const arrow=new T.Mesh(arrowGeo,[0xfffbc5,0xf29b19].map(color=>new T.MeshBasicMaterial({color,transparent:true,toneMapped:false})))
  const glow=new T.Sprite(new T.SpriteMaterial({map:shine,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
  glow.scale.setScalar(1.4)
  arrow.add(glow);arrow.position.copy(marker.position);scene.add(arrow)
  arrows.push(arrow)
 }
 $('scope').textContent=offline?'离线版 · 留言仅保存在此浏览器，不会自动公开。':'公开留言 · 所有访客均可查看届数、班级、班主任、署名和留言。'
 if(offline)$('publish').textContent='保存到本机'
 let year,offset,revision=0
 function show(id,title){
  revision++
  for(const section of ['years','letter','letters'])$(section).hidden=section!==id
  $('browse').hidden=$('mine').hidden=id==='letters'
  $('letterStatus').textContent=''
  $('alumniTitle').textContent=title
  dialog.scrollTop=0
 }
 function choose(){show('years','你是哪一届毕业生？')}
 for(let i=10;i<=27;i++){
  const b=document.createElement('button')
  b.textContent=i+'届'
  b.onclick=()=>{year=i;show('letter',i+'届 · 写下你的留言')}
  $('years').append(b)
 }
 fields.anon.onchange=()=>{
  fields.author.disabled=fields.anon.checked
  if(fields.anon.checked)fields.author.value=''
 }
 $('backYear').onclick=$('compose').onclick=choose
 function randomToken(){
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
 }
 function local(){
  const rows=JSON.parse(localStorage.getItem(storage)||'[]')
  if(rows.some(r=>!r.id)){
   for(const row of rows)row.id||=randomToken()
   localStorage.setItem(storage,JSON.stringify(rows))
  }
  return rows
 }
 let mine=false
 async function request(action,data){
  if(offline){
   const rows=local()
   if(action==='write'){
    if(rows.length>=3)throw Error('limit')
    rows.unshift({...data,id:randomToken(),date:new Date().toLocaleDateString('zh-CN')})
   }else if(action==='delete'){
    const i=rows.findIndex(row=>row.id===data.id)
    if(i<0)throw Error()
    rows.splice(i,1)
   }else return rows.slice(data.offset,data.offset+21).map(row=>({...row,mine:true}))
   localStorage.setItem(storage,JSON.stringify(rows))
   return
  }
  const key=storage+'-owner'
  if(!localStorage.getItem(key))localStorage.setItem(key,randomToken())
  const cloud=typeof campusApi!=='undefined'
  const headers={'Content-Type':'application/json'}
  if(cloud)headers.apikey=campusApi.key
  const res=await fetch(cloud?campusApi.url:'/api/messages',{
   method:'POST',headers,signal:AbortSignal.timeout(15000),cache:'no-store',
   body:JSON.stringify({p_token:localStorage.getItem(key),p_action:action,p_data:data})
  })
  if(res.status===409)throw Error('limit')
  if(!res.ok)throw Error()
  return res.json()
 }
 const reading=$('reading'),list=$('messages'),actions=$('letters').querySelector('footer')
 function showList(){
  reading.hidden=true
  list.hidden=actions.hidden=false
  $('alumniTitle').textContent=mine?'我的留言':'毕业留言墙'
 }
 function append(item){
  const envelope=document.createElement('button')
  envelope.className='envelope'
  envelope.title='点击拆阅'
  const label=document.createElement('span')
  label.textContent=item.year+'届 · '+item.group
  envelope.append(label)
  envelope.onclick=()=>{
   const article=reading.querySelector('article')
   article.replaceChildren()
   for(const [tag,text] of [['p',item.message],['strong',item.author||'匿名'],['small','班主任 '+item.teacher+'　·　'+item.date]]){
    const el=document.createElement(tag);el.textContent=text;article.append(el)
   }
   $('alumniTitle').textContent=label.textContent
   list.hidden=actions.hidden=true
   reading.hidden=false
   const remove=$('deleteLetter')
   remove.hidden=!item.mine
   remove.onclick=async()=>{
    if(!item.mine||!confirm('确定删除这条留言吗？删除后无法恢复。'))return
    remove.disabled=true
    const token=revision
    try{
     await request('delete',{id:item.id})
     if(token===revision)await browse()
    }catch{
     if(token===revision)$('letterStatus').textContent='删除失败，请重新打开留言墙查看。'
    }finally{remove.disabled=false}
   }
   article.scrollTop=0;article.focus()
   $('returnLetters').onclick=()=>{showList();envelope.focus({preventScroll:true})}
  }
  list.append(envelope)
 }
 async function browse(more=false){
  if(!more){
   showList()
   $('switchLetters').textContent=mine?'全部留言':'我的留言'
   show('letters',mine?'我的留言':'毕业留言墙');offset=0;list.replaceChildren();list.scrollTop=0
  }
  const token=revision
  $('older').hidden=true
  $('letterStatus').textContent='读取中…'
  try{
   const rows=await request(mine?'mine':'list',{offset})
   if(token!==revision)return
   rows.slice(0,20).forEach(append)
   offset+=Math.min(20,rows.length)
   $('older').hidden=rows.length<=20
   $('letterStatus').textContent=mine?'本浏览器已保留 '+offset+' 条，最多 3 条。':offset?'':'还没有留言，来写第一封吧。'
  }catch{
   if(token===revision){
    $('older').hidden=false
    $('letterStatus').textContent='暂时无法读取留言，请稍后重试。'
   }
  }
 }
 $('browse').onclick=()=>{mine=false;browse()}
 $('mine').onclick=()=>{mine=true;browse()}
 $('switchLetters').onclick=()=>{mine=!mine;browse()}
 $('older').onclick=()=>browse(true)
 form.onsubmit=async e=>{
  e.preventDefault()
  const entry={year}
  for(const key of ['group','teacher','author','message']){
   const input=fields[key]
   if(input.disabled)continue
   entry[key]=input.value.trim()
   if(!entry[key]){input.focus();$('letterStatus').textContent='请填写完整，不能只输入空格。';return}
  }
  $('publish').disabled=true
  const token=revision
  try{
   await request('write',entry)
   mine=false
   if(token!==revision)return
   form.reset();fields.author.disabled=false
   await browse()
  }catch(error){
   if(token===revision)$('letterStatus').textContent=error.message==='limit'?'已满 3 条。请在「我的留言」中打开并删除一封旧信，再提交。':'未能确认保存，请检查留言墙后再试。'
  }finally{$('publish').disabled=false}
 }
 return {
  update(clock,player){
   const phase=clock/2.6%1
   ripple.opacity=.8*(1-phase)
   for(const wave of waves)wave.scale.setScalar(1.03+.57*phase)
   const bob=Math.sin(clock*3)
   for(const arrow of arrows){
    const {x,z}=arrow.position
    const alpha=player?T.MathUtils.smoothstep(Math.hypot(player.x-x,player.z-z),.92,1.65):1
    arrow.visible=alpha>0
    arrow.position.y=.63+.085*bob
    for(const mat of arrow.material)mat.opacity=alpha
    arrow.children[0].material.opacity=alpha*(.84-.15*bob)
   }
  },
  near:p=>p.y<1&&p.z>293.45&&p.z<296.8&&boards.some(x=>Math.abs(x-p.x)<2.2),
  open(){choose();dialog.showModal()}
 }
}
