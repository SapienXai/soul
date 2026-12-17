import {cameraBudget} from './priority.js'
import {connection} from './connection.js'

export function camera({wake,toast}){
 const el=id=>document.getElementById(id)
 const button=el('eyeContact'),sheet=el('cameraSheet'),start=el('cameraStart')
 const label=el('cameraStatus'),exit=el('cameraOff'),setting=el('cameraSetting')
 const settings=el('settings'),mirror=el('mirrorSmile'),info=el('cameraInfo')
 const adjust=el('ambientLight')
 const cadence=cameraBudget()
 const motion=connection(),rate=el('cameraRate')
 let session=null,state='off'
 const now=()=>performance.now()*.001
 function paint(next){
  if(next===state)return
  state=next
  const active=!!session,tracking=next==='tracking'
  button.dataset.state=next
  button.setAttribute('aria-pressed',String(active))
  button.title=active?'Turn off camera':'Eye contact'
  button.setAttribute('aria-label',active?(tracking?'Following you. Turn off camera':'Looking for you. Turn off camera'):'Eye contact')
  setting.textContent=active?'Turn off camera':'Eye contact'
  info.textContent=active?(tracking?'Following you':'Looking for a face'):'Off'
  exit.hidden=!active
 }
 function explain(message){
  label.textContent=message
  label.hidden=!message
 }
 function stop(){
  const old=session
  session=null
  if(old){
   clearTimeout(old.timer);clearTimeout(old.guard)
   old.worker?.terminate()
   old.stream?.getTracks().forEach(t=>t.stop())
   old.video.pause();old.video.srcObject=null;old.video.remove()
  }
  cadence.reset()
  motion.stop()
  rate.hidden=true;rate.textContent=''
  paint('off')
  start.textContent='Enable camera'
  start.disabled=false
  el('cameraCancel').textContent='Not now'
  explain('')
 }
 function fail(s,message){
  if(session!==s)return
  stop()
  if(sheet.open)explain(message)
  else if(!document.hidden)toast(message)
 }
 const loadError='Couldn’t start face tracking. Check your connection and try again.'
 const accessError='Camera access is blocked. Allow camera access in your browser settings or open this page in Chrome or Safari.'
 const lost='Camera stopped. Tap the eye to reconnect.'
 function capture(s){
  if(session!==s)return
  const video=s.video
  if(video.readyState<2||!video.videoWidth||s.last===video.currentTime){
   s.timer=setTimeout(()=>capture(s),55)
   return
  }
  const zoom=Math.min(1,448/Math.max(video.videoWidth,video.videoHeight))
  const width=Math.round(video.videoWidth*zoom),height=Math.round(video.videoHeight*zoom)
  s.sent=performance.now()
  s.last=video.currentTime
  // Only one frame in flight. Discard frames between samples instead of
  // building a queue and following a position from several seconds ago.
  const pixels=()=>{
   if(session!==s)return
   try{
    if(!s.ctx)s.ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true,alpha:false})
    const ctx=s.ctx
    if(ctx.canvas.width!==width||ctx.canvas.height!==height){
     ctx.canvas.width=width;ctx.canvas.height=height
    }
    ctx.drawImage(video,0,0,width,height)
    const frame=ctx.getImageData(0,0,width,height)
    s.worker.postMessage({frame,adjust:adjust.checked},[frame.data.buffer])
   }catch{fail(s,lost)}
  }
  if(s.bitmap){
   createImageBitmap(video).then(bitmap=>{
    if(session!==s){bitmap.close();return}
    try{s.worker.postMessage({bitmap,width,height,adjust:adjust.checked},[bitmap])}
    catch{bitmap.close();s.bitmap=false;pixels()}
   },()=>{s.bitmap=false;pixels()})
  }else pixels()
 }
 async function enable(){
  if(session)return
  if(+el('speed').value===0){
   explain('Motion is off. Increase Motion speed in Settings before starting eye contact.');return
  }
  if(!globalThis.isSecureContext||!navigator.mediaDevices?.getUserMedia){
   explain('Open the secure site in Chrome or Safari to use the front camera.');return
  }
  if(!globalThis.WebAssembly||!globalThis.Worker){
   explain('This browser can’t run face tracking. Try a recent version of Chrome or Safari.');return
  }
  const video=document.createElement('video')
  const s=session={video,last:-1,average:45,ready:false,interval:83}
  video.muted=true;video.playsInline=true;video.autoplay=true;video.className='sensor'
  video.setAttribute('aria-hidden','true')
  document.body.append(video)
  paint('starting')
  explain('Allow front camera access in your browser.')
  start.disabled=true;start.textContent='Waiting for permission…'
  el('cameraCancel').textContent='Cancel'
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{
    facingMode:{ideal:'user'},width:{ideal:480},height:{ideal:480},frameRate:{ideal:20,max:24}
   }})
   if(session!==s){stream.getTracks().forEach(t=>t.stop());return}
   s.stream=stream
   const track=stream.getVideoTracks()[0]
   if(!track||track.readyState==='ended'){fail(s,lost);return}
   if(track.getSettings?.().facingMode==='environment'){
    fail(s,'A front camera is required. Choose your front camera and try again.');return
   }
   track.onended=()=>fail(s,lost)
   video.onerror=()=>fail(s,lost)
   explain('Preparing on-device tracking. The first use downloads about 7 MB.')
   start.textContent='Getting ready…'
   s.guard=setTimeout(()=>fail(s,loadError),45000)
   video.srcObject=stream
   await video.play()
   if(session!==s)return
   s.worker=new Worker(new URL('./vision-worker.js',import.meta.url))
   s.worker.onerror=()=>fail(s,loadError)
   s.worker.onmessageerror=()=>fail(s,loadError)
   s.worker.onmessage=({data})=>{
    if(session!==s)return
    if(data.type==='error'){fail(s,loadError);return}
    if(data.type==='ready'){
     s.bitmap=data.bitmap&&typeof createImageBitmap==='function'
     capture(s);return
    }
    clearTimeout(s.guard)
    s.guard=setTimeout(()=>fail(s,lost),6000)
    if(!s.ready){
     s.ready=true;motion.mirror=mirror.checked
     wake()
     sheet.close()
     paint('looking')
     toast('Camera on. Tap the eye to turn it off.')
    }
    s.light=data.light
    motion.sample(data.face,now())
    const measured=performance.now()
    if(!s.begin){s.begin=measured;s.count=0}
    else s.count++
    if(measured-s.begin>=1150){
     if(el('monitor').checked){
      rate.hidden=false
      rate.textContent='Eye contact · '+Math.round(s.count*1000/(measured-s.begin))+' Hz · '+(motion.following?'Tracking':'Searching')
     }else rate.hidden=true
     s.begin=measured;s.count=0
    }
    const ms=measured-s.sent
    s.average+=.19*(ms-s.average)
    const target=Math.max(s.interval,data.face?Math.min(83,s.average*1.48):118)
    s.timer=setTimeout(()=>capture(s),Math.max(8,target-ms))
   }
  }catch(e){
   fail(s,e.name==='NotAllowedError'||e.name==='SecurityError'?accessError:
     e.name==='NotFoundError'?'No front camera found.':
     e.name==='NotReadableError'?'Camera unavailable. Close other camera apps and try again.':loadError)
  }
 }
 function toggle(){
  if(session){stop();toast('Camera off.');return}
  settings.close();explain('');sheet.showModal()
 }
 button.onclick=setting.onclick=exit.onclick=toggle
 start.onclick=enable
 el('cameraCancel').onclick=()=>{stop();sheet.close()}
 sheet.oncancel=stop
 sheet.onclose=()=>{if(!session?.ready)stop()}
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&session){stop();sheet.close()}})
 addEventListener('pagehide',()=>{stop();sheet.close()})
 return {
  stop,
  get following(){return !!session?.ready&&motion.following},
  get protecting(){return cadence.protecting},
  get constrained(){return cadence.constrained},
  apply(v,dt,elapsed,soft,hz,gpuMs){
   v.room=adjust.checked?session?.light:null
   if(session?.ready&&!v.motion){stop();toast('Camera off while motion is paused.')}
   if(session?.ready)session.interval=cadence.sample(elapsed,hz,soft,v.inTransition,gpuMs)
   motion.apply(v,dt,now())
   if(session?.ready)paint(motion.following?'tracking':'looking')
  }
 }
}
