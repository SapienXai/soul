import {director,muscles} from '../dist/v6/face.js'

import {encounter} from '../dist/encounter.js'
import {attention} from '../dist/attention.js'
import {head,filaments} from '../dist/portrait-rig.js'
import {articulate,speech} from '../dist/articulation.js'
import {presence} from '../dist/presence.js'
import {performanceLayer} from '../dist/performance.js'
import {singing} from '../dist/singing.js'
import {recital} from '../dist/recital.js'
import assert from 'node:assert/strict'
for(let {indices,vertices} of [head(),filaments()]){
 assert(indices.every(i=>i<vertices.length/16))
 assert(vertices.every(Number.isFinite))
 console.log('Mesh',vertices.length/16,indices.length/3)
}
const valuesCount=Object.values(muscles).flat().length
const wave=new Float32Array(1024)
for(const rate of [24,30,60,90,120]){
 const shape=director()
 const S={time:.92,travel:0,age:0,amp:0,high:0,talk:0,listen:0,think:0,jaw:0,round:0,wide:0,focus:.83,press:0,tx:0,ty:0,motion:.95,light:.69,theme:0}
 const direct=encounter(),life=presence(),animate=attention(),perf=performanceLayer(),music=singing(),gestures=recital()
 let closes=0,blinks=0,was=false,extreme=0,maxGaze=0,maxYaw=0
 for(let i=0;i<rate*65;i++){
  const time=i/rate,t=time-34,dt=1/rate,mode=t>=0?'song':time>=20?'demo':'idle',song=mode==='song'
  const pose=song?music.score(t):speech(Math.max(0,time-20))
  S.age+=dt;S.talk=+(mode!=='idle');S.time+=dt*.93;S.travel+=dt
  S.amp=song?music.voice:mode==='demo'?.44:0
  S.press=+(time>13&&time<15.4);S.tx=186;S.ty=-270
  S.think=+(time>8&&time<11)
  articulate(S,dt,mode,pose);life.step(S,dt,mode,S.amp*.15,wave,48000,false,true)
  Object.assign(S,{sceneMode:mode,lineTime:song?t:time-20,mood:['auto','happy','sad','curious','surprised','confident','pensive'][Math.floor(time*.8)%7]})
  const v=perf(S,dt,song?'stage':mode,song?t:time-20,true)
  music.stage(v,dt,song,true);gestures(v,dt,song,true,t,null)
  direct(v,dt);const state=animate(v)
  const params=shape(v,786,1704,.85,state,1-Math.abs(time%2-1),0);assert.equal(valuesCount,52)
  const values=Object.values(params).flat()
  assert(values.every(Number.isFinite))
  if(v.seal>.94){assert(params.lips[0]<.02);closes++}
  if(params.eyes[0]>.78&&!was)blinks++
  was=params.eyes[0]>.78
  maxGaze=Math.max(maxGaze,Math.abs(params.look[0]))
  maxYaw=Math.max(maxYaw,Math.abs(params.pose[0]))
 }
 console.log({rate,closes,blinks,maxGaze,maxYaw})
}

import {timeline} from '../dist/morph-time.js'
import {atlasVS,atlasFS} from '../dist/v6/particles.js'
assert(atlasVS.includes('model=p;')&&atlasFS.includes('in vec3 model;'))
for(const reduced of [false,true])for(const rate of [15,24,30,60,90,120]){
 const clock=timeline(reduced)
 let time=0
 function play(length){
  let sample
  for(let i=0;i<length*rate;i++){
   sample=clock.sample(time+=1/rate)
   assert(sample.every(x=>x>=-1e-8&&x<=1.0001))
  }
  return sample
 }
 play(.2);clock.disperse();play(.18);clock.disperse();play(.35);clock.change()
 assert.deepEqual(play(4),[1,0]);assert(!clock.busy)
 clock.disperse();assert.deepEqual(play(2.2),[1,1])
 clock.change();assert.deepEqual(play(4),[0,0]);assert(!clock.busy)
}
console.log('PASS - mesh, expressions, closure, transitions and reduced motion')

// Both identities must remain visible as one surface. An explicit Scatter
// may precede a morph, but should be finished before any identity change.
import {registration} from '../dist/registration.js'
const mesh=head(),delta=registration(mesh.vertices)
assert(delta.every(Number.isFinite))
let lowest=Infinity
for(let i=0;i<mesh.indices.length;i+=3){
 const a=mesh.indices[i],b=mesh.indices[i+1],c=mesh.indices[i+2]
 const xy=(k,t,j)=>mesh.vertices[k*16+j]+delta[k*4+j]*t*(1-(1-t)*delta[k*4+3])
 const det=t=>(xy(b,t,0)-xy(a,t,0))*(xy(c,t,1)-xy(a,t,1))-(xy(c,t,0)-xy(a,t,0))*(xy(b,t,1)-xy(a,t,1))
 const area=det(0)
 if(area<.001)continue
 for(let j=1;j<=10;j++)lowest=Math.min(lowest,det(j/10)/area)
}
assert(lowest>.38,'Folded or collapsed registration triangle, ratio '+lowest)
for(const fps of [15,30,60,90,120]){
 const clock=timeline()
 let now=0
 const tick=()=>clock.sample(now+=1/fps)
 for(let i=0;i<fps*2;i++)tick()
 for(let round=0;round<4;round++){
  if(round===2){
   clock.disperse()
   for(let i=0;i<2*fps;i++)tick()
  }
  clock.change()
  let last=round%2,middle=0
  for(let i=0;i<4*fps;i++){
   const [id,dispersion]=tick()
   assert.equal(dispersion>0&&id!==round%2,false)
   if(round!==2)assert.equal(dispersion,0)
   assert(Math.abs(id-last)<.52/fps)
   assert((id-last)*(round%2?-1:1)>=0)
   if(.25<id&&id<.75)middle++
   last=id
  }
  assert(middle>=.93*fps)
  assert.equal(last,1-round%2)
 }
}
console.log('PASS continuous, bidirectional Morph. Minimum registered area ratio',lowest)

import {current} from '../dist/waves-cpu.js'
import {portraitVS,portraitFS} from '../dist/morph-gl.js'
assert(portraitVS.includes('target.xyz*nova')&&portraitFS.includes('q+pairing.xy'))
const scene=timeline(false,1)
let now=1
const advance=(n=1)=>{for(let i=0;i<n;i++)scene.sample(now+=1/60)}
scene.enter()
advance(120)
assert.deepEqual(scene.waves(1),[1,0,0,1])
scene.disperse()
advance(120)
assert.deepEqual(scene.waves(1),[1,1,0,1])
const field=current()
let motion=0
for(let i=0;i<60;i++){
 advance()
 assert.equal(scene.waves(1)[2],0,'Scatter cannot use the entrance or sleep pose')
 field.begin(now,scene.waves(1))
 const {x,y,light}=field.move(240,92,.79,.87,.98)
 assert([x,y,light].every(Number.isFinite))
 motion+=Math.abs(x)+Math.abs(y)
}
assert(motion>400)
scene.change()
advance(95)
const a=scene.sample(now),b=scene.sample(now)
assert.deepEqual(a,b)
assert(a[0]<1&&a[0]>0&&a[1]===0)
advance(180)
assert.deepEqual(scene.sample(now),[0,0])
scene.change(true)
advance(80)
assert.deepEqual(scene.sample(now),[1,0])
console.log('PASS Nova portrait, matching frames, separate Scatter and entrance')

import {acting} from '../dist/acting.js'
const sampler=current()
// A single performance must resolve to an exact endpoint and remain
// idempotent if Portrait and Morph are painted on the same frame.
for(const hz of [15,30,60,90,120]){
 const clock=timeline()
 let time=0,prevSeed=-1
 clock.sample(time)
 for(let take=0;take<4;take++){
  clock.change()
  const first=clock.cinema()
  assert.notEqual(first[0],prevSeed)
  prevSeed=first[0]
  let breath=0,blink=0,focus=0,closest=0,maxEye=0,maxRim=0,blinks=0
  let wasClosed=false
  for(let i=0;i<hz*4;i++){
   time+=1/hz
   const [id,loose]=clock.sample(time)
   const shot=clock.cinema()
   const cue={...clock.performance()}
   assert.deepEqual(clock.sample(time),[id,loose])
   assert.deepEqual(clock.performance(),cue)
   assert.deepEqual(clock.cinema(),shot)
   assert.equal(shot[0],prevSeed)
   assert(shot.every(Number.isFinite)&&shot[2]>=0&&shot[2]<=1)
   assert.equal(clock.cinema(0)[2],0)
   if(cue.blink>.4){
    if(!wasClosed)blinks++
    assert(Math.abs(id-(1-take%2))<.1)
   }
   wasClosed=cue.blink>.4
   breath=Math.max(breath,cue.inhale)
   blink=Math.max(blink,cue.blink)
   focus=Math.max(focus,cue.focus)
   sampler.begin(time,clock.waves(1),shot)
   for(const layer of [.51,.87,.998])for(const [x,y] of [[175,-126],[0,272],[-275,65],[275,-65],[327,-105],[-327,105],[-220,-10],[220,10]]){
    const sample=sampler.move(x,y,.975,layer,.964)
    assert(Object.values(sample).every(Number.isFinite))
    closest=Math.max(closest,sample.blur)
    const dist=Math.hypot(sample.x,sample.y)
    if(x===175||x===0)maxEye=Math.max(maxEye,dist)
    else maxRim=Math.max(maxRim,dist)
    if(!shot[2])assert.equal(dist,0)
   }
  }
  assert(blink>.78&&breath>.93&&focus>.97&&blinks===1)
  assert(maxEye<18&&maxRim>100&&closest>.17)
  assert.equal(clock.cinema()[2],0)
  assert.equal(clock.busy,false)
 }
}
for(const reduced of [true,false]){
 const clock=timeline(reduced)
 clock.sample(0);clock.change(!reduced)
 for(let i=1;i<=120;i++){
  clock.sample(i/60)
  assert.equal(clock.cinema()[2],0)
  assert.equal(clock.performance().blink,0)
 }
 assert.equal(clock.target,1)
}
console.log('PASS depth, sharp eyes and lips, single blink, gaze and reduced motion')
const react=acting()
const stimulus={mood:'auto',contact:true,press:1,blink:0,motion:1,amp:0,seal:0,jaw:0,round:0,wide:0,teeth:0}
const wait=n=>{let a;for(let j=0;j<n;j++)a=react(stimulus,1/60);return a}
assert(wait(46).upper[0]>.55)
stimulus.contact=false;stimulus.press=0
assert(wait(39).mid[1]>.38)
assert(wait(126).mid[1]<.01)
console.log('PASS touch and release')

// V6.9. Both directions share the same pose clock and a 3.8 s duration,
// even if a Scatter is fully extended when the request arrives.
for(const fps of [15,24,30,60,90,120]){
 for(const start of [0,1]){
  const clock=timeline(false,start)
  clock.sample(0);clock.disperse()
  for(let i=1;i<=fps*2;i++)clock.sample(i/fps)
  clock.change()
  let lead=0,follow=0
  const direction=start?-1:1
  for(let i=1;i<=fps*4;i++){
   const s=i/fps
   const [id,scatter]=clock.sample(2+s)
   const cue=clock.performance()
   if(s<.418)assert.equal(id,start)
   if(s>.39)assert.equal(scatter,0)
   if(s<3.8)assert(clock.busy)
   if(s>3.8){
    assert(!clock.busy)
    assert.equal(id,1-start)
    assert.equal(Math.abs(cue.turn),0)
   }
   lead=Math.max(lead,cue.turn*direction)
   follow=Math.min(follow,cue.turn*direction)
  }
  assert(lead>.96&&follow<-.59)
 }
}
const lookup=current(true),reference=current()
let maxError=0,total=0,count=0
for(const sign of [-1,1])for(let j=1;j<=19;j++){
 const frame=[.94,j/20,1,sign]
 for(const field of [lookup,reference])field.begin(j*.19,[0,0,0,1],frame)
 for(let x=-470.5;x<=470.5;x+=941/24)for(let y=-705;y<=967;y+=1672/32){
  const a=lookup.move(x,y,.76,.74,.91),b=reference.move(x,y,.76,.74,.91)
  assert(Object.values(a).every(Number.isFinite))
  const err=Math.hypot(a.x-b.x,a.y-b.y)
  maxError=Math.max(maxError,err)
  total+=err;count++
 }
}
assert(total/count<2)
console.log('PASS 3.8 s in both directions, head turn, cached flow. Mean / max distance',total/count,maxError)
