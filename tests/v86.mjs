import assert from 'node:assert/strict'
import {connection} from '../dist/v8/connection.js'
import {living} from '../dist/v8/living.js'
import {gravity,offset} from '../dist/v8/perspective.js'
import {adapt,gpuTimer} from '../dist/v7/budget.js'
import '../dist/v8/light-sample.js'

const center={x:.5,y:.42,span:.23,tilt:0,smile:.06,facing:.85}
for(const hz of [24,30,60,120]){
 const dt=1/hz,cam=connection(()=>.9),update=living()
 let time=0,next=0
 function run(seconds,pose={},extra={}){
  let v
  for(let i=0;i<Math.ceil(seconds*hz);i++){
   time+=dt
   if(time>=next){
    if(pose!==false)cam.sample(pose===null?null:{...center,...pose},time)
    next+=1/12
   }
   v={identity:0,motion:1,press:0,contact:false,turnX:0,turnY:0,bank:0,lean:0,
      warmth:.16,cheek:0,skew:0,lid:0,brow:0,browSide:0,shimmer:0,time,
      talk:0,fixation:[0,0,0,0],jaw:0,hinge:0,seal:0,round:0,wide:0,tuck:0,
      gazeY:0,think:0,amp:0,accent:0,kick:0,light:.7,...extra}
   cam.apply(v,dt,time)
   update(v,dt,.52,-.14)
   assert([...v.orbit,...v.stage,...v.tension,...v.aura,v.blinkMood].every(Number.isFinite))
  }
  return v
 }
 const neutral=run(2.1)
 const happy=run(.94,{smile:.8,span:.37},{room:[.83,.92]})
 assert(happy.orbit[0]>.45&&happy.orbit[2]>.3&&happy.stage[3]>.42&&happy.aura[0]>.33)
 const echo=run(1.88)
 assert(echo.warmth>neutral.warmth+.033&&echo.warmth<happy.warmth)
 const curious=run(5,null)
 assert(curious.brow>.1&&curious.orbit[0]<.01)
 assert(run(.32).orbit[3]>.59)
 cam.stop()
 const off=run(.35,false)
 assert.equal(off.orbit[3],0)
 assert(Math.abs(off.warmth-.16)<.005) // residual camera easing
 const consonant=run(dt,false,{talk:1,jaw:.9,round:.6,seal:1})
 assert.equal(consonant.jaw,.9)
 assert(consonant.tension[3]===0)
 assert(consonant.tension[2]<-.4)
 assert(run(.8,false,{mood:'pensive'}).aura[2]>.92)
 const still=run(1,false,{motion:0})
 assert([...still.stage,...still.tension,...still.orbit,...still.aura.slice(0,3)].every(n=>Math.abs(n)<.0001))
 console.log('PASS',hz,'Hz · optics, light, cheeks, smile echo, reunion, lip seals, stop, thought and stillness')
}
const dark=new Uint8ClampedArray(16*12*4)
const read=()=>globalThis.sampleLight({data:dark,width:16,height:12})
assert(read()[0]<-.8&&read()[1]===0)
dark.fill(255)
assert(read()[0]>.8&&read()[1]===0)
for(let i=0;i<12;i++)dark.fill(0,i*64,i*64+32)
assert(read()[1]<-.8)
const start=gravity(54,0,0)
assert(offset(start,gravity(54,15,0))[0]>.3)
assert(offset(start,gravity(68,0,0))[1]>.4)
assert(offset(gravity(89.97,89,0),gravity(90.03,-89,0)).every(x=>x===0))
const budget=adapt()
let q=.87
for(let i=0;i<150;i++)q=budget.update(q,1/60,60,false,false,17)
assert(q<.87)
const reduced=q
for(let i=0;i<450;i++)q=budget.update(q,1/60,60,false,false,11)
assert(q>reduced)
let disjoint=false
const timer=gpuTimer({getExtension:()=>({TIME_ELAPSED_EXT:1}),getParameter:()=>disjoint,
 QUERY_RESULT_AVAILABLE:2,createQuery:()=>({}),beginQuery(){},endQuery(){},deleteQuery(){},
 getQueryParameter:(_,key)=>key===2?true:13000000})
for(let i=0;i<60;i++){timer.start(false);timer.finish()}
assert.equal(timer.load,13)
disjoint=true
for(let i=0;i<30;i++){timer.start(false);timer.finish()}
assert.equal(timer.load,0)
console.log('PASS sparse mirrored light, tilt, GPU pressure without dropped frames, recovery and disjoint samples')
const slow=adapt()
let tier=1
for(let i=0;i<130;i++)tier=slow.update(tier,.11,30,true,false)
assert.equal(tier,.26)
for(let i=0;i<290;i++)tier=slow.update(tier,1/30,30,true,false)
assert(tier>.26)
console.log('PASS constrained software renderer and recovery')
