import {attention} from './attention.js'
import {head,strands,filaments} from './portrait-rig.js'
import {silkVS,silkFS} from './portrait-gl.js'
import {portraitVS,portraitFS} from './morph-gl.js'
import {attachRegistration} from './registration.js'
const {sin,cos,min,max,abs,sqrt}=Math
const clamp=(x,k=1)=>max(-k,min(k,x))
const unit=x=>max(0,min(1,x))
export function control(v,w,h,depth,g){
 const t=v.time,m=min(1,v.motion),f=.2+.94*depth
 const a=g.a,[curious,happy,thinking,surprise,sad,proud]=a.upper
 const [c,joy,p,s,d,k]=a.mid
 const act=a.manual?.65:1
 const tilt=clamp(act*(v.turnX+v.trackX*1.52)+.016*sin(.73*t)*m+g.headX+a.yaw,.169)*f
 const pitch=clamp(act*(v.turnY+.064*v.nod)-.011*v.breath+g.headY+a.pitch,.145)*f
 const roll=clamp(act*(v.bank+.048*v.cant)+g.bank+a.bank,.133)*f
 const scale=min(h/1586,w/855)
 const width=w/scale,height=h/scale
 const seal=unit(v.seal),contact=unit((seal-.08)/.72)
 // Lips meet ahead of the jaw. The tongue, chin and cheeks retain
 // momentum across a consonant, even when the opening is forced to zero.
 const aperture=unit(.68*v.jaw+.22*a.jaw+.10*g.lower-.025+.016*a.release)
 const opening=aperture*(1.045-.115*aperture)+g.part+a.restGap
 const mouth=unit(opening*(1-contact*contact*(3-2*contact))*(1-.14*v.tuck))
 const closed=unit(v.blink*1.05)
 const warmth=clamp((v.warmth-.16+g.warmth)*act+joy*.72+.18*k-.39*d-.29*p-.26*s)
 const focus=1-.91*v.press
 const contactWeight=1-.91*(v.refocus||0)
 const focusX=contactWeight*clamp((425*v.gazeX+a.gazeX)*focus-tilt*35+g.gazeX,18)
 const focusY=contactWeight*clamp(2.4+(-305*v.gazeY+a.gazeY)*focus-pitch*21+g.gazeY,10)
 const fixation=v.fixation,follow=fixation?.[2]||0
 const gazeX=focusX*(1-follow)+follow*((fixation?.[0]||0)-tilt*20)
 const gazeY=focusY*(1-follow)+follow*((fixation?.[1]||0)-pitch*15)
 const effort=clamp(-.044+.48*v.lid+.034*v.cheek-.042*g.interest+.005*gazeY+a.lid,.245)
 const spread=unit(.67*v.wide+.33*a.spread+.36*joy*(1-v.round)*(1-seal))
 const round=unit(.64*v.round+.36*a.purse+(.48*s+.09*p)*(1-.83*v.talk)*(1-seal))
 const cheek=.48*joy+.085*c-.16*d+.11*k
 const lum=.36+v.light*.895
 return {
  focusRig:v.orbit||[0,0,0,0],elastic:v.tension||[0,0,0,0],
  radiant:v.aura||[0,0,0,0],sceneLight:v.stage||[0,0,0,0],
  vital:v.pulse||[0,0,0,0],hand:v.hand||[0,0,0,0],
  viewport:[width,height,-.078,scale],
  pose:[tilt,pitch,roll,clamp(.69*v.lean+.004*v.breath+g.lean+a.lean,.068)],
  breath:[tilt*56+3*sin(t*.55)*m,pitch*44-4.1*v.breath+3.8*v.nod,v.breath+a.air*.95,unit(.56*v.hinge+.44*g.lower+.78*a.restGap)],
  look:[gazeX,gazeY,clamp(act*(v.brow+g.raise)+.91*surprise+.42*curious-.34*thinking-.26*proud+.1*happy-.18*sad,1.32),clamp(act*(v.browSide+g.lift)+.92*curious-.48*thinking-.61*proud)],
  eyes:[closed,v.offset,effort,clamp(g.pupil-.053*(v.stage?.[3]||0)-.027*(v.orbit?.[0]||0)+.034*(v.orbit?.[3]||0),.157)],
  lips:[mouth,round,spread,seal],
  speech:[clamp(v.upper),unit(v.tongue),unit(.49*v.teeth+.51*a.teeth+.28*v.tuck+.51*joy),v.shear],
  smile:[clamp(v.cheek),warmth,clamp(v.skew+g.bias-.38*k+.16*p,.6),g.inhale+.62*a.air],
  light:[max(.34,lum>1?1+.24*Math.tanh((lum-1)/.37):lum),v.theme,v.shimmer+.38*v.amp,v.kick],
  flow:[t,v.travel,v.scatter+.17*v.chorus,v.chorus],
  pointer:[470.5+v.tx*height/1024,705+(.078+v.ty/1024)*height,v.press,0],
  muscle:[clamp(g.cheekL+cheek-.08*k),clamp(g.cheekR+cheek+.18*k),clamp(v.lower),unit(v.tuck)],
  inertia:[g.hairX,g.hairY,g.interest,unit(v.pressure+.64*seal)],
  emotion:[curious,happy,thinking,surprise],
  expression:[sad,proud,a.air,a.release],
  respiration:v.respire||[0,0,0,0],trail:g.strands
 }
}
export function program(gl,vs,fs){
 const obj=gl.createProgram()
 for(const [stage,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const shader=gl.createShader(stage)
  gl.shaderSource(shader,source);gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(obj,shader);gl.deleteShader(shader)
 }
 gl.linkProgram(obj)
 if(!gl.getProgramParameter(obj,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(obj))
 const locations={}
 const use=params=>{
  gl.useProgram(obj)
  for(const key in params){
   if(!(key in locations))locations[key]=gl.getUniformLocation(obj,key)
   if(locations[key]!==null)gl.uniform4fv(locations[key],params[key])
  }
 }
 use.obj=obj
 return use
}
export function upload(gl,data,indices){
 const vao=gl.createVertexArray()
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
 for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,64,16*i)}
 if(indices){
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
 }
 return vao
}
let pair
export function characters(){
 if(!pair)pair=Promise.all(['lira54.webp','nova.webp'].map(async url=>{
  const image=new Image()
  image.src=url
  await image.decode()
  return image
 })).catch(error=>{pair=null;throw error})
 return pair
}
export async function portrait(canvas,depth,animate=attention(),clock){
 const images=await characters()
 const gl=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false,powerPreference:'high-performance'})
 if(!gl){
  const {softwarePortrait}=await import('./portrait-cpu.js')
  return softwarePortrait(canvas,images[0],head(),depth,control,animate,{other:images[1],clock})
 }
 const ribbons=silkVS.replace('out vec4 shade;', 'uniform vec4 morph;out vec4 shade;')
  .replace('float size=1.72',`
  vec3 novaLight=mix(vec3(1.,.56,.18),vec3(.11,.92,.97),smoothstep(215.,716.,p.x));
  color=mix(color,novaLight,morph.x*(light.y<.5?.95:.20));
  float size=1.72`)
 const surface=program(gl,portraitVS,portraitFS),silk=program(gl,ribbons,silkFS)
 const {vertices,indices}=head(),dust=strands(),fibers=filaments()
 const face=upload(gl,vertices,indices),hair=upload(gl,dust),threads=upload(gl,fibers.vertices,fibers.indices)
 attachRegistration(gl,face,vertices)
 gl.useProgram(surface.obj)
 gl.uniform1i(gl.getUniformLocation(surface.obj,'other'),1)
 images.forEach((image,i)=>{
  gl.activeTexture(gl.TEXTURE0+i)
  const tex=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
  gl.generateMipmap(gl.TEXTURE_2D)
 })
 gl.clearColor(.009,.019,.064,1.)
 gl.blendFunc(gl.ONE,gl.ONE)
 let quality=1
 function resize(q=quality){
  quality=q
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const factor=min(sqrt(2350000/(w*h)),max(1.4,devicePixelRatio))*sqrt(max(.5,q))
  const W=Math.round(w*factor),H=Math.round(h*factor)
  if(W!==canvas.width||H!==canvas.height){canvas.width=W;canvas.height=H}
  gl.viewport(0,0,W,H)
 }
 resize()
 return {canvas,resize,paint(v){
  const params=control(v,canvas.width,canvas.height,depth(),animate(v))
  params.morph=[clock?.sample(v.age)[0]||0,0,0,0]
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.disable(gl.BLEND)
  surface(params);gl.bindVertexArray(face)
  gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)
  gl.enable(gl.BLEND)
  silk(params);gl.bindVertexArray(threads)
  gl.drawElements(gl.TRIANGLES,fibers.indices.length,gl.UNSIGNED_SHORT,0)
  gl.bindVertexArray(hair)
  gl.drawArrays(gl.POINTS,0,Math.floor(dust.length/16*(.5+.5*quality)))
 }}
}
