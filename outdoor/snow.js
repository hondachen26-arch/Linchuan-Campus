import * as T from 'three'

// One overhead depth pass records the highest covered surface at each location.
// Use the campus plan's X/Z bounds, with north at the top of the texture.
function shelterMap(renderer,buildings){
 const width=1120,height=1100
 const target=new T.WebGLRenderTarget(width,height,{
  depthTexture:new T.DepthTexture(width,height,T.UnsignedIntType)
 })
 const roofs=new T.Scene(),material=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 const overhead=new T.OrthographicCamera(-280,280,275,-275,.1,100.1)
 overhead.position.set(0,100.1,105)
 overhead.rotation.x=-Math.PI/2
 for(const mesh of buildings){
  if(mesh.geometry.boundingBox.max.y>1.5)roofs.add(new T.Mesh(mesh.geometry,material))
 }
 const previous=renderer.getRenderTarget()
 renderer.setRenderTarget(target)
 renderer.render(roofs,overhead)
 renderer.setRenderTarget(previous)
 material.dispose()
 return target
}

export function makeSnow(renderer,buildings,time,evening){
 const roofs=shelterMap(renderer,buildings)
 const count=matchMedia('(pointer:coarse)').matches?8800:13500
 const seeds=new Float32Array(count*3)
 for(let i=0;i<seeds.length;i++)seeds[i]=Math.random()
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(seeds,3))
 const material=new T.ShaderMaterial({
  uniforms:{time,evening,roofs:{value:roofs.depthTexture},pixels:{value:1}},
  transparent:true,depthWrite:false,
  vertexShader:`
   uniform float time,pixels;
   uniform sampler2D roofs;
   varying float alpha,spin;
   void main(){
    // Recycle a world-aligned volume around the viewer, fading before its edges.
    float phase=position.x*63.0;
    float size=fract(position.y*37.0);
    float flutter=time*(0.75+size*0.6)+phase;
    vec3 p=position*52.0;
    p.x+=time*0.48+0.55*sin(flutter)+0.8*sin(time*0.37);
    p.z+=time*0.16+0.32*cos(flutter*0.81);
    p.y-=time*(0.85+0.85*size)+0.08*sin(flutter*1.8);
    vec3 delta=mod(p-cameraPosition+26.0,52.0)-26.0;
    vec3 world=cameraPosition+delta;
    vec2 uv=vec2(world.x+280.0,380.0-world.z)/vec2(560.0,550.0);
    float floorY=0.0;
    if(all(greaterThanEqual(uv,vec2(0.0)))&&all(lessThanEqual(uv,vec2(1.0)))){
     floorY=100.0*(1.0-texture2D(roofs,uv).x);
    }
    float d=length(delta);
    alpha=smoothstep(0.5,1.8,d)*(1.0-smoothstep(16.0,25.8,d));
    alpha*=smoothstep(0.0,0.45,world.y-floorY)*(0.58+0.42*size);
    spin=phase+time*(size-0.5)*2.4;
    vec4 eye=viewMatrix*vec4(world,1.0);
    gl_Position=projectionMatrix*eye;
    // The aerial camera uses a long near plane. Keep nearby flakes in view.
    if(cameraPosition.y>60.0)gl_Position.z=max(gl_Position.z,-gl_Position.w);
    gl_PointSize=clamp((0.035+0.055*size)*pixels/max(1.0,-eye.z),2.5,15.0);
   }`,
  fragmentShader:`
   uniform float evening;
   varying float alpha,spin;
   void main(){
    vec2 p=gl_PointCoord*2.0-1.0;
    float r=length(p);
    float arms=pow(abs(cos(3.0*atan(p.y,p.x+0.0001)+spin)),6.0);
    float coverage=1.0-smoothstep(0.24,0.74+0.26*arms,r);
    gl_FragColor=vec4(mix(vec3(1.0),vec3(0.82,0.9,1.0),evening),coverage*alpha);
   }`
 })
 const snow=new T.Points(geometry,material)
 snow.name='Winter snowfall'
 snow.frustumCulled=false
 snow.renderOrder=10
 snow.onBeforeRender=()=>{material.uniforms.pixels.value=renderer.domElement.height}
 return snow
}
