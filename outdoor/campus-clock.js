import start from './上课铃声.mp3'
import end from './下课铃声.mp3'

const morning=470,firstClass=480,finish=1320
const format=m=>[Math.floor(m/60),m%60].map(v=>String(v).padStart(2,'0')).join(':')
function bellAt(m){
 if(m<firstClass||m>finish)return
 const phase=(m-firstClass)%50
 if(phase===0)return 'start'
 if(phase===40)return 'end'
}

export function campusClock(setLight,toast){
 const $=id=>document.getElementById(id)
 const time=$('campusTime'),bells=$('bells'),menu=$('scheduleMenu'),toggle=$('scheduleToggle')
 const rates=[...menu.querySelectorAll('[data-rate]')],samples=[...menu.querySelectorAll('[data-sound]')]
 const press=(button,value)=>button.setAttribute('aria-pressed',String(value))
 const slider=$('timeSlider'),run=$('runTime')
 let running=false
 let active=false,automatic=false,rate=10,base=morning,anchor=0,shown=-1,timer
 let audio,gain,source,playing,request=0
 const volume=$('bellVolume')
 try{volume.value=localStorage.getItem('campus.bellVolume')??'100'}catch{}
 function showVolume(){
  $('volumeValue').textContent=volume.value+'%'
  if(gain)gain.gain.setTargetAtTime(volume.valueAsNumber/100,audio.currentTime,.01)
 }
 showVolume()
 volume.oninput=showVolume
 volume.onchange=()=>{try{localStorage.setItem('campus.bellVolume',volume.value)}catch{}}
 const files={start,end},decoded={}
 // Resume during the click gesture so later scheduled sounds can play on mobile.
 function prepare(){
  if(!audio){
   audio=new AudioContext()
   gain=audio.createGain()
   gain.gain.value=volume.valueAsNumber/100
   gain.connect(audio.destination)
  }
  if(audio.state!=='running')audio.resume().catch(()=>toast('请允许浏览器播放声音'))
  return audio
 }
 function stopSound(){
  request++
  source?.stop()
  source=playing=null
  samples.forEach(b=>press(b,false))
 }
 async function play(kind){
  stopSound()
  const ticket=request
  try{
   const context=prepare()
   playing=kind
   samples.forEach(b=>press(b,b.dataset.sound===kind))
   decoded[kind]??=audio.decodeAudioData(files[kind].slice().buffer)
   const buffer=await decoded[kind]
   if(ticket!==request)return
   if(context.state!=='running'){
    await Promise.race([context.resume(),new Promise(resolve=>setTimeout(resolve,1500))])
    if(ticket!==request)return
    if(context.state!=='running')throw Error('Audio suspended')
   }
   const node=audio.createBufferSource()
   node.buffer=buffer
   node.connect(gain)
   node.onended=()=>{if(source===node){source=null;stopSound()}}
   node.start()
   source=node
   toast(kind==='start'?'上课铃声 ♪':'下课铃声 ♪')
  }catch{
   delete decoded[kind]
   if(ticket!==request)return
   stopSound()
   toast('铃声播放失败，请检查浏览器音频权限')
  }
 }
 function bellStatus(){
  if(!automatic){$('bellStatus').textContent='自动铃声已关';return}
  let next=shown+10
  while(next<finish&&!bellAt(next))next+=10
  $('bellStatus').textContent=shown===finish?'已到 22:00':!running?'已开 · 等待开始':
   '下次 '+format(next)+(bellAt(next)==='start'?' 上课':' 下课')
 }
 function setBells(on){
  automatic=on
  press(bells,on)
  bells.title=on?'关闭自动铃声':'开启自动铃声'
  bellStatus()
  if(!on)stopSound()
 }
 function now(){return running?base+(performance.now()-anchor)*rate/60000:base}
 function update(manual=false){
  clearTimeout(timer)
  if(!active)return
  const current=now(),minute=Math.min(finish,Math.floor(current/10)*10)
  if(minute!==shown){
   const previous=shown
   shown=minute
   bellStatus()
   const period=minute<960?0:minute<1140?1:2
   setLight(period)
   slider.value=minute
   slider.setAttribute('aria-valuetext',format(minute))
   $('earlier').disabled=minute===morning
   $('later').disabled=minute===finish
   $('dayPeriod').textContent=format(minute)+' · '+['晴昼','落日','夜色'][period]
   time.querySelector('span').textContent=format(minute)
   if(minute===finish){
    base=finish
    running=false
    run.textContent='重来'
    if(!manual){
     const finalBell=automatic
     setBells(false)
     if(finalBell)play('end')
    }
    return
   }
   // A delayed timer may skip a display tick. Play only the latest crossed bell.
   if(!manual&&running&&automatic){
    for(let m=minute;m>previous;m-=10){
     const kind=bellAt(m)
     if(kind){play(kind);break}
    }
   }
  }
  // Anchor to elapsed time instead of accumulating timer delays.
  if(running)timer=setTimeout(update,Math.max(1,Math.ceil((minute+10-now())*60000/rate)))
 }
 function setTime(on){
  base=Math.min(finish,now())
  running=false
  run.textContent=base===finish?'重来':'开始'
  active=on
  press(time,on)
  time.title=on?'关闭校园时间':'开启校园时间'
  $('light').disabled=on
  $('light').title=on?'光照跟随校园时间':'切换光照'
  shown=-1
  if(!on)setBells(false)
  update(true)
 }
 time.onclick=()=>{setTime(!active);expand(active)}
 function seek(value){
  if(!active)setTime(true)
  stopSound()
  base=Math.max(morning,Math.min(finish,value))
  anchor=performance.now()
  run.textContent=running?'暂停':'开始'
  update(true)
 }
 slider.oninput=()=>seek(slider.valueAsNumber)
 $('earlier').onclick=()=>seek(Number(slider.value)-10)
 $('later').onclick=()=>seek(Number(slider.value)+10)
 run.onclick=()=>{
  if(!active)setTime(true)
  if(shown===finish)seek(morning)
  base=now()
  anchor=performance.now()
  running=!running
  if(running&&automatic)prepare()
  bellStatus()
  if(!running)stopSound()
  run.textContent=running?'暂停':'开始'
  update()
 }
 bells.onclick=()=>{
  if(!automatic){
   try{prepare()}catch{return toast('当前浏览器不支持音频')}
   if(!active)setTime(true)
   if(!running){expand(true);toast('铃声已开启，点击「开始」走时')}
  }
  setBells(!automatic)
 }
 rates.forEach(button=>button.onclick=()=>{
  // Preserve fractional minutes when changing speed between two display ticks.
  if(active){base=now();anchor=performance.now()}
  rate=Number(button.dataset.rate)
  rates.forEach(b=>press(b,b===button))
  update()
 })
 samples.forEach(b=>b.onclick=()=>playing===b.dataset.sound?stopSound():play(b.dataset.sound))
 function expand(open){
  menu.hidden=!open
  toggle.setAttribute('aria-expanded',String(open))
 }
 toggle.onclick=()=>expand(menu.hidden)
 document.addEventListener('pointerdown',e=>{
  if(!menu.hidden&&!$('schedule').contains(e.target))expand(false)
 })
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'||e.code==='KeyH')expand(false)
 })
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()})
}
