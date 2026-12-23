const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
 try{
 const p=await browser.newPage({viewport:{width:970,height:694},hasTouch:true})
 p.setDefaultTimeout(10000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack.slice(0,300))})
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,350))})
 // Observe the actual snow draw calls and animation clock without exposing game internals.
 await p.addInitScript(()=>{
  const gl=WebGL2RenderingContext.prototype,draw=gl.drawArrays
  const clocks=new WeakMap()
  window.snowFrames=0
  gl.drawArrays=function(mode,...args){
   if(mode===this.POINTS){
    const program=this.getParameter(this.CURRENT_PROGRAM)
    if(!clocks.has(program))clocks.set(program,this.getUniformLocation(program,'time'))
    const clock=clocks.get(program)
    if(clock){window.snowFrames++;window.snowTime=this.getUniform(program,clock)}
   }
   return draw.call(this,mode,...args)
  }
 })
 await p.goto(require('node:url').pathToFileURL('../build/outdoor/漫游临川一中.html').href)
 await p.waitForSelector('#load',{state:'detached',timeout:50000})
 const shot=async name=>{await p.waitForTimeout(850);await p.screenshot({path:'../build/outdoor/'+name+'.jpg',quality:93});console.log(name)}
 const select=async (key,id)=>{if(!await p.isVisible('#seasonMenu'))await p.click('#seasons');await p.click('[data-'+key+'='+id+']')}
 const season=id=>select('season',id)
 const uniform=id=>select('uniform',id)
 const outfit=async id=>assert.equal(await p.textContent('#uniformName'),await p.textContent('[data-uniform='+id+']'))
 await season('spring');await shot('green')
 const radar=()=>p.locator('#radar').evaluate(c=>c.toDataURL())
 const green=await radar()
 await season('autumn');await outfit('autumn');await shot('autumn');assert.notEqual(green,await radar())
 assert.equal(await p.evaluate(()=>snowFrames),0)
 await season('winter');await outfit('winter');await shot('winter')
 const snowTime=()=>p.evaluate(()=>window.snowTime)
 await p.waitForFunction(t=>window.snowTime>t,await snowTime())
 await p.keyboard.press('p')
 const frozen=await snowTime()
 await p.waitForTimeout(350)
 assert.equal(await snowTime(),frozen)
 await p.keyboard.press('p')
 await p.waitForFunction(t=>window.snowTime>t,frozen)
 await season('summer');assert.equal(green,await radar())
 const frames=await p.evaluate(()=>snowFrames)
 await p.waitForTimeout(350)
 assert.equal(await p.evaluate(()=>snowFrames),frames)
 await season('winter')
 await p.waitForFunction(n=>snowFrames>n,frames)
 await uniform('summer');await season('autumn');await outfit('summer')
 await uniform('auto');await outfit('autumn')
 await p.click('#walk');await p.click('#depart');await p.waitForTimeout(900);await p.keyboard.press('c')
 for(const id of ['autumn','spring','summer','winter']){
  await season(id);await outfit(id==='spring'?'summer':id);await p.click('#seasons')
  if(id==='summer')await p.keyboard.press('2')
  await shot('look-'+id)
 }
 await p.setViewportSize({width:375,height:812});await season('spring');await shot('season-mobile')
 await p.setViewportSize({width:820,height:390});await season('winter');await shot('season-landscape')
 const box=await p.locator('#seasonMenu').boundingBox()
 assert(box.y+box.height<=390)
 await p.tap('#seasons');await p.tap('#seasons');await p.tap('[data-season=autumn]');await outfit('autumn')
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
