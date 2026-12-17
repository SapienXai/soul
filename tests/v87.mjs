import assert from 'node:assert/strict'
import {cameraWeight,cameraBudget} from '../dist/v8/priority.js'
import {connection} from '../dist/v8/connection.js'
import {timeline} from '../dist/morph-time.js'
import {living} from '../dist/v8/living.js'
for(const hz of [24,30,60,90,120]){
 const dt=1/hz,clock=timeline(),motion=connection(()=>.85),act=living()
 let now=0,next=0,seed=null
 function step(){
  now+=dt
  clock.sample(now)
  const phase=clock.cinema()[1]
  if(now>=next){
   motion.sample({x:.78,y:.44,tilt:.31,span:.29,smile:.71,facing:.85},now)
   next+=clock.busy?.143:.06
  }
  const v={identity:0,time:now,press:0,motion:1,inTransition:clock.busy,
   cameraWeight:cameraWeight(phase),fixation:[0,0,0,0],warmth:.16,cheek:0,
   turnX:0,turnY:0,lean:0,bank:0,lid:0,brow:0,browSide:0,shimmer:0,skew:0,
   gazeY:0,talk:0,jaw:.71,round:.3,seal:1,hinge:.65,tuck:0,wide:0,amp:0,
   accent:0,kick:0,light:.67,think:0}
  motion.apply(v,dt,now);act(v,dt)
  assert.equal(v.jaw,.71);assert.equal(v.seal,1)
  return v
 }
 for(let i=0;i<2*hz;i++)step()
 for(let i=0;i<2;i++){
  const start=now
  clock.change(false,true)
  seed??=clock.cinema()[0]
  assert.equal(clock.cinema()[0],seed)
  let last=1
  while(clock.busy){
   const v=step()
   const t=clock.cinema()[1]
   assert(Math.abs(v.cameraWeight-last)<2.3*dt)
   last=v.cameraWeight
   if(t>.24&&t<.78){
    assert(Math.abs(v.turnX)<.009)
    assert(v.fixation[2]<.065)
    assert(v.warmth<.24)
    assert(motion.following)
   }
   assert(now-start<4)
  }
  const back=step()
  assert(back.fixation[2]>.9&&back.turnX>.07&&back.warmth>.5)
 }
 console.log('PASS',hz,'Hz • paired waves, camera isolation, reacquisition and lip seal')
}
for(const soft of [false,true]){
 const c=cameraBudget(),hz=soft?30:60
 const first=c.sample(1/hz,hz,soft,false)
 assert(c.sample(1/hz,hz,soft,true)>=143)
 for(let i=0;i<2*hz;i++)c.sample(1.4/hz,hz,soft,false)
 assert(c.constrained&&!c.protecting)
 assert(c.sample(1/hz,hz,soft,false)>=150)
 for(let i=0;i<11*hz;i++)c.sample(1/hz,hz,soft,false)
 assert(!c.constrained)
 assert.equal(c.sample(1/hz,hz,soft,false),first)
 for(let i=0;i<hz;i++)c.sample(1/hz,hz,soft,false,1000/hz)
 assert(c.protecting)
 c.reset()
 assert(!c.constrained&&!c.protecting)
}
console.log('PASS camera-first load shedding, bounded protection and recovery')
