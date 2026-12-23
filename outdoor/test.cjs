const {chromium}=require("playwright-core"),{pathToFileURL}=require("url"),assert=require('node:assert')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
 try{
 const page=await browser.newPage({hasTouch:!process.argv.includes('--look'),viewport:{width:1220,height:760}})
 await page.context().setOffline(true)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,350))})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,480))}})
 const dir='../build/outdoor/'
 if(process.argv.includes('--look')||process.argv.includes('--controls')||process.argv.includes('--stairs')||process.argv.includes('--bike')||process.argv.includes('--roof')||process.argv.includes('--wall'))await page.addInitScript(()=>{
  const gl=WebGL2RenderingContext.prototype,loc=gl.getUniformLocation,set=gl.uniform3f
  const eyes=new WeakSet()
  gl.getUniformLocation=function(program,name){
   const u=loc.call(this,program,name)
   if(u&&name==='cameraPosition')eyes.add(u)
   return u
  }
  gl.uniform3f=function(u,x,y,z){
   if(eyes.has(u))window.eye=[x,y,z]
   return set.call(this,u,x,y,z)
  }
  // Read the center and heading drawn by the minimap without changing the viewer.
  const ctx=CanvasRenderingContext2D.prototype,translate=ctx.translate,rotate=ctx.rotate
  ctx.translate=function(x,y){
   if(this.canvas.id==='radar')window.center=[x/2,y/2]
   return translate.call(this,x,y)
  }
  ctx.rotate=function(a){
   if(this.canvas.id==='radar'){window.angle=a;window.turnSamples?.push(a)}
   return rotate.call(this,a)
  }
 })
 if(process.argv.includes('--perf'))await page.addInitScript(()=>{
  const proto=WebGL2RenderingContext.prototype
  let calls=0,tris=0
  for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
   const draw=proto[name]
   proto[name]=function(...args){
    calls++
    if(args[0]===4)tris+=args[name.includes('Arrays')?2:1]/3*(name.endsWith('Instanced')?args.at(-1):1)
    return draw.apply(this,args)
   }
  }
  window.sample=()=>new Promise(resolve=>{
   let last,rows=[]
   function sample(t){
    if(last&&calls)rows.push([t-last,calls,tris])
    calls=tris=0;last=t
    if(rows.length<16)requestAnimationFrame(sample)
    else resolve([0,1,2].map(k=>Math.round(rows.slice(4).map(r=>r[k]).sort((a,b)=>a-b)[6])))
   }
   requestAnimationFrame(sample)
  })
 })
 await page.goto(pathToFileURL(dir+'漫游临川一中.html').href,{timeout:90000})
 await page.waitForSelector('#load',{state:'detached',timeout:60000})
 async function shot(k){await page.waitForTimeout(2000);await page.screenshot({path:dir+k+'.jpg',quality:87,timeout:60000});console.log(k)}
 if(process.argv.includes('--look')){
  assert.equal(await page.locator('#ui').evaluate(el=>getComputedStyle(el).backgroundImage),'none')
  const mini=await page.locator('#mini').boundingBox()
  assert.equal(mini.width,mini.height)
  assert.equal(await page.locator('#mini').evaluate(el=>getComputedStyle(el).borderRadius),'50%')
  await page.click('#mini');await page.waitForSelector('#atlas[open]')
  await page.click('#atlas .close')
  assert(await page.isVisible('#moveHint')&&await page.locator('#controls button:visible').count()===0)
  assert((await page.innerText('#moveHint')).includes('Q 下降'))
  await page.keyboard.press('t');assert(await page.isHidden('#hints'))
  await page.keyboard.press('t');assert(await page.isVisible('#hints'))
  assert((await page.locator('#mode').boundingBox()).y<70)
  await page.click('#walk');await page.click('#depart')
  await page.waitForTimeout(1200)
  const state=()=>page.evaluate(()=>[!!document.pointerLockElement,window.angle,matchMedia('(any-pointer:fine)').matches])
  assert(!(await state())[0])
  await page.click('#scheduleToggle')
  await page.click('[data-rate="20"]')
  const ground=await page.evaluate(()=>window.eye[1])
  await page.keyboard.press('Space')
  await page.waitForFunction(y=>window.eye[1]>y+.12,ground,{timeout:5000})
  await page.waitForFunction(()=>!document.querySelector('#jump').classList.contains('active'))
  await page.mouse.click(768,380)
  await page.waitForFunction(()=>document.pointerLockElement!==null)
  const start=await state();console.log('start',start)
  await page.mouse.move(830,380,{steps:4})
  await page.waitForTimeout(600)
  const turned=await state();console.log('turned',turned)
  // The radar draws -yaw, so moving right increases its angle.
  assert(start[0]&&Math.abs(turned[1]-start[1]-62*.005)<.015,'62 px of mouse movement should turn about 0.31 radians')
  await page.mouse.down();await page.mouse.up()
  assert((await state())[0])
  await page.keyboard.press('Alt')
  await page.waitForFunction(()=>!document.pointerLockElement)
  const released=await state()
  await page.mouse.move(610,380,{steps:4})
  await page.waitForTimeout(400)
  assert.equal((await state())[1],released[1])
  await page.mouse.click(610,380)
  await page.waitForFunction(()=>document.pointerLockElement!==null)
  await page.keyboard.press('m');await page.waitForSelector('#atlas[open]')
  assert(!(await state())[0])
  await page.keyboard.press('Escape')
  await page.mouse.click(610,380);await page.waitForFunction(()=>document.pointerLockElement!==null)
  await page.keyboard.press('v');await page.keyboard.press('f')
  await page.waitForFunction(()=>!document.pointerLockElement)
  await page.click('#search')
  await page.click('#enterablePlaces')
  assert.deepStrictEqual((await page.locator('#results button > span').allTextContents()).sort(),
   ['高三9班 · 三教302','阶梯教室 · 若士楼','风雨操场','食堂'].sort())
  for(const [name,x,z,dir] of [['风雨操场',-89,11,1],['食堂',1,9,-1]]){
   await page.locator('#results button').filter({hasText:name}).click()
   await page.waitForFunction(([x,z])=>Math.abs(window.center[0]-280-x)<.1&&Math.abs(window.center[1]-170-z)<.1,[x,z])
   await page.keyboard.down('w')
   try{await page.waitForFunction(([z,dir])=>(window.center[1]-170-z)*dir>2,[z,dir],{timeout:8000})}
   finally{await page.keyboard.up('w')}
   await page.click('#mini');await page.click('#enterablePlaces')
  }
  await page.click('#allPlaces')
  await page.fill('#query','教学楼')
  const names=await page.locator('#results button').allTextContents()
  assert.deepStrictEqual(names.slice(0,4).map(n=>n[1]),['四','三','二','一'])
  await page.fill('#query','302')
  await page.click('#results button')
  await page.waitForSelector('#ui.in-302')
  const pos=await page.evaluate(()=>window.center)
  assert(Math.abs(pos[1]-330.1)<1)
  await page.keyboard.down('w')
  try{
   await page.waitForFunction(()=>document.querySelectorAll('#roomBar button:not([hidden])').length===8&&document.querySelector('#roomBar').hidden===false,null,{timeout:8000})
  }finally{await page.keyboard.up('w')}
  assert.equal(await page.locator('#roomBar button:visible').count(),8)
  assert(await page.locator('.hotspot:visible').count()<=1)
  await page.click('#roomBar button[title="开启空调"]')
  assert(await page.isVisible('#roomBar button[title="关闭空调"]'))
  assert(!errors.length);console.log('look and classroom checks passed')
  return
 }
 if(process.argv.includes('--perf')){
  for(const word of ['总览','同叔','阶梯教室']){
   if(word!=='总览'){
    await page.click('#search');await page.fill('#query',word);await page.click('#results button')
   }
   await page.waitForTimeout(1850)
   const stats=await page.evaluate(()=>window.sample())
   console.log(word,'[ms, calls, triangles]',stats)
   assert(stats[1]<400&&stats[2]<900000,word+' exceeded static rendering budget')
   assert.equal(await page.locator('#world').evaluate(c=>c.width),1220)
   await page.screenshot({path:dir+'perf-'+word+'.jpg',quality:89})
   await page.keyboard.down('ArrowRight')
   console.log(word,'平移 [ms, calls, triangles]',await page.evaluate(()=>window.sample()))
   await page.keyboard.up('ArrowRight')
   await page.waitForTimeout(620)
   assert.equal(await page.locator('#world').evaluate(c=>c.width),1220)
  }
  assert(!errors.length)
  return
 }
 assert.equal(await page.locator('#gallery,#compare,#openPhoto').count(),0)
 if(process.argv.includes('--wall')){
  await page.click('#walk');await page.click('#depart')
  const approach=async x=>{
   await page.click('#mini')
   await page.locator('#map').evaluate((map,x)=>{
    const r=map.getBoundingClientRect(),s=Math.min(r.width/1120,r.height/1100)
    map.onclick({clientX:r.left+r.width/2+2*x*s,clientY:r.top+r.height/2+32*s})
   },x)
   await page.waitForTimeout(700)
   await page.keyboard.down('Shift');await page.keyboard.down('w')
   await page.waitForFunction(()=>window.center[1]<286.5)
   await page.waitForTimeout(950)
   await page.keyboard.up('w');await page.keyboard.up('Shift')
   await page.waitForTimeout(400)
   return page.evaluate(()=>window.center[1]-170)
  }
  const wall=await approach(48)
  await shot('wall-stop')
  const opening=await approach(54)
  console.log({wall,opening})
  assert(wall>116&&wall<116.5&&opening<115,'balcony wall blocks movement but passage stays open')
  assert(!errors.length);return
 }
 if(process.argv.includes('--roof')){
  await page.click('#walk');await page.keyboard.press('3');await page.click('#depart')
  await page.click('#mini')
  await page.locator('#map').evaluate(map=>{
   // Start in the courtyard south of the first teaching building.
   const r=map.getBoundingClientRect(),s=Math.min(r.width/1120,r.height/1100)
   map.onclick({clientX:r.left+r.width/2+44*s,clientY:r.top+r.height/2+244*s})
  })
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>window.eye[1]>35)
  await page.keyboard.down('w')
  await page.waitForFunction(()=>window.center[1]<274)
  await page.keyboard.up('w');await page.keyboard.press('Space')
  await page.waitForFunction(()=>document.querySelector('#soar span').textContent==='飞行')
  const start=await page.evaluate(()=>window.center[0])
  await page.keyboard.down('a')
  await page.waitForFunction(x=>window.center[0]<x-2,start,{timeout:8000})
  await page.keyboard.up('a');await shot('roof-walk')
  assert(await page.evaluate(()=>window.eye[1]>20&&window.eye[1]<27),'walk on the roof')
  await page.keyboard.down('w');await page.waitForTimeout(4500);await page.keyboard.up('w')
  assert(await page.evaluate(()=>window.eye[1]>20&&window.center[1]>267),'stay on the roof at the edge')
  await page.keyboard.press('Space');await page.waitForFunction(()=>window.eye[1]>32)
  assert(!errors.length);console.log('roof checks passed');return
 }
 if(process.argv.includes('--stairs')){
  await page.click('#walk');await page.click('#depart')
  await page.click('#mini')
  await page.locator('#map').evaluate(map=>{
   const r=map.getBoundingClientRect(),s=Math.min(r.width/1120,r.height/1100)
   map.onclick({clientX:r.left+r.width/2+96*s,clientY:r.top+r.height/2+8*s})
  })
  await page.waitForTimeout(700)
  await page.mouse.move(230,390);await page.mouse.down()
  await page.mouse.move(710,390,{steps:8});await page.mouse.up()
  await shot('stairs-turn')
  const pos=()=>page.evaluate(()=>window.eye)
  console.log(await pos())
  assert((await pos())[1]<3,'camera should stay below the stairwell ceiling')
  await page.keyboard.press('v')
  await shot('stairs-first')
  const start=await pos()
  await page.mouse.move(300,390);await page.mouse.down()
  // Return to the stair axis with the current 0.005 rad/px mouse gain.
  await page.mouse.move(1057,390,{steps:8});await page.mouse.up()
  await shot('stairs-up')
  const turned=await pos();console.log({start,turned})
  assert(Math.abs(turned[1]-start[1])<.01&&Math.hypot(turned[0]-start[0],turned[2]-start[2])<.4,'turn around the neck')
  await page.keyboard.down('w');await page.waitForTimeout(2900);await page.keyboard.up('w')
  await shot('stairs-climb')
  assert((await pos())[1]>start[1]+.25)
  await page.click('#viewMode');await shot('stairs-follow')
  assert(await page.isVisible('#front')&&!errors.length)
  return
 }
 if(process.argv.includes('--controls')){
  const view=()=>page.evaluate(()=>({center,angle}))
  const eye=()=>page.evaluate(()=>window.eye)
  const start=await view()
  await page.keyboard.down('w')
  await page.waitForTimeout(650)
  await page.keyboard.up('w')
  await page.waitForTimeout(400)
  const end=await view()
  const distance=Math.hypot(...end.center.map((x,i)=>x-start.center[i]))
  const fixed=await eye()
  await page.mouse.move(672,380);await page.mouse.down()
  await page.waitForTimeout(600);assert.deepEqual(await view(),end)
  await page.mouse.move(792,380,{steps:6});await page.mouse.up()
  await page.waitForTimeout(400)
  assert(Math.hypot(...(await eye()).map((v,i)=>v-fixed[i]))<.001,'left drag must rotate in place')
  const turn=Math.abs((await view()).angle-end.angle)
  console.log({distance,turn})
  assert(distance>0&&distance<55,'overview travel within speed limit')
  assert(Math.abs(turn-.18)<.02,'120px left drag should turn about 0.18 radians')
  // Descend from the overview, then drag vertically as in the screen recording.
  await page.keyboard.down('Shift');await page.keyboard.down('q')
  await page.waitForFunction(()=>window.eye?.[1]<4,null,{timeout:75000})
  await page.keyboard.up('q');await page.keyboard.up('Shift')
  await page.waitForTimeout(350)
  const rise=await page.evaluate(async()=>{
   const frame=()=>new Promise(requestAnimationFrame)
   const t=await frame(),y=window.eye[1]
   window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE'}))
   let now
   do{now=await frame()}while(now-t<300)
   window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE'}))
   return (window.eye[1]-y)*1000/(now-t)
  })
  console.log({rise})
  assert(rise>0&&rise<4,'near-ground ascent must slow down even at overview zoom')
  const low=await eye()
  await page.mouse.down();await page.waitForTimeout(500)
  await page.mouse.move(792,260,{steps:8});await page.mouse.up()
  await page.waitForTimeout(400)
  const after=await eye()
  console.log({low,after})
  assert(Math.hypot(...after.map((v,i)=>v-low[i]))<.001,'low turn must stay in place')
  await page.keyboard.down('w');await page.waitForTimeout(300);await page.keyboard.up('w')
  await page.waitForTimeout(350)
  const travel=Math.hypot(...(await eye()).map((v,i)=>v-after[i]))
  console.log({travel})
  assert(travel>0&&travel<4,'near-ground WASD should slow down even at overview zoom')
  // Keep a single left drag active for a full revolution plus a small overshoot.
  await page.mouse.move(610,380);await page.mouse.down()
  await page.mouse.move(630,380);await page.waitForTimeout(400)
  const anchor=await eye(),heading=(await view()).angle
  const locked=await page.evaluate(()=>{
   const canvas=document.querySelector('#world')
   window.turnSamples=[]
   for(let i=1;i<=60;i++)canvas.dispatchEvent(new PointerEvent('pointermove',{
    pointerType:'mouse',pointerId:1,buttons:1,movementX:90,clientX:630+90*i,clientY:380
   }))
   return document.pointerLockElement===canvas
  })
  await page.waitForTimeout(400)
  const rotation=(await view()).angle-heading
  await page.mouse.up()
  await page.waitForTimeout(350)
  console.log({locked,rotation})
  const samples=await page.evaluate(()=>window.turnSamples)
  assert(samples.some(a=>a>heading&&a<heading+rotation-.001),'mouse burst is spread over frames')
  assert(Math.abs(rotation-8.1)<.001,'continuous full turn preserves total mouse travel')
  assert(Math.hypot(...(await eye()).map((v,i)=>v-anchor[i]))<.001)
  assert(await page.evaluate(()=>!document.pointerLockElement))
  assert(!errors.length);return
 }
 if(process.argv.includes('--bike')){
  await page.click('#walk');await page.click('#depart')
  await page.keyboard.press('v');await page.keyboard.press('x')
  await page.waitForTimeout(800)
  const state=()=>page.evaluate(()=>({center,angle}))
  const start=await state()
  await page.keyboard.down('a');await shot('bike-left')
  assert.deepEqual((await state()).center,start.center,'steering alone must not move bike')
  await page.keyboard.down('w');await page.waitForFunction(a=>window.angle<a-.25,start.angle)
  await page.keyboard.up('w');await page.keyboard.up('a');await page.waitForTimeout(500)
  const left=await state()
  assert(left.angle<start.angle-.1&&left.center[1]<start.center[1],'forward left arc')
  await page.keyboard.down('d');await page.waitForTimeout(500)
  await page.keyboard.down('w');await page.waitForFunction(a=>window.angle>a+.25,left.angle)
  await page.keyboard.up('w');await shot('bike-right')
  assert((await state()).angle>left.angle+.1,'forward right arc')
  await page.keyboard.up('d');await shot('bike-straight')
  assert(!errors.length);return
 }
 if(process.argv.includes('--body')){
  await page.click('#walk');await page.click('#depart');await page.keyboard.press('v')
  await shot('look-entry')
  await page.keyboard.down('w')
  await page.mouse.move(605,205);await page.mouse.down()
  await page.mouse.move(605,265,{steps:6});await page.mouse.up()
  await shot('look-step')
  await page.waitForTimeout(540);await page.screenshot({path:dir+'look-stride.jpg'})
  await page.keyboard.up('w')
  await page.mouse.down();await page.mouse.move(605,430,{steps:6});await page.mouse.up()
  await page.waitForTimeout(1000);await shot('look-down')
  await page.keyboard.down('w');await shot('look-walk');await page.keyboard.up('w')
  await page.keyboard.press('2');await shot('look-girl')
  await page.keyboard.press('x');await shot('look-bike')
  await page.keyboard.press('3');await shot('look-baby')
  await page.keyboard.press('v');await shot('look-return')
  assert(!errors.length);return
 }
 if(process.argv.includes('--player')){
  const click=id=>page.click('#'+id),active=id=>page.locator('#'+id).evaluate(b=>b.classList.contains('active'))
  async function checkBar(){
   assert(await page.isHidden("#people")&&await page.isHidden("#picker"))
   const ok=await page.evaluate(()=>{
    const mode=document.querySelector('#controls'),walk=document.querySelector('#walk').getBoundingClientRect()
    return ['viewMode','front','ride','laugh','soar'].every(id=>{
     const b=document.getElementById(id),r=b.getBoundingClientRect()
     return b.hidden||(mode.contains(b)&&r.width>0&&r.top>=walk.top&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth)
    })
   })
   assert(ok,'walking actions fit in the bottom controls')
  }
  await click('walk');await shot('choose')
  await page.keyboard.press('3');await page.keyboard.press('Escape')
  assert(!await active('walk'))
  await page.keyboard.press('f');assert(await page.isChecked('#choices input[value=boy]'))
  await page.keyboard.press('Enter')
  await checkBar();await shot('player-boy')
  assert(await page.isVisible('#ride')&&await page.isHidden('#laugh'))
  await click('walk');await page.click('#choices input[value=girl]');await click('depart')
  await click('front');await shot('player-girl')
  await page.keyboard.press('x');assert(await active('ride'))
  await shot('player-cycle')
  await page.keyboard.down('w');await page.waitForTimeout(1400);await page.keyboard.up('w')
  assert(!(await active('front')))
  await shot('player-cycle-stop')
  await page.keyboard.press('1');assert(!(await active('ride')))
  await click('ride');assert(await active('ride'))
  await click('ride');assert(!(await active('ride')))
  await page.keyboard.press('3')
  assert(await page.isVisible('#soar')&&await page.isHidden('#ride'))
  await checkBar();await shot('player-back');await click('front');await shot('player-baby')
  await click('laugh');assert(await active('laugh'));await shot('player-laugh')
  await page.waitForSelector('#laugh:not(.active)',{timeout:60000})
  await click('front')
  await page.keyboard.press('Space');assert(await active('soar'))
  await page.waitForTimeout(5000)
  await shot('player-air')
  await click('front');await shot('player-hover')
  const radar=()=>page.locator('#radar').evaluate(c=>c.toDataURL())
  const before=await radar()
  await page.keyboard.down('w')
  await page.waitForTimeout(1100)
  await page.keyboard.down('d')
  await page.waitForTimeout(550)
  await page.keyboard.up('d');await page.keyboard.up('w')
  assert(!await active('front')&&before!==await radar(),'flight movement and camera follow')
  await click('soar')
  await page.waitForFunction(()=>document.querySelector('#soar span').textContent==='飞行',null,{timeout:60000})
  await page.setViewportSize({width:390,height:844})
  await checkBar();await shot('player-mobile')
  await page.tap('#viewMode');assert(await page.isHidden('#front'));await checkBar()
  await page.tap('#viewMode');assert(await page.isVisible('#front'))
  await page.setViewportSize({width:320,height:640});await checkBar()
  await page.tap('#walk');assert(await page.isChecked('#choices input[value=baby]'))
  await page.tap('#choices input[value=girl]');await page.tap('#depart')
  await checkBar();await page.tap('#ride');assert(await active('ride'))
  await click('fly');assert(await page.isHidden('#skills'))
  assert(!errors.length)
  console.log('player checks passed');return
 }
 if(process.argv.includes('--yards')){
  await page.setViewportSize({width:1440,height:900})
  async function find(word){
   await page.click('#search');await page.fill('#query',word);await page.click('#results button')
   await page.keyboard.press('h')
  }
  async function orbit(dx,dy,zoom){
   await page.mouse.move(710,460);await page.mouse.down()
   await page.mouse.move(710+dx,460+dy);await page.mouse.up()
   await page.mouse.wheel(0,zoom)
  }
  await find('楼间花坛');await shot('yard')
  await orbit(30,-305,1380);await shot('yards')
  await page.keyboard.press('h');await page.click('#walk');await page.click('#depart')
  await page.keyboard.press('h');await shot('yard-walk')
  await page.keyboard.press('h');await page.click('#fly')
  await find('球场围网');await shot('fence')
  await orbit(-40,12,-680);await shot('fence-detail')
  await page.keyboard.press('h');await find('田径场')
  await page.waitForTimeout(1450)
  await orbit(356,78,0)
  await page.mouse.move(700,450);await page.mouse.down({button:'right'})
  await page.mouse.move(621,638);await page.mouse.up({button:'right'})
  await page.mouse.wheel(0,-1634);await shot('fence-east')
  assert(!errors.length)
  return
 }
 if(process.argv.includes('--details')){
  for(const [name,word] of Object.entries({entry:'南门',tower:'校名塔',admin:'行政楼',pond:'南湖',west:'子静',first:'子正',second:'同叔',third:'子固',flag:'旗台',info:'信息大楼'})){
   await page.click('#search')
   await page.fill('#query',word)
   await page.click('#results button')
   await page.keyboard.press('h')
   await shot(name)
   if(name==='pond'){
    await page.setViewportSize({width:1600,height:1000})
    async function orbit(dx,dy,zoom){
     await page.mouse.move(720,500);await page.mouse.down()
     await page.mouse.move(720+dx,500+dy);await page.mouse.up()
     await page.mouse.wheel(0,zoom)
    }
    await orbit(180,-230,-394);await shot('pond-top')
    await orbit(315,312,-500);await shot('pond-close')
    await page.setViewportSize({width:1220,height:760})
   }
   await page.keyboard.press('h')
  }
  assert(!errors.length)
  return
 }
 await shot('overview')
 await page.click('#search');await shot('map')
 await page.fill('#query','南门')
 await page.click('#results button')
 await shot('gate')
 const gateY=()=>page.locator('.tag.sel').evaluate(b=>b.getBoundingClientRect().top)
 const y=await gateY()
 await page.keyboard.down('e');await page.waitForTimeout(350);await page.keyboard.up('e')
 await page.waitForTimeout(200)
 const raised=await gateY()
 assert(raised>y+2,'E raises the camera')
 await page.waitForTimeout(200)
 assert.equal(await gateY(),raised,'release stops elevation')
 await page.keyboard.down('q');await page.waitForTimeout(350);await page.keyboard.up('q')
 await page.waitForTimeout(200)
 assert(await gateY()<raised-2,'Q lowers the camera')
 const download=page.waitForEvent('download')
 await page.click('#photo')
 const image=await download
 assert(image.suggestedFilename().endsWith('.png')&&!await image.failure())
 await page.keyboard.press('h');assert(await page.locator('#ui').isHidden());await page.keyboard.press('h')
 await page.click('#walk');await page.click('#depart');await shot('walk')
 assert(await page.locator('#walk').evaluate(b=>b.classList.contains('active')))
 await page.keyboard.down('w');await page.waitForTimeout(1400);await page.keyboard.up('w')
 await page.keyboard.press('f')
 await page.click('#search')
 await page.fill('#query','子正');await page.click('#results button');await shot('school')
 await page.click('#light');await page.click('#light');await shot('night')
 await page.click('#search');await page.fill('#query','南门');await page.click('#results button');await shot('evening')
 await page.click('#home');await page.click('#light');await page.click('#tour');await page.waitForTimeout(2700)
 await page.click('#tour')
 const cdp=await page.context().newCDPSession(page)
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
 await page.setViewportSize({width:390,height:844})
 await page.click('#home');await shot('mobile')
 await page.click('#mini');await shot('mobileMap')
 await page.keyboard.press('Escape')
 await page.tap('#walk')
 await page.tap('#choices input[value=baby]');await shot('choose-mobile')
 await page.tap('#depart')
 assert(await page.isVisible('#soar'))
 await page.waitForTimeout(1200)
 const stick=await page.locator('#stick').boundingBox()
 assert(stick)
 const getRadar=()=>page.locator('#radar').evaluate(c=>c.toDataURL())
 const before=await getRadar()
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:stick.x+50,y:stick.y+50}]})
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:stick.x+50,y:stick.y+10}]})
 await page.waitForTimeout(1800)
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 assert(before!==await getRadar(),'joystick movement')
 assert(!errors.length)
 console.log('offline, camera, navigation, touch and WebGL checks passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
