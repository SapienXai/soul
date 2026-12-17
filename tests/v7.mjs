import assert from 'node:assert/strict'
import {anatomicalHead,sculpt} from '../dist/v7/anatomy.js'
import {registration} from '../dist/registration.js'
import {intention} from '../dist/v7/intent.js'
import {pacing,adapt,gpuTimer} from '../dist/v7/budget.js'
import {frameMeter} from '../dist/v6/meter.js'
import {timeline} from '../dist/morph-time.js'
import {atlasVS,pointVS,physicsFS} from '../dist/v6/particles.js'

assert(atlasVS.includes('tissue.x')&&pointVS.includes('rivers')&&physicsFS.includes('advectLight'))
assert(sculpt(478,778,0)>sculpt(594,778,0)+90)
for(const full of [true,false]){
 const {vertices:v,weights,indices,rows}=anatomicalHead(full),delta=registration(v)
 const n=v.length/16
 assert(n<65535&&indices.every(i=>i<n))
 assert(v.every(Number.isFinite)&&weights.every(x=>x>=0&&x<=1))
 assert.equal(n*4,weights.length)
 let seam=0,lowest=Infinity
 for(let k=0;k<n;k++){
  if(v[k*16+12]!==1)continue
  for(let j=0;j<3;j++){
   assert.equal(v[k*16+j],v[(k-1)*16+j])
   assert.equal(delta[k*4+j],delta[(k-1)*4+j])
  }
  seam++
 }
 assert.equal(seam,n/rows)
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i],b=indices[i+1],c=indices[i+2]
  const xy=(k,t,j)=>v[k*16+j]+delta[k*4+j]*t*(1-(1-t)*delta[k*4+3])
  const det=t=>(xy(b,t,0)-xy(a,t,0))*(xy(c,t,1)-xy(a,t,1))-(xy(c,t,0)-xy(a,t,0))*(xy(b,t,1)-xy(a,t,1))
  const area=det(0)
  if(area<.001)continue
  for(let j=1;j<=12;j++)lowest=Math.min(lowest,det(j/12)/area)
 }
 assert(lowest>.55)
 console.log('PASS anatomy, lip seam and registered triangle area',n,lowest)
}
const base={motion:1,sceneMode:'idle',mood:'auto',press:0,amp:0,gazeX:0,gazeY:0,turnX:0,turnY:0,bank:0,lean:0,brow:0,browSide:0,warmth:0,cheek:0,skew:0,lid:0,breath:0,shimmer:0,directed:0,seal:1,jaw:0}
for(const hz of [15,30,60,90,120]){
 const act=intention(()=>.44)
 let gaze=0,smile=0,prev=0
 for(let j=1;j<=hz*60;j++){
  const v={...base}
  act(v,1/hz,false,.4)
  assert(Math.abs(v.turnX-prev)<.024)
  prev=v.turnX
  assert.equal(v.seal,1);assert.equal(v.jaw,0)
  gaze=Math.max(gaze,Math.abs(v.gazeX))
  smile=Math.max(smile,v.warmth)
 }
 assert(gaze>.012&&smile>.13)
 const frozen={...base,motion:0}
 act(frozen,1/hz)
 assert.deepEqual(frozen,{...base,motion:0})
}
console.log('PASS idle, motion preference and lip isolation')
for(const Hz of [60,90,120,144]){
 const p=pacing()
 const counts=[0,0,0]
 for(let i=0;i<Hz*30;i++){
  const now=i*1000/Hz
  if(p.due(now,false,i>=Hz*26,false))counts[i<Hz*22?0:i<Hz*26?1:2]++
 }
 assert(Math.abs(counts[0]-1320)<4&&Math.abs(counts[1]-120)<4&&Math.abs(counts[2]-240)<4)
}
const q=adapt()
let scale=1
for(let j=0;j<100;j++)scale=q.update(scale,j===3?.13:1/60,60,false,false)
assert.equal(scale,1)
for(let j=0;j<100;j++)scale=q.update(scale,.045,60,false,true)
assert(scale>=.42&&scale<.55)
const low=scale
for(let j=0;j<900;j++)scale=q.update(scale,1/60,60,false,true)
assert.equal(scale,low)
for(let j=0;j<1800;j++)scale=q.update(scale,1/60,60,false,false)
assert(scale>.65)
console.log('PASS cadence, idle power saving, load and recovery')
const report={},btn={},panel={},info={}
const m=frameMeter({},panel,info,btn,report)
const e={modern:true,canvas:{width:780,height:1688},particles:359000,backend:'test'}
for(let i=0;i<90;i++)m.sample(i*1000/60,e,i<60)
btn.checked=true;btn.onchange()
assert.match(report.textContent,/Last Morph.*60 FPS.*16.7 ms/)
m.clear()
assert.equal(report.textContent,'')
const gl={getExtension:()=>({TIME_ELAPSED_EXT:1}),getParameter:()=>false,QUERY_RESULT_AVAILABLE:2,createQuery:()=>({}),beginQuery(){},endQuery(){},deleteQuery(){},getQueryParameter:(_,key)=>key===2?ready:3200000}
let ready=false
const timer=gpuTimer(gl)
timer.start(true);timer.finish();timer.start(true);assert.equal(timer.ms,0)
ready=true;timer.start(true);assert.equal(timer.ms,3.2)
for(const rate of [5,15,30,60,120]){
 const c=timeline()
 c.sample(0);c.change()
 for(let i=1;i<rate*4;i++){
  c.sample(i/rate)
  if(i/rate<3.8)assert(c.performance().reserve)
 }
 assert(!c.busy)
}
console.log('PASS non-blocking GPU readings, last Morph statistics and blink reservation')
