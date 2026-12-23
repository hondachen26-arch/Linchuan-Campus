import * as T from 'three'

// Metres, Y up, local forward -Z. Articulation points are in the parent frame.
const V=T.Vector3,up=new V(0,1,0),pi=Math.PI
const black=0x22202a,white=0xfffcf1,metal=0xbcc9d4,ink=0x243044
const gold=0xffcd60,brown=0x886137,green=0x468e31,lime=0xacf020,skin=0xffc499
const mats=new Map(),sphere=new T.SphereGeometry(1,24,16),tube=new T.CylinderGeometry(1,1,1,14)
function add(parent,obj=new T.Group(),x=0,y=0,z=0){
 parent.add(obj);obj.position.set(x,y,z);return obj
}
function fabric(c){
 if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.74}))
 return mats.get(c)
}
function mesh(p,geo,c,x,y,z){
 return add(p,new T.Mesh(geo,fabric(c)),x,y,z)
}
function oval(p,c,x,y,z,w,h=w,d=w){
 const m=mesh(p,sphere,c,x,y,z);m.scale.set(w,h,d);return m
}
function profile(p,c,points,depth){
 const curve=new T.SplineCurve(points.map(([y,r])=>new T.Vector2(r,y)))
 const m=mesh(p,new T.LatheGeometry(curve.getPoints(36),40),c)
 m.scale.z=depth
 return m
}
function span(m,a,b,r){
 m.position.lerpVectors(a,b,.5)
 m.scale.set(r,a.distanceTo(b),r)
 m.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
}
function bar(p,c,r,a,b){
 const m=mesh(p,tube,c)
 span(m,new V(...a),new V(...b),r)
 return m
}
function limb(p,c,r){
 const m=mesh(p,tube,c),end=oval(p,c,0,0,0,r)
 return (a,b)=>{span(m,a,b,r);end.position.copy(b)}
}
function taperLimb(p,c,rA,rB,trim){
 // Shape the fabric over the thigh, calf and forearm, keeping joint radii matched.
 const geo=new T.CylinderGeometry(rB,rA,1,12,6)
 const pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
  const u=pos.getY(i)+.5,k=1+(c===ink?.17:.09)*Math.sin(pi*u)*(1.4-u)
  pos.setXYZ(i,pos.getX(i)*k,pos.getY(i),pos.getZ(i)*k)
 }
 geo.computeVertexNormals()
 const m=mesh(p,geo,c),end=oval(p,c,0,0,0,rB)
 if(trim){
  const {side,wardrobe,part}=trim
  // A narrow longitudinal seam follows the taper in the rotating limb frame.
  const seam=arc(m,white,.009,Array.from({length:7},(_,k)=>{
   const u=k/6
   const radius=T.MathUtils.lerp(rA,rB,u)*(1+(c===ink?.17:.09)*Math.sin(pi*u)*(1.4-u))
   return [side*radius,u-.5,0]
  }))
  wardrobe.push(choice=>{
   const summer=choice==='summer'
   const color=choice==='winter'?c:part==='leg'?(summer?navy:coal):summer?skin:coal
   m.material=end.material=fabric(color)
   seam.visible=choice!=='winter'&&(!summer||part==='leg')
   seam.material=fabric(summer?white:sunflower)
  })
 }
 return (a,b)=>{
  m.position.lerpVectors(a,b,.5)
  m.scale.set(1,a.distanceTo(b),1)
  m.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
  if(trim)alignSeam(m)
  end.position.copy(b)
 }
}
// Keep the seam on the outside of a swinging arm or leg, including at full extension.
const seamAxis=new V(),seamRotation=new T.Quaternion()
function alignSeam(m){
 seamAxis.set(1,0,0).applyQuaternion(seamRotation.copy(m.quaternion).invert())
 m.rotateY(Math.atan2(-seamAxis.z,seamAxis.x))
}
const unitBox=new T.BoxGeometry(1,1,1)
function tag(m,part){if(part)m.userData.part=part;return m}
function cube(p,c,x,y,z,w,h,d,part){
 const m=mesh(p,unitBox,c,x,y,z);m.scale.set(w,h,d);return tag(m,part)
}
function arc(p,c,r,points,part){
 return tag(mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>new V(...a))),16,r,8),c),part)
}
function backpack(torso,girl,tw,td,bagStyle=0){
 const backZ=.232*td
 const mainC=girl?0xf1e8dc:0x243854
 const subC=girl?0xe27d6e:0x1b2b42
 const trimC=girl?0xc8d2dc:0xd9b37c
 const strapC=girl?0xe6d9c7:0x1e2f47
 const bottleC=girl?0xf2a7b4:0x5fb6a6
 const pack=add(torso,undefined,0,.24,backZ)
 const w=girl?.245:.275,h=.315,d=.125
 if(bagStyle===1){
  // Compact square canvas daypack with top flap & twin vertical front straps.
  cube(pack,mainC,0,-.01,.058,w*.94,h*.90,d*.92,'bagMain')
  cube(pack,subC,0,h*.28,.078,w*.97,.12,d*.88,'bagSub')
  cube(pack,subC,0,-h*.38,.062,w*.96,.048,d*.96,'bagSub')
  cube(pack,subC,0,-.085,.124,w*.72,.135,.036,'bagSub')
  cube(pack,trimC,0,-.02,.145,w*.68,.014,.008,'bagTrim')
  for(const s of [-1,1]){
   cube(pack,strapC,s*w*.24,.095,.134,.028,.24,.016,'bagStrap')
   cube(pack,trimC,s*w*.24,.02,.146,.036,.032,.010,'bagTrim')
   tag(oval(pack,subC,s*w*.49,-.07,.058,.022,.068,.044),'bagSub')
  }
  arc(pack,strapC,.0095,[[-.044,.152,.044],[-.036,.202,.044],[0,.212,.044],[.036,.202,.044],[.044,.152,.044]],'bagStrap')
 }else{
  // Rounded main compartment resting flush against jacket back (style 0 default, style 2 sporty).
  const sw=bagStyle===2?w*1.04:w,sh=bagStyle===2?h*1.06:h
  tag(oval(pack,mainC,0,0,.068,sw/2,sh/2,d*.56),'bagMain')
  cube(pack,mainC,0,-.01,.052,sw*.84,sh*.74,d*.76,'bagMain')
  const cap=tag(mesh(pack,new T.CylinderGeometry(sw*.42,sw*.42,d*.74,18),subC,0,sh*.30,.052),'bagSub')
  cap.rotation.x=pi/2;cap.scale.set(1,.42,1)
  cube(pack,subC,0,-sh*.38,.055,sw*.86,.042,d*.80,'bagSub')
  cube(pack,subC,0,-.055,.118,sw*.74,.138,.044,'bagSub')
  tag(oval(pack,subC,0,-.055,.134,sw*.37,.068,.026),'bagSub')
  tag(bar(pack,trimC,.0065,[-sw*.34,.006,.138],[sw*.34,.006,.138]),'bagTrim')
  tag(oval(pack,trimC,sw*.12,.004,.145,.009,.016,.005),'bagTrim')
  cube(pack,0xe8f0f6,0,-.108,.143,sw*.62,.016,.008)
  if(bagStyle===2){
   cube(pack,trimC,0,.065,.128,sw*.56,.022,.012,'bagTrim')
   tag(bar(pack,trimC,.006,[-sw*.30,.12,.118],[sw*.30,-.02,.126]),'bagTrim')
  }
  arc(pack,trimC,.006,[[-sw*.36,.075,.112],[-sw*.24,.138,.105],[0,.156,.098],[sw*.24,.138,.105],[sw*.36,.075,.112]],'bagTrim')
  arc(pack,strapC,.0095,[[-.044,.148,.042],[-.036,.198,.042],[0,.208,.042],[.036,.198,.042],[.044,.148,.042]],'bagStrap')
  for(const s of [-1,1])tag(oval(pack,subC,s*sw*.455,-.072,.052,.024,.068,.044),'bagSub')
 }
 const bottle=tag(mesh(pack,new T.CylinderGeometry(.024,.024,.125,14),bottleC,w*.485,-.03,.054),'bottle')
 mesh(pack,new T.CylinderGeometry(.026,.026,.022,14),white,w*.485,.04,.054)
 // Contoured shoulder straps wrapping seamlessly over shoulders and front chest.
 for(const s of [-1,1]){
  arc(torso,strapC,.0185,[
   [s*.098*tw,.395,backZ+.018],
   [s*.118*tw,.495,backZ*.22],
   [s*.132*tw,.485,-.06*td],
   [s*.132*tw,.39,-.19*td-.012],
   [s*.148*tw,.27,-.164*td-.012],
   [s*.19*tw,.17,-.10*td],
   [s*.232*tw,.125,0],
   [s*.112*tw,.105,backZ+.018],
  ],'bagStrap')
 }
 // Cute dangling charm on girl's or sporty backpack.
 let charm=null
 if(girl||bagStyle===2){
  charm=add(pack,undefined,-w*.46,-.01,.115)
  bar(charm,trimC,.003,[0,0,0],[0,-.042,0])
  tag(oval(charm,0xffd058,0,-.056,0,.022,.022,.010),'hairAcc')
  oval(charm,white,-.006,-.049,-.009,.005)
 }
 return {pack,charm}
}
function cycle(root){
 const frame=add(root),wheels=[],paint=0x177f8a
 const fork=add(frame,undefined,0,0,-.42)
 for(const z of [-.55,.55]){
  const mount=z<0?fork:frame,axle=z<0?-.13:z
  const wheel=add(mount,undefined,0,.34,axle)
  wheels.push(wheel)
  for(const [r,t,c] of [[.314,.026,black],[.281,.01,metal]]){
   mesh(wheel,new T.TorusGeometry(r,t,10,42),c).rotation.y=pi/2
  }
  for(let i=0;i<10;i++)bar(wheel,metal,.003,[0,0,0],[0,.28*Math.sin(i*pi/5),.28*Math.cos(i*pi/5)])
  for(let s of [-1,1])bar(mount,paint,.016,[s*.042,.34,axle],[0,.76,z>0?.14:0])
 }
 const crank=[0,.32,0],seat=[0,.76,.14],stem=[0,.76,-.42]
 for(const [a,b] of [[seat,stem],[crank,seat],[crank,stem],[crank,[0,.34,.55]]])bar(frame,paint,.024,a,b)
 bar(frame,metal,.019,[0,.76,.14],[0,.88,.175])
 oval(frame,black,0,.87,.15,.104,.046,.16)
 oval(frame,0xec4435,0,.81,.245,.044,.028,.02)
 bar(fork,paint,.024,[0,.76,0],[0,1,.04])
 bar(fork,metal,.018,[-.29,1,.04],[.29,1,.04])
 for(const s of [-1,1])bar(fork,black,.023,[s*.17,1,.04],[s*.29,1,.04])
 mesh(frame,new T.TorusGeometry(.092,.014,8,24),ink,0,.32,0).rotation.y=pi/2
 const pedals=[-1,1].map(s=>{
  const arm=bar(frame,metal,.013,[s*.085,.32,0],[s*.085,.17,0])
  const pad=oval(frame,black,s*.126,0,0,.057,.016,.054)
  return foot=>{
   pad.position.set(s*.126,foot.y-.079,foot.z-.034)
   span(arm,new V(s*.085,.32,0),new V(s*.085,pad.position.y,pad.position.z),.014)
  }
 })
 frame.traverse(o=>{o.userData.bike=true})
 return {frame,fork,wheels,pedals}
}
function jacketHood(torso,tw,td){
 // Cross sections from the neckline through the lining, over the lip and down the back.
 const rows=[
  [.103,.529,.046],[.131,.511,.111],[.145,.471,.17],
  [.154,.475,.217],[.157,.49,.233],[.16,.496,.244],
  [.164,.485,.256],[.166,.435,.274],[.152,.389,.302],
  [.126,.354,.314],[.09,.342,.308],[.05,.34,.279],[.008,.342,.243]
 ]
 const points=[],faces=[],edge=[],seam=[],n=32
 rows.forEach(([width,y,z],j)=>{
  for(let i=0;i<=n;i++){
   const a=(i/n-.5)*pi,c=Math.cos(a),x=Math.sin(a)
   const fold=.008*Math.sin(3*a)**2*c
   const drop=1-Math.pow(1-c,2)
   const v=new V(.88*width*tw*x,.528+.73*(y-.528)*drop+fold*.5,.008+(.91*z+.232*(td-.66))*c-fold)
   points.push(...v.toArray())
   if(j===5)edge.push(v)
   if(i===n/2&&j>=5)seam.push(v)
   if(i&&j){
    const k=j*(n+1)+i,l=k-n-1
    faces.push(l-1,k-1,k,l-1,k,l)
   }
  }
 })
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setIndex(faces);g.computeVertexNormals()
 mesh(torso,g,green)
 arc(torso,0x609338,.004,edge.map(v=>v.toArray()))
 arc(torso,0x3c792d,.0018,seam.map(v=>v.toArray()))
}
const phalanx=new T.CapsuleGeometry(1,2,5,12)
function studentHand(torso,s){
 const hand=add(torso)
 oval(hand,skin,0,.006,0,.024,.053,.044)
 oval(hand,skin,-s*.009,.005,-.022,.02,.036,.024)
 const thumb=add(hand,undefined,-s*.014,.021,-.03)
 oval(thumb,skin,0,-.021,0,.014,.034,.014)
 oval(thumb,skin,s*.003,-.049,.003,.012,.022,.012)
 const fingers=[.074,.082,.076,.059].map((length,i)=>{
  const finger=add(hand,undefined,0,-.029+(i===3?.009:0),(i-1.5)*.021)
  const r=[.0105,.011,.01,.009][i]
  mesh(finger,phalanx,skin,0,-length*.26,0).scale.set(r,length*.184,r)
  const tip=add(finger,undefined,0,-length*.54,0)
  mesh(tip,phalanx,skin,0,-length*.19,0).scale.set(r*.91,length*.142,r*.91)
  return {finger,tip}
 })
 return {hand,pose(grip){
  thumb.rotation.set(.62-1.09*grip,0,-s*(.45+.22*grip))
  fingers.forEach(({finger,tip},i)=>{
   finger.rotation.set((1.5-i)*.046*(1-grip),0,-s*(.09+.055*i+grip*.96))
   tip.rotation.z=-s*(.28+.05*i+grip*1.19)
  })
 }}
}
// Classic uniforms share the student skeleton and the existing backpack.
const navy=0x141c32,coal=0x202126,sunflower=0xffd316
function classicJersey(torso,tw,td,summer){
 const top=add(torso),base=summer?white:sunflower,dark=summer?navy:coal
 const rings=[[-.079,.218],[-.035,.226],[.13,.205],[.23,.219],[.32,.232],[.405,.23],[.47,.194],[.508,.118],[.514,.082]]
 profile(top,base,[[-.08,0],...rings,[.515,0]].map(([y,r])=>[y,r*tw]),td)
 // Raglan panels wrap around the shoulders from the underarm up to the collar.
 for(const side of [-1,1]){
  const vertices=[],indices=[]
  rings.slice(3).forEach(([y,r],j)=>{
   const angle=[.08,.52,.83,1.07,1.18,1.3][j]
   for(let k=0;k<=16;k++){
    const a=(k/8-1)*angle
    vertices.push(side*(r*tw+.009)*Math.cos(a),y,(r*tw*td+.008)*Math.sin(a))
    const i=j*17+k
    if(j&&k)indices.push(i-18,i-17,i,i-18,i,i-1)
   }
  })
  const patch=new T.BufferGeometry()
  patch.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  patch.setIndex(indices);patch.computeVertexNormals()
  const panel=mesh(top,patch,dark)
  panel.material=panel.material.clone();panel.material.side=T.DoubleSide
  arc(top,base,.009,[[side*.108*tw,.513,0],[side*.174*tw,.49,0],[side*.222*tw,.472,0],[side*.262*tw,.444,0]])
 }
 if(summer){
  profile(top,white,[[.476,.121],[.52,.108],[.553,.096],[.55,.077]],.9)
  for(const side of [-1,1]){
   const lapel=cube(top,white,side*.064,.493,-.097,.078,.102,.016)
   lapel.rotation.set(.43,side*-.36,side*-.57)
   for(const offset of [.019,.032])cube(lapel,navy,side*offset,0,-.009,.005,.102,.003)
  }
  cube(top,0xe2e0d7,0,.403,-.235*tw*td,.026,.137,.009)
  for(const y of [.445,.398,.351])oval(top,white,0,y,-.235*tw*td-.008,.007)
 }else{
  profile(top,coal,[[.48,.114],[.504,.122],[.581,.105],[.587,.085],[.5,.074]],.91)
  profile(top,coal,[[-.089,0],[-.085,.22*tw],[-.037,.23*tw],[-.031,0]],td+.025)
  arc(top,0xf1f0e8,.0065,rings.slice(0,7).map(([y,r])=>[0,y,-r*tw*td-.006]).concat([[0,.51,-.115],[0,.58,-.1]]))
  oval(top,metal,0,.542,-.114,.009,.023,.006)
 }
 // Three-loop chest emblem.
 for(let j=0;j<3;j++){
  const a=j*2*pi/3
  mesh(top,new T.TorusGeometry(.011,.0024,5,14),summer?0xb1484e:0x483919,-.089*tw+.009*Math.sin(a),.359+.009*Math.cos(a),-.222*td)
 }
 return top
}
function student(root,girl,view,style=0,wardrobe){
 const tw=girl?.86:.94,td=girl?.61:.66
 const torso=add(root),bike=cycle(root)
 const hair=girl?0x2f212c:0x211d26
 const winter=add(torso)
 let outfit='winter'
 profile(winter,lime,[[-.085,0],[-.08,.22*tw],[-.04,.229*tw],[.13,.204*tw],[.22,.221*tw],[.32,.234*tw],[.34,0]],td)
 profile(winter,ink,[[-.088,0],[-.082,.22*tw],[-.052,.228*tw],[-.045,0]],td+.004)
 profile(winter,green,[[.285,0],[.305,.236*tw],[.405,.234*tw],[.485,.186*tw],[.515,.118*tw],[.52,0]],td+.015)
 profile(winter,white,[[.288,0],[.296,.239*tw],[.312,.239*tw],[.318,0]],td+.017)
 jacketHood(winter,tw,td)
 bar(winter,0x6aa331,.0075,[0,-.05,-.234*td-.006],[0,.48,-.22*td-.008])
 // Zipper pull and slanted pocket welts.
 oval(winter,metal,0,.445,-.22*td-.016,.012,.025,.007)
 for(const s of [-1,1])bar(winter,0x76ad33,.006,[s*.117,.045,-.196*td],[s*.165,.154,-.160*td])
 // Circular teal-and-white school crest on left chest.
 oval(winter,white,-.105*tw,.398,-.218*td-.012,.038,.038,.010)
 oval(winter,0x179c98,-.105*tw,.398,-.224*td-.012,.028,.028,.008)
 oval(winter,white,-.105*tw,.398,-.229*td-.012,.010,.018,.004)
 const tops={winter,summer:classicJersey(torso,tw,td,true),autumn:classicJersey(torso,tw,td,false)}
 // NPCs are rendered as individual instances, so set visibility on each mesh.
 wardrobe.push(choice=>{
  outfit=choice
  for(const [id,group] of Object.entries(tops))group.traverse(o=>o.visible=id===choice)
 })
 // Backpack worn on torso back with contoured straps & optional charm.
 const bag=backpack(torso,girl,tw,td,style)
 // Natural neck & sculpted head.
 mesh(torso,new T.CylinderGeometry(.062,.072,.13,16),skin,0,.555,0)
 const head=add(torso,undefined,0,.726,-.012)
 head.scale.set(.64,.68,.72)
 oval(head,skin,0,-.01,-.005,.175,.207,.171)
 oval(head,skin,0,-.034,-.166,.018,.038,.022)
 oval(head,0xe4a57b,0,-.052,-.18,.021,.014,.015)
 const lids=add(head,undefined,0,-.008,0)
 if(view)add(head,view,0,-.01,-.166)
 // Clean layered hair silhouette with 3 distinct boy & 3 distinct girl styles.
 tag(oval(head,hair,0,.065,.038,.200,.196,.182),'hair')
 tag(oval(head,hair,0,.134+(style===1&&!girl?.018:0),-.028,.194+(style===2?.014:0),.132+(style===1&&!girl?.018:0),.162),'hair')
 tag(oval(head,hair,0,-.01,.095,.166,.122,.092),'hair')
 if(!girl&&style===1){
  // Slightly taller textured front-swept spiky crown.
  tag(oval(head,hair,-.045,.205,-.065,.068,.062,.095),'hair').rotation.set(-.35,0,.32)
  tag(oval(head,hair,.035,.212,-.075,.072,.056,.092),'hair').rotation.set(-.38,0,-.24)
  tag(oval(head,hair,0,.192,-.122,.095,.052,.064),'hair').rotation.x=-.45
 }else if(!girl&&style===2){
  // Fuller fluffy side-parted volume.
  tag(oval(head,hair,-.058,.168,-.045,.138,.098,.146),'hair')
  tag(oval(head,hair,.085,.142,-.055,.118,.082,.128),'hair')
 }
 for(let i=-2;i<=2;i++){
  const x=i*.042
  const bTilt=girl?(style===2?.14:-.38):(style===2?-.32:style===1?.38:.24)
  tag(oval(head,hair,x,.118+Math.abs(i)*.007,-.154+i*i*.008,.048+(style===2?.008:0),.092+(style===2?.012:0),.038),'hair').rotation.z=bTilt
 }
 for(const s of [-1,1]){
  oval(head,skin,s*.17,-.016,0,.032,.046,.028)
  oval(head,0xd99570,s*.187,-.015,-.014,.013,.026,.011)
  if(girl){
   const lockH=style===2?.165:.115
   const lock=tag(oval(head,hair,s*(style===2?.168:.156),style===2?-.075:-.025,style===2?-.025:-.068,style===2?.040:.026,lockH,.052),'hair')
   lock.rotation.z=s*(style===2?-.08:.10)
  }else{
   tag(oval(head,hair,s*.162,style===2?.008:.024,-.045,.026,style===2?.084:.056,.054),'hair')
  }
  // Bright glossy eyes with twin catchlights, eyebrows & soft blush cheeks.
  oval(lids,0xfffdf6,s*.066,0,-.156,.028,.016,.012)
  oval(lids,0x1f1713,s*.066,-.002,-.166,.014,.015,.008)
  oval(lids,white,s*.062,.004,-.173,.0045)
  oval(lids,white,s*.073,-.009,-.172,.0028)
  tag(bar(head,hair,.0065,[s*.044,.035,-.158],[s*.086,.038+(girl?.006:0),-.150]),'hair')
  oval(head,0xf2ab86,s*.099,-.059,-.131,.023,.009,.006)
 }
 // Slim glasses on style 1 (both boy & girl).
 if(style===1){
  const gCol=girl?0x7c5a44:0x2b2d34
  for(const s of [-1,1]){
   const rim=mesh(head,new T.TorusGeometry(.044,.006,6,18),gCol,s*.066,-.005,-.176)
   rim.scale.set(1.06,.86,1)
   bar(head,gCol,.004,[s*.112,-.002,-.172],[s*.170,.008,-.018])
  }
  bar(head,gCol,.0045,[-.022,-.002,-.176],[.022,-.002,-.176])
 }
 arc(head,0x9e5147,.004,[[-.038,-.094,-.154],[0,-.101,-.161],[.038,-.094,-.154]])
 // Hair back accessories: high ponytail (girl 0), twin low pigtails (girl 1), shoulder bob + clip (girl 2).
 const tail=add(head,undefined,0,.122,.152)
 const twinTails=[]
 if(girl&&style===0){
  tag(oval(tail,0xf27d6e,0,0,0,.068,.062,.054),'hairAcc')
  tag(oval(tail,hair,0,-.09,.072,.088,.175,.076),'hair').rotation.x=-.42
  tag(oval(tail,hair,0,-.22,.135,.060,.125,.058),'hair').rotation.x=-.34
 }else if(girl&&style===1){
  for(const s of [-1,1]){
   const pt=add(head,undefined,s*.165,-.03,.118)
   tag(oval(pt,0x5da4d8,0,0,0,.048,.044,.042),'hairAcc')
   tag(oval(pt,hair,s*.032,-.105,.045,.054,.128,.054),'hair').rotation.set(-.26,0,s*.22)
   tag(oval(pt,hair,s*.058,-.205,.082,.038,.092,.042),'hair').rotation.set(-.20,0,s*.16)
   twinTails.push(pt)
  }
 }else if(girl&&style===2){
  // Neat rounded shoulder-length bob cut + cute side hair clip.
  tag(oval(head,hair,0,-.062,.108,.208,.168,.125),'hair')
  tag(oval(head,hair,0,-.132,.116,.196,.092,.108),'hair')
  tag(cube(head,0xf2c14e,-.118,.082,-.142,.068,.022,.016),'hairAcc').rotation.z=.32
 }
 // The waistband bridges the jacket hem and both trouser legs.
 oval(torso,ink,0,-.052,0,.19*tw,.102,.116)
 const sides=[-1,1].map((s,i)=>{
  const leg={side:s,wardrobe,part:'leg'},armTrim={side:s,wardrobe,part:'arm'}
  const thigh=taperLimb(root,ink,.083,.072,leg),shin=taperLimb(root,ink,.073,.052,leg)
  const shoulder=new V(.206*tw*s,.414,0)
  const upper=taperLimb(torso,green,.066,.056,armTrim),sleeve=taperLimb(torso,lime,.055,.046,armTrim)
  const short=mesh(torso,new T.CylinderGeometry(.065,.073,1,16),navy)
  arc(short,white,.009,[[s*.072,-.5,0],[s*.07,0,0],[s*.065,.49,0]])
  const cuff=oval(torso,white,0,0,0,.048,.018,.048)
  const cap=oval(torso,green,...shoulder.toArray(),.068)
  wardrobe.push(choice=>{
   cap.material=fabric(choice==='winter'?green:choice==='summer'?navy:coal)
   cuff.material=fabric(choice==='winter'?white:coal)
   cuff.visible=choice!=='summer'
   short.traverse(o=>o.visible=choice==='summer')
  })
  const {hand,pose:curl}=studentHand(torso,s)
  const shoe=add(root)
  for(let i=0;i<3;i++)bar(shoe,0xb3c2cb,.004,[-.031,.039-i*.002,-.04-i*.019],[.031,.039-i*.002,-.04-i*.019])
  oval(shoe,white,0,-.012,-.038,.076,.056,.142)
  oval(shoe,0xd1dce6,0,-.048,-.038,.079,.026,.146)
  tag(oval(shoe,girl?0xe27d6e:0x3f7894,0,.008,.052,.056,.030,.044),'shoeAcc')
  tag(oval(shoe,girl?0xe27d6e:0x3f7894,0,-.006,-.098,.052,.024,.040),'shoeAcc')
  return (phase,amount,ride,run=0,first,step,jump)=>{
   const swing=Math.sin(phase)*s*amount
   const hip=new V(s*.095*tw+torso.position.x,torso.position.y-.034,torso.position.z)
   shoe.rotation.x=0
   const foot=shoe.position
   if(ride){
    foot.set(s*.126,.399+s*.15*Math.cos(phase),.034-s*.15*Math.sin(phase))
    bike.pedals[i](foot)
    foot.x=s*T.MathUtils.lerp(.265,.126,amount*amount)
    foot.y=T.MathUtils.lerp(.074,foot.y,amount)
    foot.z=T.MathUtils.lerp(-.08,foot.z,amount)
   }else if(step){
    const p=step(s)
    shoe.rotation.x=0
    foot.set(s*.106*tw,.074+p.y,-p.forward)
   }else{
    const stride=.72+.58*run,contact=1.04-.44*run
    const u=(phase/pi+(s<0?0:1)+contact/2)%2
    const recovery=Math.max(0,(u-contact)/(2-contact))
    const lift=Math.sin(pi*recovery)*amount
    const reach=stride*(contact/2-u+2*T.MathUtils.smoothstep(recovery,0,1))
    const roll=u<contact?.15*(1-T.MathUtils.smoothstep(u,0,.18))-.28*T.MathUtils.smoothstep(u,contact-.22,contact)
     :T.MathUtils.lerp(-.28,.15,recovery)
    const pitch=roll*amount-lift*(.12+.34*run+.29*Math.cos(pi*recovery))
    shoe.rotation.x=pitch
    const sole=Math.abs(Math.sin(pitch))*(pitch<0?.14:.08)
    foot.set(s*.093*tw,.08+sole+lift*(.09+.16*run+.09*run*Math.cos(pi*recovery)),-reach*amount)
    foot.z+=.12*run*lift
   }
   const airB=jump&&!ride?T.MathUtils.clamp((jump.y||0)/.16,0,1):0
   const airDir=jump&&!ride?T.MathUtils.clamp((jump.vy||0)/5.4,-1,1):0
   const rec=jump&&!ride?(jump.recoil||0):0
   if(airB>.001){
    const lead=Math.sin(phase)>=0?1:-1
    const isLead=s*lead>0
    const tuckY=.08+(.28+(isLead?.10:-.02))*(.65+.35*Math.max(0,airDir))
    const tuckZ=(isLead?-.14:.16)*(.7+.3*Math.abs(airDir))
    foot.x=T.MathUtils.lerp(foot.x,s*.105*tw,airB)
    foot.y=T.MathUtils.lerp(foot.y,tuckY,airB)
    foot.z=T.MathUtils.lerp(foot.z,tuckZ,airB)
    shoe.rotation.x=T.MathUtils.lerp(shoe.rotation.x,-.34,airB)
   }
   // Two equal leg segments solve towards the ankle, knee bends forward.
   const delta=foot.clone().sub(hip),d=Math.min(.82,delta.length())
   const knee=hip.clone().lerp(foot,.5).addScaledVector(new V(0,-delta.z,delta.y),Math.sqrt(Math.max(0,.413**2-d*d/4))/Math.max(.001,d))
   thigh(hip,knee);shin(knee,foot)
   const wrist=hand.position,elbow=new V()
   curl(ride?1:airB>.2?.35:.62*run)
   if(ride){
    wrist.set(s*.231,1.037,.04).applyQuaternion(bike.fork.quaternion).add(bike.fork.position)
    wrist.sub(torso.position).applyAxisAngle(new V(1,0,0),-torso.rotation.x)
    elbow.lerpVectors(shoulder,wrist,.51)
    elbow.x+=s*.038;elbow.z+=.112;elbow.y-=.095
    hand.rotation.set(pi/2,s*pi/2,0)
    hand.quaternion.premultiply(bike.fork.quaternion).premultiply(torso.quaternion.clone().invert())
   }else{
    let arm=-.08-.30*run-(.43+.22*run)*swing
    let bend=.20+.16*amount+1.08*run-.12*swing+(first?.18:0)*Math.max(0,-swing)
    if(airB>.001||rec>.005){
     arm=T.MathUtils.lerp(arm,-.28+.44*airDir,airB)-.22*rec
     bend=T.MathUtils.lerp(bend,.58+.14*Math.max(0,airDir),airB)+.28*rec
    }
    const flare=s*(.056+.14*airB+.04*rec)
    elbow.set(shoulder.x+flare,shoulder.y-.295*Math.cos(arm),-.295*Math.sin(arm))
    wrist.set(elbow.x-s*(.012+.046*run)+s*.06*airB,elbow.y-.272*Math.cos(arm+bend),elbow.z-.272*Math.sin(arm+bend))
    hand.rotation.set(arm+bend,0,0)
   }
   const cuffPt=wrist.clone().lerp(elbow,.18)
   cuff.quaternion.setFromUnitVectors(up,elbow.clone().sub(wrist).normalize())
   if(outfit==='summer'){span(short,shoulder,shoulder.clone().lerp(elbow,.76),1);alignSeam(short)}
   upper(shoulder,elbow);sleeve(elbow,cuffPt);cuff.position.copy(cuffPt)
  }
 })
 return (t,phase,amount,ride,flight,remaining,run=0,first=false,lean=0,steer=0,step,jump=null)=>{
  bike.fork.rotation.y=steer
  head.visible=!first
  bike.frame.visible=ride
  const airB=jump&&!ride?T.MathUtils.clamp((jump.y||0)/.16,0,1):0
  const airDir=jump&&!ride?T.MathUtils.clamp((jump.vy||0)/5.4,-1,1):0
  const rec=jump&&!ride?(jump.recoil||0):0
  if(ride)for(const w of bike.wheels)w.rotation.x=-phase*2.6
  if(ride)torso.position.set(0,T.MathUtils.lerp(.89,.993,amount),T.MathUtils.lerp(-.095,.15,amount))
  else torso.position.set(-.025*amount*Math.cos(phase),
   .89+amount*((.021-.06*run)*Math.cos(2*phase)-.012*run)+.003*(1-amount)*Math.sin(2.6*t)+.03*airB-.09*rec,0)
  torso.rotation.x=ride?T.MathUtils.lerp(-.12,-.39,amount):-amount*(.082+.20*run)-.18*lean+airB*(-.10-.09*airDir)-.08*rec
  if(step){
   torso.position.y-=.055*amount
   torso.rotation.x-=step.lean
  }
  torso.rotation.z=ride?0:(.032+.015*run)*amount*Math.sin(phase)
  torso.rotation.y=ride?0:-(.09+.055*run)*amount*Math.sin(phase-.12)
  const idle=ride||first?0:1-amount
  lids.scale.y=1-.965*Math.pow(Math.max(0,Math.cos(1.63*t+.38*Math.sin(t))),175)
  head.rotation.y=-.74*torso.rotation.y+.12*idle*Math.sin(t*1.24)
  head.position.y=.706+.006*idle*Math.sin(2.9*t)-(ride?0:.045*lean)
  head.position.z=-.012-(ride?0:.115*lean)
  head.rotation.x=-torso.rotation.x*.8+.02*Math.sin(t*2)
  tail.rotation.x=(.22+.24*run)*amount*Math.cos(phase*2)+.26*run+.05*Math.sin(t*2.4)-airDir*.34*airB+.15*rec
  tail.rotation.z=(.08+.06*run)*amount*Math.sin(phase)
  for(const pt of twinTails){
   pt.rotation.x=(.18+.22*run)*amount*Math.cos(phase*2)+.20*run+.04*Math.sin(t*2.4)-airDir*.36*airB+.16*rec
   pt.rotation.z=(.07+.05*run)*amount*Math.sin(phase)
  }
  // Lively subtle backpack bounce & girl charm sway + jump lag.
  bag.pack.position.y=.24+(.012+.018*run)*amount*Math.sin(phase*2)-airDir*.026*airB+.015*rec
  bag.pack.rotation.x=ride?-.04:-(.035+.05*run)*amount*Math.cos(phase*2)-airDir*.08*airB
  if(bag.charm)bag.charm.rotation.z=(.18+.18*run)*amount*Math.sin(phase-.4)+.06*Math.sin(t*3)+airB*.22*Math.sin(t*9)
  sides.forEach(f=>f(phase,amount,ride,run,first,step,jump))
 }
}

const cheekZ=x=>-.162+4.25*x*x

// Paint the belly and the shading on one surface so no shells intersect.
function babySkin(body){
 // Sections from the reference views: height, half-width, back and front depths.
 const sections=[
  [-.04,0,.034,-.034],[-.035,.081,.116,.057],[.004,.19,.213,.18],
  [.085,.278,.283,.269],[.173,.316,.311,.31],[.254,.325,.312,.321],
  [.371,.311,.286,.287],[.489,.271,.26,.218],[.579,.231,.245,.162],
  [.657,.18,.224,.136],[.727,.157,.207,.14],[.785,.146,.19,.145],
  [.817,.143,.18,.146],[.844,.14,.171,.146],[.871,.136,.16,.145],
  [.901,.129,.146,.142],[.936,.112,.122,.115],[.968,.078,.083,.084],
  [.985,.035,.038,.041],[.989,.012,.011,.016],[.99,0,-.002,.002]]
 const outline=new T.SplineCurve(sections.map(([y,r])=>new T.Vector2(r,y)))
 const depths=new T.SplineCurve(sections.map(([,,b,f])=>new T.Vector2(b,f)))
 const rows=180,cols=128,geo=new T.LatheGeometry(outline.getPoints(rows),cols)
 const pos=geo.attributes.position,colors=[],cream=new T.Color(0xffdb9b),amber=new T.Color(0xefab50),yellow=new T.Color(gold),peach=new T.Color(0xffcea2)
 const smooth=T.MathUtils.smoothstep
 const offsets=depths.getPoints(rows),smiling=pos.clone()
 for(let i=0;i<=cols;i++){
  const facing=-Math.cos(2*pi*i/cols)
  for(let j=0;j<=rows;j++){
   const k=i*(rows+1)+j,x=pos.getX(k),y=pos.getY(k)
   const {x:back,y:front}=offsets[j]
   // Keep the slight chin recess and taper the projecting lips into the cheeks.
   const lip=Math.exp(-((y-.833)**2)/.00042-((x/.074)**2))*Math.max(0,facing)
   pos.setZ(k,(back-front-(back+front)*facing)/2-.048*Math.exp(-((y-.834)**2)/.0026-((x/.11)**2))*Math.max(0,facing))
   // Recess the muzzle behind the open mouth, retaining the chin and cheeks.
   const recess=smooth(facing,.14,.51)*smooth(y,.578,.70)*(1-smooth(y,.896,.96))
   smiling.setZ(k,T.MathUtils.lerp(pos.getZ(k),cheekZ(x),recess))
   const patch=(x/.287)**2+((y-.356)/.228)**2
   const c=amber.clone().lerp(yellow,smooth(y,.04,.69))
   c.lerp(cream,(1-smooth(patch,.87,1.12))*smooth(facing,0,.42))
   c.lerp(peach,lip*.72)
   colors.push(c.r,c.g,c.b)
  }
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setAttribute('position',smiling)
 geo.computeVertexNormals()
 geo.morphAttributes.normal=[geo.attributes.normal.clone()]
 geo.setAttribute('position',pos)
 geo.morphAttributes.position=[smiling]
 geo.computeVertexNormals()
 return add(body,new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.84})))
}

const paw=0x6c6045
// Sweep rounded, tapering arms through the moving shoulder, elbow and wrist.
function babyArm(body,s){
 const rings=32,n=24,geo=new T.BufferGeometry(),indices=[]
 const pos=new T.BufferAttribute(new Float32Array((rings+1)*n*3),3)
 for(let i=0;i<rings;i++)for(let j=0;j<n;j++){
  const a=i*n+j,b=i*n+(j+1)%n
  indices.push(a,b,a+n,b,b+n,a+n)
 }
 geo.setIndex(indices);geo.setAttribute('position',pos)
 const colors=[],cRoot=new T.Color(0xf8c258),cMid=new T.Color(gold),cPaw=new T.Color(paw)
 for(let i=0;i<=rings;i++){
  const t=i/rings
  const c=cRoot.clone().lerp(cMid,T.MathUtils.smoothstep(t,0,.22)).lerp(cPaw,T.MathUtils.smoothstep(t,.74,.98))
  for(let j=0;j<n;j++)colors.push(c.r,c.g,c.b)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const arm=add(body,new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.84})))
 arm.frustumCulled=false
 const shoulder=new V(s*.108,.565,.022)
 const blendN=new V(s*.80,.56,.05).normalize(),tmpN=new V()
 const path=new T.CatmullRomCurve3([shoulder,new V(),new V(),new V(),new V()])
 const axis=new V(),side=new V(),point=new V()
 return (elbow,wrist)=>{
  path.points[1].lerpVectors(shoulder,elbow,.44).addScaledVector(new V(s,1,0),.022)
  path.points[2].copy(elbow)
  path.points[3].lerpVectors(elbow,wrist,.48).y-=.018
  path.points[4].copy(wrist)
  for(let i=0;i<=rings;i++){
   const t=i/rings,tangent=path.getTangent(t)
   path.getPoint(t,point)
   if(i===0)axis.set(0,1,0).cross(tangent).normalize()
   else axis.crossVectors(side,tangent).normalize()
   side.crossVectors(tangent,axis)
   const radius=(.084-.034*T.MathUtils.smoothstep(t,.42,1))*Math.sqrt(Math.min(1,t*18+.10))
   for(let j=0;j<n;j++){
    const angle=j*2*pi/n,a=radius*Math.cos(angle),b=radius*Math.sin(angle)
    pos.setXYZ(i*n+j,point.x+a*axis.x+b*side.x,point.y+a*axis.y+b*side.y,point.z+a*axis.z+b*side.z)
   }
  }
  pos.needsUpdate=true;geo.computeVertexNormals()
  const norm=geo.attributes.normal
  for(let i=0;i<=rings;i++){
   const t=i/rings
   if(t>=.28)break
   const w=1-T.MathUtils.smoothstep(t,0,.28)
   for(let j=0;j<n;j++){
    const k=i*n+j
    tmpN.fromBufferAttribute(norm,k).lerp(blendN,w*.85).normalize()
    norm.setXYZ(k,tmpN.x,tmpN.y,tmpN.z)
   }
  }
  norm.needsUpdate=true
 }
}
// Draw curved bands on the same cheek surface as the smiling morph.
function smile(body){
 const face=add(body),jaw=add(face,undefined,0,.866,0)
 function band(width,top,bottom,color,depth){
  const geo=new T.PlaneGeometry(2,1,64,1),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
   const u=p.getX(i),x=u*width
   p.setXYZ(i,x,p.getY(i)>0?top(u):bottom(u),cheekZ(x)-depth)
  }
  geo.computeVertexNormals()
  add(jaw,new T.Mesh(geo,new T.MeshStandardMaterial({color,side:T.BackSide})))
 }
 const edge=u=>Math.sqrt(Math.max(0,1-u*u))
 band(.104,u=>-.04+.04*edge(u),u=>-.04-.12*edge(u)**1.53,0x351318,.0015)
 band(.088,u=>-.009-.024*u*u,u=>-.026-.016*u*u-.004*Math.abs(Math.sin(4*pi*u)),0xfff3df,.003)
 band(.047,u=>-.133+.025*edge(u),u=>-.133-.022*edge(u),0xe77271,.003)
 for(const s of [-1,1]){
  const lid=[[.047,.894],[.068,.906],[.088,.907],[.111,.887]]
  arc(face,0x442217,.005,lid.map(([x,y])=>[s*x,y,cheekZ(x)-.003]))
 }
 return {face,jaw}
}
function baby(root,girl,view){
 // Bank about the belly so the feet follow the turn without sliding off the hips.
 const pivot=add(root,undefined,0,.66,0),rig=add(pivot,undefined,0,-.66,0)
 const body=add(rig,undefined,0,.39,0),skin=babySkin(body)
 const eyes=add(body),{face,jaw}=smile(body)
 add(body,view,0,.895,-.178)
 const mouth=add(body)
 // Deadpan subtle horizontal slit tucked under the softly protruding snout (Fig. 5).
 arc(mouth,0x4b2c25,.0024,[[-.050,.831,-.167],[-.028,.833,-.188],[0,.834,-.195],[.028,.833,-.188],[.050,.831,-.167]])
 oval(mouth,0x381f1e,0,.833,-.194,.022,.0026,.0016)
 const sides=[-1,1].map(s=>{
  // Soft matte sage-olive sclera eyes matching Fig. 5 turnaround sheet (no blush!).
  const eye=add(eyes,undefined,.084*s,.898,-.108)
  eye.rotation.y=-s*.56
  eye.rotation.z=-s*.24
  oval(eye,0x9ba97d,0,0,0,.039,.043,.025)
  oval(eye,0x11100d,-s*.010,-.003,-.022,.021,.022,.009)
  oval(eye,white,-s*.015,.006,-.029,.0038)
  const arm=babyArm(body,s),hand=add(body)
  oval(hand,paw,0,0,0,.054,.048,.036)
  for(let i=-1;i<=1;i++)oval(hand,paw,-s*(.059-.007*i*i),.022*i,-.014,.046,.013,.017).rotation.z=s*(.18-.082*i)
  oval(hand,paw,-s*.038,.045,-.005,.037,.013,.017).rotation.z=-s*.26
  const leg=add(rig,undefined,s*.152,.43,0)
  const calf=profile(leg,gold,[[-.38,0],[-.344,.032],[-.275,.054],[-.146,.092],[-.022,.100],[.045,.074],[.105,0]],.93)
  const tones=[],{position:vertices,normal}=calf.geometry.attributes
  for(let i=0;i<vertices.count;i++){
   const y=vertices.getY(i)
   // Match the underside shading at the hip without locking the leg to the body.
   const x=leg.position.x+vertices.getX(i),z=vertices.getZ(i)
   const blend=T.MathUtils.smoothstep(y-.055*(Math.abs(x)/.27)**2,-.16,-.055)
   const hipNormal=new V(x,-.31,z-.025).normalize()
   new V().fromBufferAttribute(normal,i).lerp(hipNormal,blend).normalize().toArray(normal.array,i*3)
   const c=new T.Color(paw).lerp(new T.Color(0xefab50),T.MathUtils.smoothstep(y,-.34,-.20))
   tones.push(c.r,c.g,c.b)
  }
  calf.geometry.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  calf.material=skin.material
  const foot=add(leg,undefined,0,-.379,0)
  foot.rotation.y=-s*.21
  // Flat, sleek duck-like 3-toed feet matching Fig. 5 detail view.
  oval(foot,paw,0,-.010,-.032,.074,.032,.112)
  oval(foot,paw,0,.008,.004,.044,.036,.054)
  for(let i=-1;i<=1;i++)oval(foot,paw,.046*i,-.018,-.108+.015*i*i,.028,.020,.072)
  return (t,phase,amount,flight,ha,pulse,run=0,step)=>{
   eye.scale.y=1-.93*Math.pow(Math.max(0,Math.cos(1.78*t)),180)
   const swing=s*Math.sin(phase)*amount,lift=Math.max(0,s*Math.cos(phase))*amount
   leg.rotation.x=(.58+.16*run)*swing
   leg.rotation.z=0
   leg.position.y=.43+(body.position.y-.39)+(.042+.028*run)*lift-.14*(1-Math.cos(leg.rotation.x))
   foot.rotation.x=-(.74+.14*run)*leg.rotation.x-(.20+.08*run)*lift
   if(step){
    const p=step(s)
    leg.rotation.x=Math.asin(T.MathUtils.clamp(p.forward/.379,-1,1))
    leg.position.y=.042+p.y+.379*Math.cos(leg.rotation.x)
    foot.rotation.x=-leg.rotation.x
   }
   if(flight){
    const {speed,rise,lift:h}=flight
    const sp=Math.min(1.25,speed),glide=T.MathUtils.clamp(sp,0,1)
    const kick=s*Math.sin(phase*1.65+.65)
    const hoverX=-.38+.26*kick
    const flyX=-.76-.22*sp+.18*kick-.12*rise
    leg.rotation.x=h*T.MathUtils.lerp(hoverX,flyX,glide)
    leg.rotation.z=s*h*(.09+.05*Math.cos(phase)-.04*glide)
    leg.position.y=.43+h*(.025+.025*kick)
    foot.rotation.x=-h*(.58+.16*glide+.12*s*Math.sin(phase*1.65))
   }
   const elbow=new V(s*.297,.399,-.132),wrist=hand.position
   wrist.set(s*.151,.307,-.319)
   hand.rotation.set(0,-s*.28,0)
   if(flight&&!ha){
    const {lift:h,speed,bank,rise}=flight
    const glide=T.MathUtils.clamp(speed,0,1)
    const stroke=phase+s*.22,flap=Math.sin(stroke),trail=Math.sin(stroke-.72)
    // Graceful 3D paddling oval when hovering -> swept-back undulating glider wings when soaring forward.
    const hoverEl=new V(s*(.34+.045*flap),.49+.12*flap+.04*s*bank,-.05+.11*Math.cos(stroke))
    const hoverWr=new V(s*(.47+.055*trail),.48+.22*trail+.06*s*bank,-.09+.20*Math.cos(stroke-.72))
    const flyEl=new V(s*(.33+.03*flap),.46+.06*flap+.04*s*bank+.05*rise,.14+.06*Math.cos(stroke))
    const flyWr=new V(s*(.48+.05*trail),.38+.09*trail+.07*s*bank+.08*rise,.32+.08*Math.cos(stroke-.72))
    elbow.lerp(hoverEl.lerp(flyEl,glide),h)
    wrist.lerp(hoverWr.lerp(flyWr,glide),h)
    hand.rotation.set(
     h*T.MathUtils.lerp(-.9+.36*flap,-1.35+.20*trail,glide),
     -s*(.28+h*T.MathUtils.lerp(1.4,2.1,glide)),
     s*h*(.26-.42*trail),'YXZ'
    )
   }else if(ha){
    const press=Math.sin(pulse+s*.36)
    elbow.set(s*(.299+.017*press),.395+.036*press,-.16)
    wrist.set(s*(.164+.014*press),.323+.026*press+.009*s,-.314+.012*press)
    hand.rotation.z=s*(.13+.105*press)
   }else if(amount){
    // Relaxed curved arm swing -> energetic higher pumping arms when running.
    const lead=s*Math.sin(phase+.2),trail=s*Math.sin(phase-.2)
    elbow.lerp(new V(s*(.33+.025*run),.39+.045*lead*lead+.03*run,(.18+.06*run)*lead+.05*run),amount)
    wrist.lerp(new V(s*(.37-.04*trail*trail-.02*run),.165+.15*run+(.14+.04*run)*trail*trail-.03*trail,(.33+.11*run)*trail-.045-.05*run),amount)
    hand.rotation.set(-(.88+.25*run)*trail*amount,-s*.28,s*amount*(1.15+.14*lead),'XYZ')
   }
   arm(elbow,wrist)
  }
 })
 return (t,phase,amount,ride,flight,remaining,run=0,first=false,lean=0,steer=0,step)=>{
  const ha=remaining>0,elapsed=3-remaining
  const strength=ha?T.MathUtils.smoothstep(elapsed,0,.32)*T.MathUtils.smoothstep(remaining,0,.32):0
  const pulse=elapsed*17+.62*Math.sin(elapsed*5),beat=Math.sin(pulse)
  const rocking=Math.sin(elapsed*5.9-.9)
  eyes.visible=mouth.visible=!first&&!ha
  face.visible=!first&&ha
  skin.morphTargetInfluences[0]=ha?1:0
  jaw.scale.y=.22+strength*(.64+.16*beat+.08*rocking)
  const h=flight?.lift||0
  const sp=flight?Math.min(1.25,flight.speed):0
  if(flight&&!ha){
   const {bank,rise}=flight
   const bob=T.MathUtils.lerp(.13*Math.sin(t*2.6),.07*Math.sin(phase-.45),T.MathUtils.clamp(sp,0,1))
   pivot.position.y=.66+h*bob
   pivot.rotation.set(
    h*(-.26-.64*sp+.28*rise+.05*Math.sin(phase-.4)),
    h*.06*Math.sin(phase*.72),
    h*(.56*bank+.06*Math.sin(t*2.1)),'ZXY'
   )
  }else{
   pivot.position.y=.66
   pivot.rotation.set(0,0,-(.095+.065*run)*Math.sin(phase)*amount)
  }
  body.rotation.x=ha?strength*(.205+.205*rocking+.064*beat):-amount*(.105+.165*run)-(flight?0:.42*lean)
  body.rotation.y=ha?.081*strength*Math.sin(elapsed*5):-(.145+.065*run)*amount*Math.sin(phase)
  body.rotation.z=ha?.092*strength*Math.sin(elapsed*4):.045*amount*Math.cos(phase)
  body.position.y=.39+(ha?strength*(.015*beat-.022*(1-rocking)):(.024+.022*run)*Math.abs(Math.sin(phase))*amount)
  body.scale.z=1+(ha?strength*.041*beat:.011*Math.sin(t*3))
  if(step){
   pivot.rotation.z*=.35
   body.rotation.x-=step.lean
  }
  sides.forEach(f=>f(t,phase,amount,flight,ha,pulse,run,step))
 }
}
// Use the player rig for pedestrians and cyclists, with shared low-poly geometry.
// X/Z coordinates are straight, unobstructed stretches on the walk grid.
export function campusStudents(scene,camera,frustum,wardrobe){
 const paths=[
  ['z',85.7,85,284,1.42],['z',121,85,284,1.36],['z',-36.7,83,244,1.48],
  ['x',316,76,135,1.28],['x',43.3,-130,-48,1.38],['z',169,-70,35,1.32],
  ['z',87.8,81,255,4.6],['z',118.8,81,255,4.9],['z',-39.1,83,249,4.4],
  ['x',40.8,-138,-48,4.5],['z',225,-17,180,4.7]
 ]
 const routes=Array.from({length:47},(_,j)=>paths[j<34?j%6:6+(j-34)%5])
 const batches=new Map(),material=new T.MeshLambertMaterial()
 const geoSig=g=>{
  if(g===sphere)return 'S'
  if(g===tube)return 'T'
  if(g===unitBox)return 'B'
  const pos=g.attributes.position,n=pos.count,a=pos.array
  const r=v=>Math.round(v*1000)
  return `${g.type}|${n}|${r(a[0])},${r(a[1])},${r(a[2])}|${r(a[n*3-3])},${r(a[n*3-2])},${r(a[n*3-1])}|${r(a[(n>>1)*3])},${r(a[(n>>1)*3+1])}`
 }
 const rigs=[[false,0],[false,1],[false,2],[true,0],[true,1],[true,2]].map(([girl,style])=>{
  const group=new T.Group(),pose=student(group,girl,null,style,wardrobe),pieces=[]
  group.traverse(o=>{
   if(!o.isMesh)return
   const g=o.geometry,p=g.parameters,key=geoSig(g)
   if(!batches.has(key)){
    let geo=g
    if(g===sphere)geo=new T.SphereGeometry(1,8,6)
    else if(g===tube)geo=new T.CylinderGeometry(1,1,1,6)
    else if(g.type==='LatheGeometry')geo=new T.LatheGeometry(p.points.filter((_,i)=>i%6===0),10)
    else if(g.type==='TorusGeometry')geo=new T.TorusGeometry(p.radius,p.tube,5,18)
    else if(g.type==='TubeGeometry')geo=new T.TubeGeometry(p.path,8,p.radius,4)
    batches.set(key,{geo,capacity:0})
   }
   const batch=batches.get(key)
   batch.capacity+=routes.length
   pieces.push({o,batch,detail:g===sphere?o.scale.x<.055:g===tube?o.scale.x<.011:g.type==='TubeGeometry'||g===unitBox&&o.scale.x<.05})
  })
  return {group,pose,pieces}
 })
 for(const b of batches.values()){
  b.mesh=new T.InstancedMesh(b.geo,material,b.capacity)
  b.mesh.frustumCulled=false
  b.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(b.mesh)
 }
 const contacts=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-pi/2),shadowMaterial(),routes.length)
 contacts.frustumCulled=false;scene.add(contacts)
 const footPrint=new T.Object3D()
 const position=new V(),bounds=new T.Sphere(position,2.2)
 const complexion=new T.Color(),hairCol=new T.Color(),hairAccCol=new T.Color()
 const bagMainCol=new T.Color(),bagSubCol=new T.Color(),bagStrapCol=new T.Color(),shoeAccCol=new T.Color()
 const hairPals=[0x1d1a22,0x2f212c,0x3b261d,0x261f1e,0x4a3123]
 const hairAccPals=[0xf27d6e,0x5da4d8,0xf2c14e,0x6dbf8b,0xb98ad6]
 const bagPals=[
  [0x243854,0x1b2b42,0x1e2f47], // navy
  [0xf1e8dc,0xe27d6e,0xe6d9c7], // cream + coral
  [0x6e2e36,0x4f2026,0x5e282f], // burgundy
  [0x3c6352,0x294639,0x335345], // forest sage
  [0x4c7fa6,0x355e7e,0x416f92], // sky blue
  [0xc79a40,0x8f6b24,0xa98030], // warm mustard
  [0x3c434d,0x2a2f36,0x333942], // charcoal slate
 ]
 const shoePals=[0x3f7894,0xe27d6e,0x4f916c,0xd4963f,0x5c688a]
 // Space starts around each round trip, even on short paths.
 const phases=routes.map((path,j)=>{
  const peers=routes.filter(r=>r===path).length
  const index=routes.slice(0,j).filter(r=>r===path).length
  return 2*(path[3]-path[2])*(index+.25)/peers
 })
 const people=routes.map(()=>new V()),passSide=new Int8Array(routes.length)
 return (t,player)=>{
  contacts.count=0
  for(const b of batches.values())b.mesh.count=0
  routes.forEach(([axis,fixed,lo,hi,speed],j)=>{
   const ride=speed>3,span=hi-lo,travel=t*speed+phases[j]
   const u=travel%(2*span),forward=u<span,p=lo+(forward?u:2*span-u)
   // Opposite flows keep right and change lanes gradually at each turnaround.
   const lane=fixed+(forward?1:-1)*.55*T.MathUtils.smoothstep(Math.min(p-lo,hi-p),0,1.6)
   if(axis==='z')position.set(lane,.055,p)
   else position.set(p,.055,lane)
   if(player&&player.y<1.7){
    const across=axis==='z'?'x':'z',gap=lane-player[across],ahead=Math.abs(p-player[axis])
    const width=ride?1.25:.88
    if(ahead>=3||Math.abs(gap)>width*2)passSide[j]=0
    else{
     if(!passSide[j])passSide[j]=gap<0?-1:1
     const side=passSide[j]
     position[across]+=side*Math.max(0,width-side*gap)*(1-T.MathUtils.smoothstep(ahead,width,3))
    }
   }else passSide[j]=0
   // Resolve remaining overlaps before culling, including riders sharing a path.
   for(let i=0;i<j;i++){
    const other=people[i],dx=position.x-other.x,dz=position.z-other.z
    const gap=ride?1.42:.78
    if(dx*dx+dz*dz>=gap*gap)continue
    const d=Math.hypot(dx,dz)
    if(d<.001)position.x+=gap
    else{position.x+=dx*(gap/d-1);position.z+=dz*(gap/d-1)}
   }
   people[j].copy(position)
   const distance=position.distanceTo(camera.position)
   if(distance>180||!frustum.intersectsSphere(bounds))return
   const girl=(j+Math.floor(j/6))%2
   const variant=(j*5+Math.floor(j/2))%3
   const {group,pose,pieces}=rigs[girl*3+variant]
   group.position.copy(position)
   group.rotation.y=(axis==='z'?0:pi/2)+(forward?pi:0)
   group.scale.setScalar(.90+(j%5)*.019)
   footPrint.rotation.y=group.rotation.y
   footPrint.scale.set(ride?.86:1.1,1,ride?2.3:1.12)
   contacts.setMatrixAt(contacts.count++,footPrint.matrix.compose(position,footPrint.quaternion,footPrint.scale))
   pose(t+j,travel/(ride?.884:.72/pi)+j,1,ride,null,0)
   group.updateMatrixWorld()
   // Keep individual skin tones and accessories when changing uniforms.
   complexion.set([0xf1be92,0xd9a782,0xffccab][j%3])
   hairCol.set(hairPals[(j*3+variant)%hairPals.length])
   hairAccCol.set(hairAccPals[(j*2+variant)%hairAccPals.length])
   const bp=bagPals[(j*3+girl*2+variant)%bagPals.length]
   bagMainCol.set(bp[0]);bagSubCol.set(bp[1]);bagStrapCol.set(bp[2])
   shoeAccCol.set(shoePals[(j+variant*2)%shoePals.length])
   for(const {o,batch,detail} of pieces){
    if(!o.visible||detail&&distance>32)continue
    const m=batch.mesh
    if(!ride&&o.userData.bike)continue
    m.setMatrixAt(m.count,o.matrixWorld)
    const pt=o.userData.part
    const col=pt==='hair'?hairCol
     :pt==='hairAcc'?hairAccCol
     :pt==='bagMain'?bagMainCol
     :pt==='bagSub'?bagSubCol
     :pt==='bagStrap'?bagStrapCol
     :pt==='shoeAcc'?shoeAccCol
     :o.material===mats.get(skin)?complexion
     :o.material.color
    m.setColorAt(m.count++,col)
   }
  })
  contacts.instanceMatrix.needsUpdate=true
  for(const {mesh} of batches.values())if(mesh.count){
   mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
 }
}

function shadowMaterial(){
 const shade=document.createElement('canvas');shade.width=shade.height=64
 const ctx=shade.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32)
 g.addColorStop(0,'#18132599');g.addColorStop(1,'#18132500');ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
 return new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false})
}

export function makePlayer(scene,wardrobe){
 const root=add(scene),models=[student,student,baby].map((create,i)=>{
  const group=add(root)
  if(i===1)group.scale.setScalar(.956)
  const view=new T.Object3D()
  return {group,view,pose:create(group,i===1,view,0,wardrobe)}
 })
 const shadow=add(root,new T.Mesh(new T.PlaneGeometry(1,1),shadowMaterial()))
 shadow.rotation.x=-pi/2
 let phase=0,amount=0,stroke=0,run=0
 return {root,eye:(id,out)=>models[id].view.getWorldPosition(out),pose(dt,t,id,distance,ride,flight,remaining,sprint=false,first=false,tilt=0,steer=0,steps,jump=null){
  if(flight)stroke+=dt*(4.35+1.45*flight.speed+1.8*Math.abs(flight.rise))
  else stroke=0
  const airJump=!!(jump&&jump.y>.001&&!ride)
  run=T.MathUtils.damp(run,sprint&&!remaining&&!flight&&!ride?1:0,10,dt)
  const stride=id===2?.39:.52
  const rate=steps?pi/stride:id===2?(3.9-.65*run):pi/(.72+.58*run)
  if(!remaining&&!flight&&!airJump)phase+=ride?distance/.884:Math.min(dt*(14+4*run),distance*rate)
  amount=T.MathUtils.damp(amount,distance>.001&&!remaining&&!flight&&!airJump?1:0,14,dt)
  if(airJump){
   const sc=Math.max(.55,1-jump.y*.38)
   shadow.scale.set(1.32*sc,1.1*sc,1)
   shadow.position.y=-jump.y
  }else{
   shadow.scale.set(ride?.92:1.32,ride?2.48:1.1,1)
   shadow.position.y=0
  }
  shadow.visible=!flight
  models.forEach(({group},i)=>group.visible=i===id)
  const lean=first?T.MathUtils.smoothstep(tilt,.92,1.5):0
  let step
  if(steps&&!airJump){
   const scale=models[id].group.scale.x
   step=s=>{
    const cycle=((phase+pi/2)/pi+(s<0?1:0))%2
    const u=cycle%1,span=stride*amount,side=s*(id===2?.152:.1)
    let forward=(.5-u)*span,y
    if(cycle<1){
     const from=forward-span,to=forward+span
     const a=steps.height(from,side),b=steps.height(to,side)
     forward=T.MathUtils.lerp(from,to,T.MathUtils.smoothstep(u,0,1))
     y=T.MathUtils.lerp(a,b,T.MathUtils.smoothstep(u,b>a?0:.4,b>a?.6:1))
     y+=Math.sin(pi*u)*amount*(id===2?.105:.15)
    }else y=steps.height(forward,side)
    return {forward:forward/scale,y:(y-root.position.y)/scale}
   }
   step.lean=T.MathUtils.clamp(steps.rise*.55,-.06,.16)*amount
  }
  models[id].pose(t,flight?stroke:phase,amount,ride,flight,remaining,run,first,lean,steer,step,jump)
 }}
}
