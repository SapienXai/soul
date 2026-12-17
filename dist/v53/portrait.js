import {attention} from '../attention.js'
import {head,strands,filaments} from './portrait-rig.js'
import {skinVS,skinFS,silkVS,silkFS} from './portrait-gl.js'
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
 const gazeX=clamp((425*v.gazeX+a.gazeX)*focus-tilt*35+g.gazeX,18)
 const gazeY=clamp((-320*v.gazeY+a.gazeY)*focus-pitch*23+g.gazeY,10)
 const effort=clamp(.52*v.lid+.034*v.cheek-.042*g.interest+.005*gazeY+a.lid,.245)
 const spread=unit(.67*v.wide+.33*a.spread+.36*joy*(1-v.round)*(1-seal))
 const round=unit(.64*v.round+.36*a.purse+(.48*s+.09*p)*(1-.83*v.talk)*(1-seal))
 const cheek=.48*joy+.085*c-.16*d+.11*k
 const lum=.36+v.light*.895
 return {
  viewport:[width,height,-.078,scale],
  pose:[tilt,pitch,roll,clamp(.69*v.lean+.004*v.breath+g.lean+a.lean,.068)],
  breath:[tilt*56+3*sin(t*.55)*m,pitch*44-4.1*v.breath+3.8*v.nod,v.breath+a.air*.95,unit(.56*v.hinge+.44*g.lower+.78*a.restGap)],
  look:[gazeX,gazeY,clamp(act*(v.brow+g.raise)+.91*surprise+.42*curious-.34*thinking-.26*proud+.1*happy-.18*sad,1.32),clamp(act*(v.browSide+g.lift)+.92*curious-.48*thinking-.61*proud)],
  eyes:[closed,v.offset,effort,g.pupil],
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
function program(gl,vs,fs){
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
 return params=>{
  gl.useProgram(obj)
  for(const key in params){
   if(!(key in locations))locations[key]=gl.getUniformLocation(obj,key)
   if(locations[key]!==null)gl.uniform4fv(locations[key],params[key])
  }
 }
}
function upload(gl,data,indices){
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
export async function portrait(canvas,depth,animate=attention()){
 const image=new Image()
 image.src='lira.webp'
 await image.decode()
 const gl=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false,powerPreference:'high-performance'})
 if(!gl){
  const {softwarePortrait}=await import('./portrait-cpu.js')
  return softwarePortrait(canvas,image,head(),depth,control,animate)
 }
 const surface=program(gl,skinVS,skinFS),silk=program(gl,silkVS,silkFS)
 const {vertices,indices}=head(),dust=strands(),fibers=filaments()
 const face=upload(gl,vertices,indices),hair=upload(gl,dust),threads=upload(gl,fibers.vertices,fibers.indices)
 const tex=gl.createTexture()
 gl.bindTexture(gl.TEXTURE_2D,tex)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
 gl.generateMipmap(gl.TEXTURE_2D)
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
