import {songReader} from './recital.js'
const $=s=>document.querySelector(s)
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const title=$('#trackTitle'),time=$('#trackTime'),seek=$('#seek'),label=$('#trackLabel')
export function player(reader,onChange,notify){
 let audio,url='',worker,version=0,engine,source,loaded=false
 function release(){
  ++version
  worker?.terminate();worker=null
  if(audio){audio.onended=audio.onerror=audio.ontimeupdate=null;audio.pause();audio.removeAttribute('src');audio.load();audio=null}
  source?.disconnect();source=null
  if(url)URL.revokeObjectURL(url)
  url='';reader.set(null);loaded=false
 }
 function display(){
  if(!audio)return
  const duration=Number.isFinite(audio.duration)?audio.duration:0
  seek.disabled=!duration;seek.max=duration||1;seek.value=audio.currentTime
  seek.style.setProperty('--fill',100*seek.value/seek.max+'%')
  time.textContent=clock(audio.currentTime)+' / '+clock(duration)
  seek.setAttribute('aria-valuetext',time.textContent)
 }
 seek.oninput=()=>{if(audio){audio.currentTime=+seek.value;display()}}
 function pause(){audio?.pause();onChange('paused')}
 async function resume(){
  if(!audio)return
  const token=version
  try{
   if(audio.ended)audio.currentTime=0
   await Promise.all([engine.resume(),audio.play()])
   if(token===version&&!audio.paused)onChange('track')
  }catch(e){
   if(token!==version||e.name==='AbortError')return
   if(e.name==='NotAllowedError'){pause();notify('Tap Play to start.')}
   else failure()
  }
 }
 function failure(){release();onChange('idle');notify('Can’t play this file. Choose an MP3, WAV or another supported audio file.')}
 function prepare(file,context,analyser){
  release()
  const token=version
  engine=context
  audio=new Audio();audio.preload='auto';url=URL.createObjectURL(file)
  audio.onended=()=>{pause();display()}
  audio.onerror=failure;audio.ontimeupdate=audio.onloadedmetadata=display
  audio.src=url
  title.textContent=file.name.replace(/\.[^.]+$/,'')||file.name
  label.textContent='Analyzing…'
  source=context.createMediaElementSource(audio)
  source.connect(analyser);analyser.connect(context.destination)
  display();onChange('paused')
  // Precompute dynamics while the player prepares. Avoid decoding a very
  // long recording into a second in-memory buffer. Streaming remains usable.
  const realtime=()=>{if(token!==version)return;worker?.terminate();worker=null;label.textContent='Live analysis';loaded=true}
  async function build(){
   if(file.size>64000000||audio.duration>720)return realtime()
   const data=await file.arrayBuffer()
   if(token!==version)return
   const clip=await new OfflineAudioContext(1,1,16000).decodeAudioData(data)
   if(token!==version)return
   worker=new Worker(new URL('./audio-worker.js',import.meta.url),{type:'module'})
   worker.onerror=realtime
   worker.onmessage=({data})=>{
    if(token!==version)return
    if(data.result){reader.set(data);label.textContent='Song';loaded=true;worker.terminate();worker=null}
    else label.textContent='Analyzing '+Math.round(data.progress*100)+'%'
   }
   const a=clip.getChannelData(0).slice(),b=clip.numberOfChannels>1?clip.getChannelData(1).slice():null
   worker.postMessage([a,b],b?[a.buffer,b.buffer]:[a.buffer])
  }
  audio.addEventListener('loadedmetadata',()=>{if(token===version)build().catch(realtime)},{once:true})
 }
 return {prepare,release,resume,pause,get ready(){return loaded},get time(){return audio?.currentTime||0},get duration(){return audio?.duration||1}}
}
