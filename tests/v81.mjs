import assert from 'node:assert/strict'
import {connection} from '../dist/v8/connection.js'
import '../dist/v8/tracker.js'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
const require=createRequire(import.meta.url)
const center={x:.5,y:.42,span:.23,tilt:0,smile:.06,facing:.85}
for(const hz of [24,30,60,120]){
 const dt=1/hz
 function sim(id=0){
  const controller=connection(()=>.6)
  let time=0,next=0
  function advance(n,pose={},overrides={}){
   let v
   for(let i=0;i<Math.ceil(n*hz);i++){
    time+=dt
    if(time>=next){
     if(pose!==false)controller.sample(pose===null?null:{...center,...pose},time)
     next+=1/12
    }
    v={identity:id,motion:1,press:0,contact:false,turnX:0,turnY:0,bank:0,lean:0,
       warmth:0,cheek:0,skew:0,lid:0,brow:0,browSide:0,shimmer:0,time,
       talk:0,fixation:[0,0,0,0],jaw:.7,seal:1,round:.2,...overrides}
    controller.apply(v,dt,time)
    for(const value of [...v.fixation,v.turnX,v.bank,v.lean,v.lid,v.warmth])assert(Number.isFinite(value))
    assert(v.jaw===.7&&v.seal===1&&v.round===.2)
   }
   return v
  }
  return {advance,controller}
 }
 const {advance,controller}=sim()
 const idle=advance(2.7)
 assert(controller.following&&idle.fixation[2]>.9)
 const first=advance(.13,{x:.81,y:.69})
 assert(first.fixation[0]/17>first.turnX/.116)
 const near=advance(.86,{x:.81,y:.69,tilt:.49,span:.39,smile:.81})
 assert(near.fixation[0]>12&&near.turnX>.079&&near.turnY>.046&&near.bank>.05)
 assert(near.lean>.025&&near.warmth>.35&&near.brow>.12)
 const manual=advance(.6,{smile:.91},{mood:'sad'})
 assert.equal(manual.warmth,0)
 const touching=advance(.3,{x:.84},{contact:true,press:1,fixation:[-12,3,1,.5]})
 assert.deepEqual(touching.fixation,[-12,3,1,.5])
 advance(.27,null);assert(controller.following)
 const searching=advance(.6,null)
 assert(!controller.following&&searching.fixation[2]>.65&&searching.brow>.05)
 assert(advance(4,null).fixation[2]<.025)
 const returned=advance(.8,{x:.2})
 assert(controller.following&&returned.warmth>.14&&returned.turnX<-.07)
 controller.stop()
 assert(advance(2,false).fixation[2]===0)
 const disabled=advance(1,{smile:.9,tilt:.49},{motion:0})
 assert.equal(disabled.fixation[2]+disabled.warmth+disabled.bank,0)
 const neutral=sim()
 neutral.controller.mirror=false
 const noMirror=neutral.advance(3,{tilt:.55,smile:.95})
 assert(noMirror.bank===0&&noMirror.warmth<.01)
 function aversion(id){
  const actor=sim(id)
  for(let i=0;i<9*hz;i++){
   const frame=actor.advance(dt)
   if(Math.abs(frame.fixation[0])>4){
    assert(Math.abs(actor.advance(.94).fixation[0])<2)
    return i*dt
   }
  }
  throw Error("Expected a glance away")
 }
 const l=aversion(0),n=aversion(1)
 assert(l>3&&n>l+1.4)
 console.log('PASS',hz,'Hz · eye lead, tilt, distance, smile, manual, touch, occlusion, return, personalities and reduced motion')
}
const read=name=>readFileSync(new URL('../dist/v8/models/'+name,import.meta.url))
const models=['face_detector','face_landmarks_detector','face_blendshapes'].map(n=>read(n+'.tflite'))
for(const variant of ['_simd','']){
 const name='tflite_web_api_cc'+variant
 const runtime=await require('../dist/v8/models/'+name+'.js')({wasmBinary:read(name+'.wasm')})
 const track=globalThis.createTracker(runtime,models)
 const frame={width:336,height:448,data:new Uint8Array(336*448*4)}
 assert.equal(track(frame),null)
 // Integration fixtures use only the existing two fictional portraits.
 if(process.argv.includes('--portraits')){
  const sample=(side,angle,size)=>{
   const data=execFileSync('convert',[new URL('../dist/lira54.webp',import.meta.url).pathname,
    '-resize','x'+size,'-background','#333','-rotate',String(angle),'-gravity',side,'-extent','336x448','-depth','8','rgba:-'])
   let result
   for(let j=0;j<6;j++)result=track({...frame,data})
   assert(result&&result.facing>=0&&result.smile>=0&&result.smile<=1)
   return result
  }
  const still=sample('center',0,448)
  assert(Math.abs(still.x-.5)<.045&&still.facing>.3)
  assert(sample('west',0,370).x>.62)
  assert(sample('east',0,370).x<.38)
  assert(sample('center',18,380).tilt<-.21)
  assert(sample('center',0,235).span<still.span*.67)
  assert.equal(track(frame),null)
  assert(sample('center',0,400).span>.19)
 }
 console.log('PASS local TFLite',variant||'scalar')
}
