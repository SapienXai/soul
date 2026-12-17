import assert from 'node:assert/strict'
import {attention} from '../dist/attention.js'
import {presence} from '../dist/presence.js'
import {encounter} from '../dist/encounter.js'
import {articulate,speech} from '../dist/articulation.js'
import {performanceLayer} from '../dist/performance.js'
import {director} from '../dist/v6/face.js'
import {response,region} from '../dist/v7/response.js'
import {singing} from '../dist/singing.js'
import {recital} from '../dist/recital.js'
const samples=new Float32Array(1024)
function idle(rate,identity){
 const S={time:.92,travel:0,age:0,amp:0,high:0,talk:0,listen:0,think:0,jaw:0,round:0,wide:0,focus:.83,press:0,tx:0,ty:0,motion:1,light:.69,theme:0,identity,sceneMode:'idle',mood:'auto',lineTime:0}
 const perform=performanceLayer(),life=presence(),direct=encounter(),drive=director(),anim=attention(),dark=attention(),bright=attention()
 const music=singing(),stage=recital()
 let breaths=0,air=0,exhale=0,blink=0,closed=false,asym=0,pulse=0,prior=0
 const dt=1/rate
 for(let i=0;i<30*rate;i++){
  S.time+=dt;S.travel+=dt;S.age+=dt
  articulate(S,dt,'idle',speech(0))
  life.step(S,dt,'idle',0,samples,48000,false,true)
  const v=perform(S,dt,'idle',0,true)
  music.stage(v,dt,false,true);stage(v,dt,false,true,0,null);direct(v,dt)
  const p=drive(v,780,1688,.85,anim(v),identity,0)
  assert(Object.values(p).flat().every(Number.isFinite))
  if(air<0&&p.vital[0]>=0)breaths++
  air=p.vital[0];exhale=Math.max(exhale,p.vital[1])
  if(prior<.6&&p.vital[2]>=.6)pulse++
  prior=p.vital[2]
  if(p.eyes[0]>.75&&!closed)blink++
  closed=p.eyes[0]>.75
  asym=Math.max(asym,Math.abs(p.lids[0]-p.lids[1]))
  const dim=dark({...v,light:.24}).pupil,lit=bright({...v,light:1.2}).pupil
  if(i>rate)assert(dim-lit>.14)
 }
 assert(blink>=3&&blink<18&&asym>.01&&exhale>.49)
 assert(pulse>=28&&pulse<=37)
 return {breaths,blink,pulse}
}
function touch(rate,height){
 const step=response()
 const frame=(x,y,contact=true,extra={})=>{
  const tx=(x+7.5)*1024/height,ty=1024*(y/height-.078)
  const v={identity:0,press:+contact,contact,tx,ty,plateHeight:height,motion:1,amp:0,breath:0,age:1,blink:0,turnX:0,turnY:0,skew:0,warmth:0,cheek:0,lid:0,bank:0,offset:0,talk:0,...extra}
  step(v,1/rate)
  return v
 }
 const hold=(seconds,...args)=>{
  let v
  for(let j=0;j<Math.ceil(seconds*rate);j++)v=frame(...args)
  return v
 }
 assert(region(0,-1024*(326/height+.078),height).forehead>.99)
 const brow=hold(.5,0,-326)
 assert(brow.hand[0]>.96&&brow.blink>.74&&brow.hand[1]<.01)
 hold(2,0,-326,false)
 const cheek=hold(.5,-228,43,true,{dragX:-261})
 assert(cheek.hand[1]>.98&&cheek.fixation[0]<-10&&cheek.turnX<-.1)
 const right=hold(.5,228,43,true,{dragX:260,dragY:240})
 assert(right.turnX>.1&&right.turnY>.06&&right.fixation[0]>10)
 const smile=hold(.46,228,43,false)
 assert(smile.fixation[2]<.02&&smile.fixation[3]>.86&&smile.warmth>.3)
 assert(hold(2,228,43,false).fixation[3]<.02)
 frame(228,43,false,{tapSerial:1})
 assert(hold(.45,228,43,false,{tapSerial:1}).fixation[3]>.8)
 hold(.3,228,43,true)
 assert(hold(.5,228,43,false,{cancelled:true}).fixation[3]<.07)
 const still=hold(.5,0,-326,true,{motion:0,dragX:300})
 assert([...still.hand,...still.pulse,still.fixation[2],still.turnX,still.blink].every(x=>x===0))
}
for(const rate of [24,30,60,120]){
 const lira=idle(rate,0),nova=idle(rate,1)
 assert(lira.breaths>nova.breaths&&nova.pulse>lira.pulse)
 for(const h of [1586,1850,2120])touch(rate,h)
 console.log(rate,{lira,nova})
}
console.log('PASS - 30s idle, iris, breath, blinks, touch, drag, release, tap, cancel, reduced motion')
