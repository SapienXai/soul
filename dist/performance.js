import {curves} from './curves.js'

// The 20 expression channels contain no mesh or face image. Interpolate
// on the output clock, including when the browser skips a display frame.
const {min,max,exp,floor}=Math
const clamp=x=>min(1,max(0,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const lerp=(x,y,t)=>x+(y-x)*t
const stride=20,last=curves.length/stride-1
function sample(time,out){
 const frame=clamp(time*30/last)*last
 const i=floor(frame),t=frame-i
 const a=stride*max(0,i-1),b=stride*i,c=stride*min(i+1,last),d=stride*min(i+2,last)
 for(let k=0;k<stride;k++){
  const p=curves[a+k],q=curves[b+k],r=curves[c+k],s=curves[d+k]
  const v=q+.5*t*(r-p+t*(2*p-5*q+4*r-s+t*(3*(q-r)+s-p)))
  out[k]=max(min(q,r),min(max(q,r),v))/127
 }
}

export function performanceLayer(){
 const values=new Float32Array(stride),visual={}
 let mix=0,tail=0,phase=0,lastMode='',speechWeight=0
 return (s,dt,mode,time,enabled=true)=>{
  // Do not feed retargeted controls back into the original springs.
  Object.assign(visual,s)
  const v=visual
  const demo=mode==='demo',file=mode==='track'
  const playing=demo||file
  if(playing){
   if(lastMode!==mode){phase=0;mix=0}
   if(file)phase+=dt*(.55+.59*s.amp)
   const clock=demo?time:phase%(last/30)
   sample(clock,values)
   tail=smooth(clock/.27)*smooth((last/30-clock)/.4)
   speechWeight=demo?1:0
  }
  lastMode=mode
  const target=enabled&&playing?min(1,s.motion*1.16)*tail:0
  mix=lerp(mix,target,1-exp(-dt*(playing?19:13)))
  const w=mix*(1-s.dissolve)
  v.capture=w
  v.turnX=v.turnY=v.bank=v.browSide=v.shear=v.upper=v.lower=v.pressure=0
  if(w<.0001)return v
  const [pitch,yaw,roll,gaze,look,blink,lids,offset,brow,browSide,smile,cheek,
         opening,purse,stretch,shear,corners,upper,lower,press]=values

  // Remove the reference pose and scale rotations to the projection
  // range of the existing point rig. Preserve touch and head tracking.
  v.turnX=.097*w*yaw
  v.turnY=-.112*w*pitch
  v.bank=-.092*w*roll
  v.nod*=1-.76*w
  v.cant*=1-.65*w
  v.trackX*=1-.72*w
  v.gazeX=lerp(s.gazeX,.018*gaze-.005*yaw,.84*w)
  v.gazeY=lerp(s.gazeY,.009*look+.003*pitch,.76*w)
  v.blink=lerp(s.blink,clamp(blink*1.045),w)
  v.offset=lerp(s.offset,.082*offset,w)
  v.lid=lerp(s.lid,.097*lids-.063*brow+.023*cheek,.74*w)
  v.brow=lerp(s.brow,.77*brow+.19*s.accent,.72*w)
  v.browSide=w*browSide
  v.warmth=lerp(s.warmth,.16+.62*smile+.16*cheek,.65*w)
  v.cheek=lerp(s.cheek,.72*cheek+.22*smile,.62*w)

  // The English phoneme track leads the jaw and lip shapes. A user
  // audio file keeps its own timing and receives upper-face gestures.
  const talk=w*speechWeight*smooth(s.talk/.72)
  const moving=smooth((s.aperture-.035)/.16)
  const open=talk*moving*(1-s.seal)*(1-s.tuck*.83)
  v.jaw=lerp(s.jaw,.8*opening,.10*open)
  v.hinge=lerp(s.hinge,.78*opening,.10*talk*moving)
  v.round=lerp(s.round,.89*purse,.09*open)
  v.wide=lerp(s.wide,.84*stretch*(1-v.round),.09*open)
  v.skew=lerp(s.skew,.36*corners,.79*talk)
  v.pressure=talk*press
  v.shear=.013*shear*open
  v.upper=upper*open
  v.lower=lower*open
  return v
 }
}
