import {phrases} from './phrases.js'
import {fps,stride} from './analysis.js'
const {max,min,sin,cos,exp,PI,abs}=Math
const clamp=x=>max(0,min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x)),bell=x=>exp(-x*x)
const mix=(x,y,t)=>x+(y-x)*t
export function songReader(){
 let score,events=[],last=0,open=0
 const a=new Float32Array(stride),p=new Float32Array(7)
 return {
  set(data){score=data?.result;events=data?.events||[];open=0},
  read(t,dt,duration,fallback,amp,high,bass){
   const step=score?min(score.length/stride-1,max(0,t)*fps):0
   if(score){
    const k=Math.floor(step),n=min(k+1,score.length/stride-1)
    for(let i=0;i<stride;i++)a[i]=mix(score[k*stride+i],score[n*stride+i],step-k)
   }else a.set([amp,.36*amp,.7*amp,bass*amp,high,high*.5,amp*.6,t*2,0,...fallback.slice(0,4),high])
   const [voice,pitch,note,kick,treble,sparkle,chorus,bar,air,jaw,round,wide,seal,hiss]=a
   const hit=abs(t-last)>.32;last=t
   open=hit?jaw:mix(open,jaw,1-exp(-dt*34))
   p.set([open,round,wide,seal,.28*hiss,.35*wide+.48*hiss,clamp(.57*voice+.5*hiss+.2*wide)])
   let burst=0,wave=0,rise=0
   for(const s of events){
    const d=t-s
    if(abs(d)>3.2)continue
    burst=max(burst,bell((d-.24)/.73))
    wave=max(wave,bell(d/.22));rise=max(rise,bell((d+.55)/.74))
   }
   const ending=ease((duration-t)/1.24)
   return {p,t,voice,note,pitch,kick,treble,sparkle,chorus,bar,air,burst:burst*ending,wave,rise,ending}
  }
 }
}
// Continuous recorded head and brow motion. Select nearby mouth samples
// by aperture, protrusion, width and previous pose, independent of the words.
export function recital(){
 const f=new Float32Array(14)
 let prev=-1,clock=0,strength=0,weight=0,elapsed=0,shut=0,carry=0
 return (v,dt,on,enabled,t,user)=>{
  const active=on||!!user
  weight=mix(weight,+active,1-exp(-dt*(active?9:5)))
  strength=mix(strength,+(active&&enabled),1-exp(-dt*9))
  const w=weight*min(1,v.motion),g=strength*min(1,1.1*v.motion)
  const directed=!!user
  if(active)clock=t
  else clock+=dt
  const b=directed?user.bar:clock*2.2
  let surge=0,rise=0
  if(user){
   const {pitch,note,chorus,air,kick,sparkle,treble,wave}=user
   surge=user.burst;rise=user.rise
   v.kick=w*kick;v.shimmer=w*(.63*treble+.72*sparkle)
   v.chorus=w*chorus;v.wavefront=w*wave
   v.light*=1+w*(.045*note+.041*chorus-.048)
   const lift=note*(.33+.67*pitch)
   const target=clamp((lift-.39)*2.6)*(.5+.5*cos(clock*1.5))*(1-wave)
   shut=mix(shut,target,1-exp(-dt*6))
   v.blink=max(v.blink,g*ease(shut*1.38))
   v.breath+=g*(air*1.3+.35*rise-.37*note)
   v.lid-=g*(.04+.053*rise)
   v.cheek+=g*(.13*note+.2*pitch)
   v.brow+=g*(.29*lift+.18*rise)
   v.nod+=g*(.28*sin(PI*b-.4)+.1*sin(PI*b*.5))*(.29+.66*chorus)
   v.turnY-=g*(.065*lift+.028*rise)
   v.bank+=g*.041*sin(PI*b*.25)
   v.warmth+=g*(.1*note+.1*chorus)
   v.pressure=g*v.seal*.65
  }else if(on){
   surge=bell((clock-14.58)/.76)+.81*bell((clock-27.88)/.64)
   rise=bell((clock-13.87)/1.12)
  }
  carry=mix(carry,surge,1-exp(-dt*8))
  v.scatter=carry*w
  v.camera=w*(.014+.012*sin(clock*.49-.8)+.019*rise+.013*v.chorus-.038*carry)
  v.pan=w*(4.9*sin(clock*.51)+2.8*sin(clock*.19)) 
  v.light*=1-.048*v.chorus
  v.lean+=v.camera
  v.turnX+=v.pan*.0033
  if(g<.001){prev=-1;return}
  const size=phrases.length/14
  const pos=(clock+4.3)*.87
  const u=(pos+size/15)%(size/15)
  const i=Math.floor(u*15),next=(i+1)%size
  const taper=ease(min(u,size/15-u)/1.18)
  for(let k=0;k<7;k++)f[k]=mix(phrases[i*14+k],phrases[next*14+k],u*15-i)/127*taper
  elapsed+=dt
  if(elapsed>1/24||prev<0){
   elapsed=0
   const gap=v.jaw,wide=v.wide,round=v.round
   let best=Infinity,at=0
   for(let j=0;j<size;j++){
    const a=j*14
    const cost=1.84*abs(phrases[a+7]/127-gap)+.42*abs(phrases[a+8]/127-wide)+
      .67*abs(phrases[a+9]/127-round)+.042*abs(phrases[a+10]/127-f[10])+
      .046*abs(phrases[a+12]/127-f[12])+.12*min(1,abs(j-prev-1)*.27)
    if(cost<best){at=j;best=cost}
   }
   prev=at
  }
  for(let k=7;k<14;k++)f[k]=mix(f[k],phrases[prev*14+k]/127,1-exp(-dt*(k<10?21:10)))
  v.capture=max(v.capture,g)
  v.turnX=mix(v.turnX,.105*f[1]+.028*sin(clock*.7),g*.53)
  v.turnY+=g*.048*f[0]
  v.bank=mix(v.bank,-.106*f[2]+.025*sin(b*.72),g*.52)
  v.brow+=g*.22*f[3];v.browSide+=g*.38*f[4]
  v.lid+=g*(.044*f[5]-.062-.042*rise)
  v.gazeX-=g*(.005*f[1]+.003*sin(clock*1.23))
  v.gazeY-=g*(.002*f[0]+.002)
  v.cheek+=g*(.17*f[6]+.12*v.wide)
  const free=g*(1-v.seal)*(1-v.tuck*.78)*ease(v.jaw/.28)
  const local=free*(directed?.39:.23)
  v.jaw=clamp(mix(v.jaw,f[7]*.92,local))
  v.wide=clamp(mix(v.wide,max(0,f[8]),local*.87))
  v.round=clamp(mix(v.round,f[9],local*.87))
  v.skew+=free*.27*f[10]
  v.shear+=free*.013*f[11]
  v.upper+=free*.56*f[12];v.lower+=free*.48*f[13]
  v.hinge=mix(v.hinge,v.jaw,free*.28)
 }
}
