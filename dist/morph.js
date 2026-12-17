import {attachRegistration} from './registration.js'
import {head} from './portrait-rig.js'
import {characters,program,upload,control} from './portrait.js'
import {atlasVS,atlasFS,pointVS,pointFS,bloomVS,bloomFS} from './morph-gl.js'
import {uniforms} from './morph-time.js'
const {round,min,max,sqrt}=Math
export async function morph(canvas,depth,animate,clock){
 const images=await characters()
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance'})
 if(!gl){
  const {softwareMorph}=await import('./morph-soft.js')
  return softwareMorph(canvas,images,depth,animate,clock)
 }
 const map=program(gl,atlasVS,atlasFS),points=program(gl,pointVS,pointFS),bloom=program(gl,bloomVS,bloomFS)
 const {vertices,indices}=head(),surface=upload(gl,vertices,indices)
 attachRegistration(gl,surface,vertices)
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
  gl.texImage2D(T,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  gl.framebufferTexture2D(F,gl.COLOR_ATTACHMENT0+slot,T,textures[index],0)
 }
 const textures={}
 for(let i=2;i<5;i++){
  textures[i]=texture(i)
 }
 gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 gl.texParameteri(T,gl.TEXTURE_MAX_LEVEL,5)
 gl.clearColor(.009,.019,.064,1)
 gl.blendFunc(gl.ONE,gl.ONE)
 let quality=1,count,W,H,aw,ah
 function resize(q=quality){
  quality=q
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const dpr=min(sqrt(1520000/(w*h)),max(1.45,devicePixelRatio))*sqrt(q)
  const a=q<.61?320:q<.83?416:512
  if(aw!==a){
   aw=a;ah=round(aw*1738/941)
   target(geometry,2,aw,ah);target(geometry,3,aw,ah,1)
   gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])
   if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Couldn’t create the Morph surface')
  }
  if(W!==round(w*dpr)||H!==round(h*dpr)){
   W=canvas.width=round(w*dpr);H=canvas.height=round(h*dpr)
   target(light,4,W,H)
   if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Couldn’t initialize Morph lighting')
  }
  gl.bindFramebuffer(F,null)
  count=round(max(64000,min(295000*q*q,1.22*min(W/855,H/1586)**2*330000)))
 }
 function paint(v){
  if(!W)return
  const p=control(v,W,H,depth(),animate(v))
  const [identity,amount]=clock.sample(v.age)
  const [cloud,area]=uniforms(p,count,aw,ah)
  p.morph=[identity,amount,0,area];p.cloud=cloud
  p.cinema=clock.cinema(v.motion)
  p.tide=clock.waves(v.motion,v.rest||0)
  gl.bindFramebuffer(F,geometry);gl.viewport(0,0,aw,ah)
  gl.disable(gl.BLEND);map(p);gl.bindVertexArray(surface)
  gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)
  gl.bindVertexArray(null)
  gl.bindFramebuffer(F,light);gl.viewport(0,0,W,H)
  gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);points(p)
  gl.drawArrays(gl.POINTS,0,count)
  gl.bindFramebuffer(F,null);gl.disable(gl.BLEND)
  gl.activeTexture(gl.TEXTURE4);gl.generateMipmap(T)
  bloom({});gl.drawArrays(gl.TRIANGLES,0,3)
 }
 resize()
 return {canvas,resize,paint,morph:true,get particles(){return count}}
}
