import {gpuTimer} from '../v7/budget.js'
import {attachRegistration} from '../registration.js'
import {anatomicalHead,attachSkin} from '../v7/anatomy.js'
import {filaments} from '../portrait-rig.js'
import {characters,program,upload} from '../portrait.js'
import {atlasVS,atlasFS,pointVS,pointFS,bloomVS,bloomFS,physicsFS,threadVS,threadFS} from './particles.js'
import {director,density} from './face.js'
const {round,min,max,sqrt}=Math
export async function morph(canvas,depth,animate,clock){
 const images=await characters()
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance'})
 if(!gl){
  const {softwareMorph}=await import('./morph-soft.js')
  return softwareMorph(canvas,images,depth,animate,clock)
 }
 const drive=director(),fibers=filaments(),timer=gpuTimer(gl)
 const map=program(gl,atlasVS,atlasFS),points=program(gl,pointVS,pointFS),bloom=program(gl,bloomVS,bloomFS)
 const threads=program(gl,threadVS,threadFS),ribbons=upload(gl,fibers.vertices,fibers.indices)
 const {vertices,indices,weights}=anatomicalHead(),surface=upload(gl,vertices,indices)
 attachRegistration(gl,surface,vertices)
 attachSkin(gl,surface,weights)
 const T=gl.TEXTURE_2D,F=gl.FRAMEBUFFER
 function texture(index){
  gl.activeTexture(gl.TEXTURE0+index)
  const tex=gl.createTexture()
  gl.bindTexture(T,tex)
  gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  return tex
 }
 function connect(shader,name,unit){
  gl.useProgram(shader.obj)
  gl.uniform1i(gl.getUniformLocation(shader.obj,name),unit)
 }
 images.forEach((img,i)=>{
  texture(i)
  gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
 })
 connect(map,'photo',0);connect(map,'other',1)
 connect(points,'atlas',2);connect(points,'field',3);connect(bloom,'radiance',4)
 const geometry=gl.createFramebuffer(),light=gl.createFramebuffer()
 function target(fbo,index,w,h,slot=0){
  gl.bindFramebuffer(F,fbo);gl.activeTexture(gl.TEXTURE0+index)
  if(index===3&&direct)gl.texImage2D(T,0,gl.RG16F,w,h,0,gl.RG,gl.HALF_FLOAT,null)
  else gl.texImage2D(T,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  gl.framebufferTexture2D(F,gl.COLOR_ATTACHMENT0+slot,T,textures[index],0)
 }
 const textures={}
 for(let i=2;i<5;i++){
  textures[i]=texture(i)
 }
 gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 gl.texParameteri(T,gl.TEXTURE_MAX_LEVEL,5)
 // Small state maps keep displacement, depth and advected light on the GPU.
 // Half floats are optional. If unsupported, use the analytic flow field.
 let simulate,front=0
 const fullFloat=gl.getExtension('EXT_color_buffer_float')
 const buffers=[]
 if(fullFloat||gl.getExtension('EXT_color_buffer_half_float')){
  for(let i=0;i<2;i++){
   const fb=gl.createFramebuffer()
   buffers.push(fb);gl.bindFramebuffer(F,fb)
   for(let layer=0;layer<3;layer++){
    const unit=5+i+2*layer
    textures[unit]=texture(unit)
    gl.texImage2D(T,0,gl.RGBA16F,96,176,0,gl.RGBA,gl.HALF_FLOAT,null)
    gl.framebufferTexture2D(F,gl.COLOR_ATTACHMENT0+layer,T,textures[unit],0)
   }
   gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1,gl.COLOR_ATTACHMENT2])
   if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)break
   gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
   if(i===1)simulate=program(gl,bloomVS,physicsFS)
  }
 }
 if(!simulate){connect(points,'history',2);connect(points,'volume',2);connect(points,'rivers',2)}
 const ink=simulate?gl.getUniformLocation(simulate.obj,'pigment'):null
 const weave=gl.getUniformLocation(points.obj,'weave')
 const off=[0,0,0,0],on=[1,0,0,0]
 const rivers=gl.getUniformLocation(points.obj,'rivers')
 const priorDepth=simulate?gl.getUniformLocation(simulate.obj,'previousZ'):null
 const volume=gl.getUniformLocation(points.obj,'volume')
 const previous=simulate?gl.getUniformLocation(simulate.obj,'history'):null
 const displacement=gl.getUniformLocation(points.obj,'history')
 gl.clearColor(.009,.019,.064,1)
 gl.blendFunc(gl.ONE,gl.ONE)
 let direct=!!simulate&&!!fullFloat
 let quality=1,count=0,goal=0,W,H,aw,ah,pending=false
 // Adapt the point draw first. Preserve IDs, the simulation and every
 // render target during a shot. Texture changes wait for the ending pose.
 function tune(q){
  quality=q
  if(!W)return
  const limit=min(W/855,H/1586)**2*430000
  goal=round(max(80000,min(420000*q*q,limit)))
  pending=true
 }
 function resize(q=quality){
  quality=q
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const tier=q<.54?.48:q<.69?.62:q<.84?.78:1
  const dpr=min(sqrt(1900000/(w*h)),max(1.45,devicePixelRatio))*sqrt(tier)
  const a=q<.61?320:q<.83?432:560
  if(aw!==a){
   aw=a;ah=round(aw*1738/941)
   target(geometry,2,aw,ah);target(geometry,3,aw,ah,1)
   gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])
   if(direct&&gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE){
    direct=false;target(geometry,3,aw,ah,1)
   }
   if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Couldn’t create the Morph surface')
  }
  if(W!==round(w*dpr)||H!==round(h*dpr)){
   W=canvas.width=round(w*dpr);H=canvas.height=round(h*dpr)
   target(light,4,W,H)
   if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Couldn’t initialize Morph lighting')
  }
  gl.bindFramebuffer(F,null)
  // Keep detail near the eyes across quality levels. Bound fill on wide screens.
  tune(q)
  if(!count)count=goal
  pending=false
 }
 function paint(v){
  if(!W)return
  if(pending&&!clock.busy)resize()
  timer?.start(v.measuring)
  const [identity,spread]=clock.sample(v.age)
  const amount=max(spread,v.rest||0)
  const p=drive(v,W,H,depth(),animate(v),identity,amount,v.rest||0)
  p.motionStyle=v.compare86?on:off
  if(count!==goal&&!clock.busy){
   const step=Math.ceil(count*p.force[0]*(goal<count?1.85:.47))
   count+=max(-step,min(step,goal-count))
  }
  const [cloud,area]=density(p,count,aw,ah,v.motion)
  p.morph=[identity,amount,direct?2:simulate?1:0,area];p.cloud=cloud
  p.cinema=clock.cinema(v.motion)
  p.tide=clock.waves(v.motion,v.rest||0)
  gl.bindVertexArray(null);gl.disable(gl.BLEND)
  if(simulate){
   gl.bindFramebuffer(F,buffers[1-front]);gl.viewport(0,0,96,176)
   simulate(p);gl.uniform1i(previous,5+front);gl.uniform1i(priorDepth,7+front);gl.uniform1i(ink,9+front)
   gl.drawArrays(gl.TRIANGLES,0,3)
   front=1-front
  }
  gl.bindFramebuffer(F,geometry);gl.viewport(0,0,aw,ah)
  gl.disable(gl.BLEND);map(p);gl.bindVertexArray(surface)
  gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)
  gl.bindVertexArray(null)
  gl.bindFramebuffer(F,light);gl.viewport(0,0,W,H)
  gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);points(p)
  if(simulate){gl.uniform1i(displacement,5+front);gl.uniform1i(volume,7+front);gl.uniform1i(rivers,9+front)}
  gl.uniform4fv(weave,off)
  gl.drawArrays(gl.POINTS,0,count)
  if(amount<.99&&v.motion>.1&&p.cinema[2]<.99){
   gl.uniform4fv(weave,on)
   gl.drawArrays(gl.LINES,0,6*Math.floor(count/265))
  }
  if(!(v.rest>=.99)){
   threads(p);gl.bindVertexArray(ribbons)
   gl.drawElements(gl.TRIANGLES,fibers.indices.length,gl.UNSIGNED_SHORT,0)
   gl.bindVertexArray(null)
  }
  gl.bindFramebuffer(F,null);gl.disable(gl.BLEND)
  gl.activeTexture(gl.TEXTURE4);gl.generateMipmap(T)
  bloom({cinema:p.cinema,cloud});gl.drawArrays(gl.TRIANGLES,0,3)
  timer?.finish()
 }
 resize()
 return {canvas,resize,tune,paint,morph:true,modern:true,get particles(){return count},
  get gpuMs(){return timer?.ms},
  get gpuLoad(){return timer?.load},
  backend:simulate?'WebGL 2 · GPU physics':'WebGL 2 · Flow'}
}
