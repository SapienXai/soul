import {choreograph} from './articulation.js'
import {greetingScript} from './speech.js'
const recordedPose=choreograph(greetingScript)
const text="Hello, Kazim. It's good to see you again."
const words=['həloʊ','kazɪm','ɪts','gʊd','tə','si','ju','əgɛn']
const marks=[0,.55,1.39,1.69,1.98,2.12,2.41,2.64,3.24]
const starts=Array.from(text.matchAll(/[^ ]+/g),match=>match.index)
const cues=[[40,'^']]
for(let j=0;j<words.length;j++){
 const from=marks[j]+.04,to=marks[j+1]-(j===1?.35:.035)
 cues.push([from*1000,' '])
 const phones=[...words[j]]
 const weight=p=>'aɛəɪiuʊo'.includes(p)?1.45:'rɾ'.includes(p)?.67:1
 const scale=(to-from)*1000/phones.reduce((v,p)=>v+weight(p),0)
 let time=from*1000
 for(const p of phones)cues.push([time+=weight(p)*scale,p])
}
const voicePose=choreograph(cues)
function installed(){
 try{
  const voices=globalThis.speechSynthesis?.getVoices().filter(v=>v.localService&&/^en([-_]|$)/i.test(v.lang))||[]
  return voices.find(v=>/samantha|serena|karen|moira|susan|zira|ava|aria|jenny|allison|victoria|female|siri/i.test(v.name))||voices[0]
 }catch{return null}
}
installed()
const {min,max}=Math
export function welcome(ctx,clip,done,fail){
 let synth=globalThis.speechSynthesis,voice=installed()
 let closed=false,timer,timeout,utterance,source,start=0,ready=false,offset=0
 let progress=0,anchor=0,word=0,device=false
 const epoch=performance.now()
 const cancel=()=>{
  closed=true
  clearTimeout(timer);clearTimeout(timeout)
  if(utterance){utterance.onstart=utterance.onend=utterance.onerror=null;synth.cancel();utterance=null}
  if(source){source.onended=null;source.stop();source.disconnect();source=null}
 }
 function finish(){
  if(closed)return
  cancel();done()
 }
 async function recording(){
  if(closed)return
  clearTimeout(timeout)
  if(utterance){utterance.onstart=utterance.onend=utterance.onerror=null;synth.cancel();utterance=null}
  device=false
  try{
   const buffer=await clip()
   if(closed)return
   source=ctx.createBufferSource();source.buffer=buffer
   source.connect(ctx.destination)
   source.onended=finish
   start=ctx.currentTime+max(.08,.78-(performance.now()-epoch)*.001)
   source.start(start)
   ready=true
  }catch{if(!closed){cancel();fail()}}
 }
 function say(){
  if(closed)return
  try{
   const u=utterance=new SpeechSynthesisUtterance(text)
   u.voice=voice;u.lang=voice.lang;u.rate=.93;u.pitch=1.015
   u.onstart=()=>{
    if(closed||utterance!==u)return
    clearTimeout(timeout)
    device=true;ready=true;anchor=performance.now()
    timeout=setTimeout(finish,9500)
   }
   // Boundary events can arrive irregularly. Correct phase with a short
   // glide, without replaying any consonant when a late event arrives.
   u.onboundary=e=>{
    if(!device||e.name!=='word')return
    const index=starts.indexOf(e.charIndex)
    if(index<=word)return
    word=index;offset=marks[index];anchor=performance.now()
   }
   u.onend=()=>{if(utterance===u)device?finish():recording()}
   u.onerror=()=>{if(utterance===u)device?finish():recording()}
   timeout=setTimeout(recording,1700)
   synth.speak(u)
  }catch{recording()}
 }
 if(voice&&!synth.speaking&&!synth.pending)timer=setTimeout(say,620)
 else recording()
 function sample(dt){
  const now=performance.now()
  if(!ready)return {time:min(-.06,-.72+(now-epoch)*.001),pose:recordedPose(0),device:false}
  if(!device){
   const stamp=ctx.getOutputTimestamp?.()
   const t=(stamp?.performanceTime>0?min(ctx.currentTime,stamp.contextTime+max(0,now-stamp.performanceTime)*.001):ctx.currentTime-min(.3,ctx.outputLatency||0))-start
   return {time:t,pose:recordedPose(max(0,t)),device:false}
  }
  const goal=offset+(now-anchor)*.001
  progress+=min(dt*2.5,max(0,goal-progress))
  return {time:progress,pose:voicePose(progress),device:true}
 }
 return {cancel,sample}
}
