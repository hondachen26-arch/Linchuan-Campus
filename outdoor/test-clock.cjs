// Run from outdoor with node test-clock.cjs. Only the virtual clock is accelerated.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const script=require('esbuild').buildSync({
 stdin:{contents:"import {campusClock} from './campus-clock.js';campusClock(i=>window.theme=i,console.log)",resolveDir:__dirname},
 bundle:true,loader:{'.mp3':'binary'},write:false
}).outputFiles[0].text

;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 try{
  const p=await browser.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.setContent(fs.readFileSync('page.html','utf8').split('<script>')[0])
  await p.evaluate(()=>{
   let elapsed=0
   performance.now=()=>elapsed
   window.advance=ms=>{elapsed+=ms;document.dispatchEvent(new Event('visibilitychange'))}
   window.rings=[]
   const original=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(){
    original.call(this)
    rings.push([document.querySelector('#campusTime span').textContent,this.buffer.duration])
   }
  })
  await p.addScriptTag({content:script})
  const advance=ms=>p.evaluate(ms=>advance(ms),ms)
  const check=async(time,theme)=>{
   assert.equal(await p.textContent('#campusTime span'),time)
   assert.equal(await p.evaluate(()=>window.theme),theme)
  }
  await p.click('#scheduleToggle')
  for(const [index,kind] of ['start','end'].entries()){
   await p.click('[data-sound='+kind+']')
   await p.waitForFunction(n=>rings.length===n,index+1)
  }
  const [start,end]=await p.evaluate(()=>rings.splice(0).map(r=>r[1]))
  assert(start>0&&end>0&&start!==end)
  await p.click('#campusTime')
  await check('07:50',0)
  await advance(120000)
  await check('07:50',0)
  await p.click('#runTime')
  await advance(30000)
  await p.click('[data-rate="20"]')
  await advance(14999)
  await check('07:50',0)
  await advance(1)
  await check('08:00',0)
  assert.equal(await p.evaluate(()=>rings.length),0)
  await p.click('#campusTime')
  await advance(300000)
  await check('08:00',0)
  await p.click('#campusTime')
  await check('08:00',0)
  await p.click('[data-rate="40"]')
  await p.click('#bells')
  assert.match(await p.textContent('#bellStatus'),/等待开始/)
  await p.locator('#timeSlider').press('End')
  await check('22:00',2)
  await p.click('#earlier')
  await check('21:50',2)
  await p.locator('#timeSlider').press('Home')
  await p.click('#later')
  await check('08:00',0)
  await p.click('#earlier')
  await check('07:50',0)
  assert.equal(await p.evaluate(()=>rings.length),0)
  await p.click('#runTime')
  assert.match(await p.textContent('#bellStatus'),/08:00/)
  await advance(10000)
  await p.click('#runTime')
  await advance(300000)
  await check('07:50',0)
  await p.click('#runTime')
  await advance(4999)
  await check('07:50',0)
  await advance(1)
  const expected=[]
  for(let m=480;m<=1320;m+=10){
   if(m!==480)await advance(15000)
   const time=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
   await check(time,m<960?0:m<1140?1:2)
   if((m-480)%50===0)expected.push([time,start])
   if((m-480)%50===40)expected.push([time,end])
  }
  await advance(300000)
  await check('22:00',2)
  assert.deepEqual(await p.evaluate(()=>rings),expected)
  assert.equal(await p.getAttribute('#bells','aria-pressed'),'false')
  await p.click('#campusTime')
  await check('22:00',2)
  await p.click('#campusTime')
  await p.locator('#timeSlider').press('Home')
  await p.click('#bells')
  await p.click('#runTime')
  await advance(30000)
  await check('08:10',0)
  assert.match(await p.textContent('#bellStatus'),/08:40/)
  await advance(0)
  assert.deepEqual(await p.evaluate(()=>rings.slice(34)),[['08:10',start]])
  await p.click('#bells')
  await advance(45000)
  await check('08:40',0)
  assert.equal(await p.evaluate(()=>rings.length),35)
  assert.deepEqual(errors,[])
  console.log('Clock, lighting, previews and',expected.length,'scheduled bells passed. MP3 durations:',start,end)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
