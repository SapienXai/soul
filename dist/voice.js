import {cameraWeight} from './v8/priority.js'
import {living} from './v8/living.js'
import {perspective} from './v8/perspective.js'
import {camera} from './v8/camera.js'
import {pacing,adapt} from './v7/budget.js'
import {encounter,listening} from './encounter.js'
import {welcome} from './welcome.js'
import {moods} from './acting.js'
import {attention} from './attention.js'
import {frameMeter} from './v6/meter.js'
import {timeline} from './morph-time.js'
import {portrait} from './portrait.js'
import {player} from './player.js'
import {recital,songReader} from './recital.js'
import {singing} from './singing.js'
import {performanceLayer} from './performance.js'
import {presence} from './presence.js'
import {speech,live,articulate} from './articulation.js'
const $=s=>document.querySelector(s)
const {sin,cos,max,min,abs,exp}=Math
const buttons=[$('#play'),$('#mic'),$('#think')]
const [play,mic,thought]=buttons,main=$('main'),dialog=$('#settings'),sea=$('#sea'),full=$('#full')
const bars=[...document.querySelectorAll('b')], file=$('input[type=file]')
const speed=$('#speed'),face=$('#face'),power=$('#power')
const stats=$('#stats'),monitor=$('#monitor')
const meter=frameMeter(stats,$('#fps'),$('#backend'),monitor,$('#lastMorph'))
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
if(reduce)speed.value=0
let notice
function toast(message=''){
 clearTimeout(notice);$('#notice').textContent=message
 if(message)notice=setTimeout(()=>$('#notice').textContent='',5200)
}
const S={mood:'auto',moodTake:0,time:.92,travel:0,age:0,amp:0,high:0,talk:0,listen:0,think:0,jaw:0,round:0,wide:0,focus:.83,press:0,tx:0,ty:0,motion:1,light:.67,theme:0}
const life=presence(),perform=performanceLayer(),captured=$('#captured')
const gestures=recital(),reader=songReader(),local=player(reader,state,toast)
let userFrame
let demoTime=0,selection='song',songClip
const music=singing(),ring=$('#ring circle')
function choose(kind){
 selection=kind
 $('#song').setAttribute('aria-pressed',kind==='song')
 $('#speech').setAttribute('aria-pressed',kind==='demo')
 state('idle')
}
$('#speech').onclick=()=>choose('demo')
$('#song').onclick=()=>choose('song')
document.addEventListener('pointerdown',life.wake,{passive:true})
document.addEventListener('keydown',life.wake)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)life.wake()})
const intro=fetch('welcome.mp3').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null)
let introClip
const demo=fetch('hello.mp3').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null)
let audio,output,stream,analyser,recording,begin=0,serial=0,mode='idle',peak=.09,hold=false,thoughtAt=0
const wave=new Float32Array(1024),bins=new Float32Array(512),spectrum=new Uint8Array(512)
const vision=camera({wake,toast})
const actLiving=living(),viewpoint=perspective($('#parallax'),$('#tiltStatus'))
const direct=encounter(),meeting=$('#meeting'),salute=$('#salute'),accept=$('#accept'),leave=$('#leave')
let greeting=null,observe,previousCaption='',lastScene=''
const encounterModes=['meet','greet','invite','awaitMic','listen']
function inMeeting(){return encounterModes.includes(mode)}
function caption(text){
 if(text===previousCaption)return
 previousCaption=text;salute.textContent=text
}
function present(){
 const visible=inMeeting()
 $('footer').classList.toggle('meeting',visible)
 meeting.hidden=!visible
 meeting.dataset.step=mode
 accept.hidden=mode!=='meet'&&mode!=='invite'
 $('#acceptText').textContent=mode==='meet'?(clock.target?'Meet Nova':'Meet Lira'):'Enable mic'
 leave.textContent=mode==='listen'?'Stop listening':mode==='awaitMic'?'Cancel':mode==='invite'?'Done':'Skip'
 caption(({greet:'Hello, Kazim.',invite:'Your turn.',awaitMic:'Waiting for mic permission',listen:'I’m listening.'})[mode]||'')
 if(mode!=='listen')S.reply=null
 if(mode!=='greet'){S.deviceVoice=false;meeting.style.setProperty('--level',1)}
 lastScene=''
}
function state(next){
 mode=next
 present()
 $('#moodAction').textContent=mode==='idle'?'Speak':mode==='paused'?'Resume':mode==='track'?'Pause':mode==='mic'||mode==='permission'?'Turn off mic':'Stop'
 const active=mode!=='idle',custom=mode==='track'||mode==='paused'
 $('#track').hidden=$('#replace').hidden=$('#clear').hidden=!custom
 mic.hidden=thought.hidden=custom
 play.classList.toggle('playing',mode==='track')
 $('.modes').hidden=active||hold
 $('.state').hidden=custom||(!active&&!hold)
 play.classList.toggle('singing',mode==='song')
 if(mode==='song')ring.setAttribute('stroke-dashoffset','1')
 $('#status').textContent=({idle:hold?'Listening demo':'Listen to me',load:'Getting ready',permission:'Waiting for mic permission',mic:'Following your voice',inhale:'Getting ready',demo:'Speaking',song:'Eternal Light',track:'Playing song',paused:'Ready',think:'Thinking'})[mode]||''
 play.classList.toggle('active',active&&mode!=='paused')
 play.ariaLabel=play.title=custom?(mode==='track'?'Pause':'Play song'):active?'Stop':selection==='song'?'Play Eternal Light':'Play speech sample'
 const listening=mode==='mic'||mode==='permission'
 mic.ariaLabel=mic.title=listening?'Turn off mic':'Enable mic'
 mic.setAttribute('aria-pressed',listening)
 thought.setAttribute('aria-pressed',mode==='think')
}
function stop(){
 serial++
 greeting?.cancel();greeting=null;observe=null
 local.release();userFrame=null
 if(output){output.onended=null;output.stop?.();output.disconnect();output=null}
 stream?.getTracks().forEach(tr=>tr.stop());stream=null
 analyser?.disconnect();analyser=null;peak=.09;hold=false;state('idle')
}
async function greet(){
 stop();toast()
 const id=serial
 demoTime=-.78
 state('greet')
 try{
  audio??=new AudioContext()
  await audio.resume()
  if(id!==serial)return
  greeting=welcome(audio,async()=>introClip??=await audio.decodeAudioData((await intro).slice(0)),
   ()=>{if(id===serial){greeting=null;state('invite');hide(false)}},
   ()=>{if(id===serial){stop();toast('Couldn’t play the welcome audio.')}})
 }catch{if(id===serial){stop();toast('Couldn’t start audio. Try again.')}}
}
function markWelcome(){
 try{sessionStorage.setItem('lira.welcome53','1')}catch{}
}
accept.onclick=()=>{
 markWelcome()
 if(mode==='meet')greet()
 else if(mode==='invite')start('listen')
}
leave.onclick=()=>{markWelcome();stop();hide(false)}
async function start(kind,track){
 stop();toast()
 const id=serial
 const receiving=kind==='mic'||kind==='listen'
 state(kind==='listen'?'awaitMic':receiving?'permission':'load')
 try{
  audio??=new AudioContext()
  if(track){
   analyser=audio.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.26
   local.prepare(track,audio,analyser)
   return
  }
  const ready=audio.resume()
  if(receiving){
   const media=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false})
   if(serial!==id){media.getTracks().forEach(tr=>tr.stop());return}
   stream=media
   stream.getAudioTracks()[0].onended=()=>{if(serial===id)stop()}
   await ready;if(serial!==id)return
   output=audio.createMediaStreamSource(stream)
  }else{
   await ready;if(serial!==id)return
   let clip
   if(kind==='song'){
    if(!songClip){
     const res=await fetch('eternal-light.mp3')
     if(!res.ok)throw Error('audio')
     if(serial!==id)return
     songClip=await audio.decodeAudioData(await res.arrayBuffer())
    }
    clip=songClip
   }else clip=recording??=await audio.decodeAudioData((await demo).slice(0))
   if(serial!==id)return
   output=audio.createBufferSource();output.buffer=clip
   output.onended=()=>{if(id===serial)stop()}
  }
  analyser=audio.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.26
  output.connect(analyser)
  if(!receiving){
   analyser.connect(audio.destination)
   begin=audio.currentTime+(kind==='demo'?1.15:kind==='song'?.94:.04)
   output.start(begin)
  }
  if(kind==='listen')observe=listening()
  state(kind==='demo'?'inhale':kind)
 }catch(e){
  if(id!==serial)return
  stop()
  if(kind==='listen')state('invite')
  toast(receiving?'Can’t access your mic. Check your browser permissions.':'Couldn’t play audio. Try again or choose another file.')
 }
}
play.onclick=()=>mode==='paused'?local.resume():mode==='track'?local.pause():mode==='idle'?start(selection):stop()
$('#clear').onclick=stop
$('#upload').onclick=$('#replace').onclick=()=>file.click()
mic.onclick=()=>mode==='mic'||mode==='permission'?stop():start('mic')
thought.onclick=()=>{const off=mode==='think';stop();if(!off){state('think');thoughtAt=performance.now()}}
$('#more').onclick=()=>dialog.showModal()
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)dialog.close()}}
$('#file').onclick=()=>file.click()
file.onchange=()=>{
 if(!file.files.length)return
 const picked=file.files[0];file.value=''
 if(dialog.open)dialog.close()
 closeMoods(false)
 start('track',picked)
}
const palettes=[...document.querySelectorAll('.colors button')]
palettes.forEach((btn,i)=>btn.onclick=()=>{S.theme=i;palettes.forEach(b=>b.setAttribute('aria-pressed',b===btn))})
full.hidden=!document.fullscreenEnabled
full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('Full screen is unavailable in this browser.')}}
document.onfullscreenchange=()=>{
 full.ariaLabel=full.title=document.fullscreenElement?'Exit full screen':'Full screen'
 full.querySelector('path').setAttribute('d',document.fullscreenElement?'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5':'M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5')
}
function hide(on){
 main.classList.toggle('hidden',on)
 $('#faces').inert=$('#morphBar').inert=$('#comparison').inert=$('header').inert=$('footer').inert=on
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'||e.key==='Tab')hide(false)})
let touch=null,tx=0,ty=0,delay,taps=0
function position(e){
 tx=(e.clientX-innerWidth*.5)*1024/innerHeight
 ty=(e.clientY-innerHeight*.5)*1024/innerHeight
}
sea.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 if(sleeping){wake();return}
 touch={x:e.clientX,y:e.clientY,t:e.timeStamp,id:e.pointerId,drag:false}
 position(e);sea.setPointerCapture(e.pointerId)
 S.cancelled=false;touch.tx=tx;touch.ty=ty
 if(S.press<.05){S.tx=tx;S.ty=ty}
 delay=setTimeout(()=>{if(!engine?.morph&&touch&&!touch.drag&&mode==='idle'){hold=true;state('idle')}},290)
}
sea.onpointermove=e=>{
 if(touch?.id!==e.pointerId)return
 position(e)
 if(Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>10){
  touch.drag=true
  if(hold){hold=false;state('idle')}
 }
}
function release(e){
 if(!touch||touch.id!==e.pointerId)return
 clearTimeout(delay)
 S.cancelled=e.type!=='pointerup'
 if(!S.cancelled&&!touch.drag)taps++
 if(e.type==='pointerup'&&!inMeeting()&&!hold&&!touch.drag&&e.timeStamp-touch.t<290)hide(!main.classList.contains('hidden'))
 touch=null;hold=false;if(mode==='idle')state('idle')
}
sea.onpointerup=sea.onpointercancel=sea.onlostpointercapture=release
sea.oncontextmenu=e=>e.preventDefault()
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(delay);touch=null;S.cancelled=true;hold=false;if(mode==='track')local.pause();else if(mode!=='paused')stop();hide(false)}})
addEventListener('pagehide',stop)
const clamp=x=>max(0,min(1,x))
function energy(dt){
 userFrame=null
 let amp=0,high=0,rms=0,pose=[0,0,0]
 if(mode==='greet'&&greeting){
  const sample=greeting.sample(dt)
  demoTime=sample.time;S.deviceVoice=sample.device
  pose=sample.pose
  amp=clamp((pose[0]-.04)*1.42+.25*pose[2]);high=.24*amp
  caption(demoTime>(sample.device?1.32:1.75)?'It’s good to see you again.':'Hello, Kazim.')
  meeting.style.setProperty('--level',.88+amp*1.65)
 }
 if(analyser){
  analyser.getFloatTimeDomainData(wave)
  analyser.getFloatFrequencyData(bins)
  analyser.getByteFrequencyData(spectrum)
  let bass=0,mid=0
  for(let i=0;i<1024;i++)rms+=wave[i]*wave[i]
  rms=Math.sqrt(rms/1024)
  peak=max(.046,peak*exp(-dt*.6),rms)
  amp=clamp((max(0,rms-.004)/peak)**.68)
  for(let i=2;i<160;i++){
   const f=audio.sampleRate*i/1024,a=spectrum[i]/255
   if(f<850)bass=max(bass,a)
   else if(f<2400)mid=max(mid,a)
   else high=max(high,a)
  }
  high*=amp
  if(mode==='listen'){
   S.reply=observe(rms,bass,mid,high,dt)
   const {stage,burst}=S.reply
   if(lastScene!==stage){
    caption(({ready:'I’m listening.',voice:'Listening…',reflect:'Thinking…',respond:'I heard you.'})[stage])
    lastScene=stage
   }
   amp*=burst;high*=burst
   meeting.style.setProperty('--level',.84+amp*2.1)
  }
  if(mode==='inhale'&&audio.currentTime>=begin)state('demo')
  if(mode==='demo'||mode==='song'){
   // Align to what the speaker plays, including headset buffering.
   const stamp=audio.getOutputTimestamp?.()
   const played=stamp?.performanceTime>0
    ?min(audio.currentTime,stamp.contextTime+max(0,performance.now()-stamp.performanceTime)*.001)
    :audio.currentTime-min(.35,audio.outputLatency||0)
   demoTime=mode==='song'?max(-.94,played-begin):max(0,played-begin)
   if(mode==='song'){
    pose=music.score(demoTime)
    amp=music.voice
    high=music.sparkle
    ring.setAttribute('stroke-dashoffset',1-clamp(demoTime/songClip.duration))
   }else pose=speech(demoTime)
  }
  else if(mode==='mic'){
   pose=live(bins,audio.sampleRate,amp,amp*clamp((bass-mid)*3+.14),high)
  }
  else if(mode==='track'){
   const fallback=live(bins,audio.sampleRate,amp,amp*clamp((bass-mid)*3+.14),high)
   userFrame=reader.read(local.time,dt,local.duration,fallback,amp,high,bass)
   pose=userFrame.p;amp=userFrame.voice;high=userFrame.treble
  }
 }
 function follow(key,x,k){S[key]+=(x-S[key])*(1-exp(-k*dt))}
 follow('listen',+(mode==='listen'||mode==='invite'||mode==='mic'||mode==='inhale'||hold),4.5)
 follow('talk',+(mode==='greet'||mode==='demo'||mode==='track'||mode==='song'),5)
 follow('amp',amp,amp>S.amp?22:9)
 follow('high',high,13)
 articulate(S,dt,mode==='greet'?'demo':userFrame?'song':mode==='mic'?'track':mode,pose)
 life.step(S,dt,mode,rms,wave,audio?.sampleRate||48000,!!touch||hold||dialog.open||mode==='paused'||mode==='track',true)
}
let engine,last=0,quality=1
const pacer=pacing(),budget=adapt()
function resetTiming(){
 last=0;pacer.reset();budget.reset();meter.clear()
}
document.addEventListener('visibilitychange',resetTiming)
document.addEventListener('pointerdown',pacer.reset,{passive:true})
function frame(now){
 requestAnimationFrame(frame)
 if(document.hidden||!engine)return
 const elapsed=(now-last)*.001
 const active=mode!=='idle'||vision.following||touch||hold||clock.busy||clock.open||previous||sleeping&&rest<.997
 const hz=pacer.due(now,engine.soft,active,sleeping&&rest>.997)
 if(!hz)return
 const delta=last?min(.25,elapsed):1/60;last=now
 const dt=min(.15,delta)
 S.age+=delta
 const ease=(a,b,k)=>a+(b-a)*(1-exp(-k*dt))
 const age=(now-thoughtAt)*.001
 if(mode==='think'&&age>5.4)stop()
 S.think=ease(S.think,+(mode==='think'),2.6)
 S.tx=ease(S.tx,tx,18);S.ty=ease(S.ty,ty,18)
 S.press=ease(S.press,+!!touch,touch?10:3.4)
 S.motion=+speed.value/100
 S.contact=!!touch
 S.plateHeight=max(1586,855*innerHeight/max(1,innerWidth))
 S.dragX=touch?.drag?(tx-touch.tx)*S.plateHeight/1024:0
 S.dragY=touch?.drag?(ty-touch.ty)*S.plateHeight/1024:0
 S.tapSerial=taps
 const [identity]=clock.sample(S.age)
 S.identity=identity
 const cue=clock.performance(S.motion)
 S.delayBlink=cue.reserve
 energy(dt)
 S.time+=dt*S.motion*(.84+S.listen*.1+S.amp*.39+S.think*.47)
 S.travel+=dt*S.motion*(.77+.15*sin(S.time*1.13)+S.listen*.47+S.amp*.93+S.think*.86+.092*S.breath+.18*S.accent)
 const presence=+face.value/100
 const pulse=sin(.71*S.time+.53)+.42*cos(.43*S.time)
 S.focus=ease(S.focus,clamp(presence*(.98+.084*pulse+.14*S.listen+.18*S.talk-.22*S.think)),3.1)
 S.light=(.666+.04*pulse+.06*S.listen+.08*S.talk+.025*S.amp+.023*S.breath)*power.value/100
 const song=mode==='song'
 S.sceneMode=mode
 S.lineTime=mode==='track'?local.time:demoTime
 S.held=hold
 S.autoAct=captured.checked
 const visual=perform(S,dt,song||userFrame?'stage':mode,demoTime,captured.checked)
 music.stage(visual,dt,song,captured.checked)
 gestures(visual,dt,song,captured.checked,userFrame?userFrame.t:demoTime,userFrame)
 visual.identity=identity;visual.inTransition=clock.busy;visual.sleeping=sleeping||rest>.02
 direct(visual,dt)
 const particleShot=engine.modern&&clock.busy
 visual.compare86=!!(engine.modern&&compareMotion.checked&&variantA)
 visual.cameraWeight=engine.modern&&!visual.compare86
  ?(particleShot?cameraWeight(clock.cinema(S.motion)[1]):1):undefined
 vision.apply(visual,dt,elapsed,engine.soft,hz,engine.gpuLoad)
 // Shared by both views during the fade. Leave audio, jaw and lip timing intact.
 visual.breath+=.64*cue.inhale
 visual.lean+=.051*cue.inhale
 visual.turnY-=.021*cue.inhale
 visual.turnX+=.041*cue.turn
 visual.bank-=.013*cue.turn
 visual.light*=1+.038*cue.inhale
 visual.blink=max(visual.blink,cue.blink)
 visual.refocus=max(cue.focus,visual.fixation[3]*.92)*(1-visual.press)
 const viewpointShift=viewpoint(dt)
 actLiving(visual,dt,viewpointShift[0],viewpointShift[1])
 S.blinkMood=visual.blinkMood
 S.travel+=dt*S.motion*(.36*visual.chorus+.31*visual.kick)
 // Resizing clears the drawing buffer. Resize before the draw so a
 // quality change cannot present an empty frame for one refresh.
 // First ease camera inference. Keep the surface resolution and the
 // same particle IDs through a shot. Discard overloaded samples while
 // the camera is settling so they cannot trigger a second downgrade.
 if(vision.protecting||particleShot)budget.reset()
 else if(S.age>1&&!previous&&rest<.997){
  const q=budget.update(quality,elapsed,hz,engine.soft,clock.busy||touch||vision.constrained,engine.gpuLoad)
  if(q!==quality){
   quality=q
   if(engine.tune)engine.tune(q)
   else engine.resize(q)
  }
 }
 const restSpeed=reduce?.32:sleeping?2.8:2.18
 restPhase=max(0,min(1,restPhase+(sleeping?1:-1)*dt/restSpeed))
 rest=restPhase*restPhase*(3-2*restPhase)
 visual.rest=rest
 if(resizePending){engine.resize(quality);resizePending=false}
 visual.measuring=meter.visible
 engine.paint(visual)
 meter.sample(now,engine,particleShot,visual.compare86)
 if(dream.disabled!==clock.busy)markMorph()
 // Both renderers receive the same pose during the crossfade. No
 // background loop for the hidden view, and no change to the audio clock.
 if(previous&&now<fadeEnd)previous.paint(visual)
 else previous=null
 for(let i=0;i<5;i++){
  const motion=.56+.38*sin(3.6*S.time+i*1.5)
  bars[i].style.transform='scaleY('+(.24+motion*(1-.34*abs(i-2))+S.amp*(.9+.3*sin(i+S.time*17)))+')'
 }
}
let previous=null,fadeEnd=0,requested=0
const cache=new Map()
const viewButtons=[$('#human'),$('#morph')]
const faces=$('#faces'),characters=[$('#lira'),$('#nova')]
const params=new URLSearchParams(globalThis.location?.search)
let initial=0
try{initial=Number(localStorage.getItem('lira.character')==='nova')}catch{}
if(params.get('face')==='lira'||params.get('face')==='nova')initial=Number(params.get('face')==='nova')
if(params.get('v')==='53')initial=0
const clock=timeline(reduce,initial),changeFace=$('#transform'),split=$('#split'),morphBar=$('#morphBar')
const compareMotion=$('#compareMotion'),motionA=$('#motionA'),motionB=$('#motionB')
compareMotion.checked=params.get('compare')==='1'
let variantA=compareMotion.checked&&params.get('motion')==='86'
const dream=$('#dream'),oldMorph=$('#oldMorph'),newMorph=$('#newMorph')
let sleeping=false,rest=0,restPhase=0
function wake(){
 sleeping=false;markMorph()
}
function markMorph(){
 const name=version===53&&!engine?.morph?'Lira':clock.target?'Nova':'Lira'
 if(mode==='meet')$('#acceptText').textContent='Meet '+name
 const next=clock.target?'Lira':'Nova'
 characters.forEach((button,i)=>{
  button.setAttribute('aria-pressed',String(i===clock.target))
  button.disabled=clock.busy
 })
 sea.ariaLabel=engine?.morph?'Animated particle face of '+name:'Animated portrait of '+name
 changeFace.title='Transform into '+next
 changeFace.setAttribute('aria-label','Morph face into '+next)
 const paired=!!engine?.modern&&compareMotion.checked&&!sleeping
 dream.hidden=!engine?.modern||paired
 motionA.hidden=motionB.hidden=!paired
 morphBar.classList.toggle('paired',paired)
 compareMotion.disabled=motionA.disabled=motionB.disabled=clock.busy
 motionA.setAttribute('aria-pressed',String(variantA))
 motionB.setAttribute('aria-pressed',String(!variantA))
 dream.disabled=clock.busy
 dream.setAttribute('aria-pressed',String(sleeping))
 dream.setAttribute('aria-label',sleeping?'Wake up':'Sleep')
 dream.title=sleeping?'Wake up':'Sleep'
 $('#wakeText').hidden=!sleeping
 split.hidden=changeFace.hidden=sleeping
 split.disabled=changeFace.disabled=clock.busy
 split.setAttribute('aria-pressed',String(clock.open))
 $('#splitText').textContent=clock.open?'Gather':'Scatter'
}
dream.onclick=()=>{
 if(sleeping){wake();return}
 if(clock.busy||!engine?.modern)return
 if(clock.open)clock.disperse()
 vision.stop()
 sleeping=true;markMorph()
}
split.onclick=()=>{clock.disperse();markMorph()}
function switchCharacter(){
 if(clock.busy)return
 clock.change(!engine?.morph,engine?.modern&&compareMotion.checked)
 try{localStorage.setItem('lira.character',clock.target?'nova':'lira')}catch{}
 markMorph()
}
changeFace.onclick=switchCharacter
characters.forEach((button,i)=>button.onclick=()=>{
 if(i!==clock.target)switchCharacter()
})
// Every renderer, including both sides of a transition, shares one
// attention controller. Advance its springs just once per audio frame.
const gaze=attention()
let cachedPose,poseFrame=-1
function sharedPose(v){
 if(v.age!==poseFrame){cachedPose=gaze(v);poseFrame=v.age}
 return cachedPose
}
let generation=params.get('v')==='54'?'morf54':'morf'
function markGeneration(){
 oldMorph.setAttribute('aria-pressed',String(generation==='morf54'))
 newMorph.setAttribute('aria-pressed',String(generation==='morf'))
}
markGeneration()
function edition(key){
 dialog.close();hide(false)
 return selectView(key)
}
oldMorph.onclick=()=>edition('morf54')
newMorph.onclick=()=>edition('morf')
function chooseMotion(a){
 if(clock.busy)return
 variantA=a
 meter.clear()
 markMorph()
}
motionA.onclick=()=>chooseMotion(true)
motionB.onclick=()=>chooseMotion(false)
compareMotion.onchange=async()=>{
 chooseMotion(false)
 if(compareMotion.checked){
  await edition('morf')
  if(!engine?.modern){compareMotion.checked=false;return}
  wake()
  toast('A · V8.6    B · V8.7')
 }
}
let choice='portrait'
try{choice=localStorage.getItem('lira.view')||choice}catch{}
if(params.has('v'))choice='portrait'
if(['morf','morph'].includes(params.get('mode')))choice='morf'
if(params.get('mode')==='portrait')choice='portrait'
function mark(matter){
 viewButtons[0].setAttribute('aria-pressed',String(!matter))
 viewButtons[1].setAttribute('aria-pressed',String(matter))
}
// Keep one audio clock for both portraits and load the old mesh only
// when requested. Never rebuild a mic graph or restart the music.
let version=new URLSearchParams(globalThis.location?.search).get('v')==='53'?53:54
const comparison=$('#comparison')
function markVersion(){
 $('#previousVersion').setAttribute('aria-pressed',String(version===53))
 $('#currentVersion').setAttribute('aria-pressed',String(version===54))
 $('#version').textContent=version===53?'V5.3':'V5.4'
}
markVersion()
$('#compare').onclick=async()=>{
 dialog.close();hide(false)
 await selectView(version)
 if(engine&&!engine.morph){comparison.hidden=false;faces.hidden=true}
}
$('#endCompare').onclick=async()=>{
 comparison.hidden=true
 if(version===53)await selectView(54)
 faces.hidden=!!engine?.morph
 $('#more').focus({preventScroll:true})
}
$('#previousVersion').onclick=()=>selectView(53)
$('#currentVersion').onclick=()=>selectView(54)
function prepare(key){
 if(cache.has(key))return cache.get(key)
 const depth=()=>+face.value/100
 const view=key==='morf'?import('./v6/engine.js').then(mod=>mod.morph($('#living'),depth,sharedPose,clock)):
  key==='morf54'?import('./morph.js').then(mod=>mod.morph($('#matter'),depth,sharedPose,clock)):
  key===53?import('./v53/portrait.js').then(mod=>mod.portrait($('#classic'),depth,sharedPose)):
  portrait($('#portrait'),depth,sharedPose,clock)
 view.catch(()=>cache.delete(key))
 cache.set(key,view)
 return view
}
async function selectView(key,fallback=true){
 const token=++requested
 const matter=key==='morf'||key==='morf54'
 mark(matter)
 const group=$('#views')
 group.setAttribute('aria-busy','true')
 try{
  const renderer=await prepare(key)
  if(token!==requested)return
  if(engine===renderer){if(sleeping)wake();return}
  const first=!engine
  morphBar.hidden=!matter
  sleeping=false;rest=restPhase=0
  dream.hidden=!renderer.modern
  if(matter){
   generation=key;markGeneration()
   if(!engine?.morph)clock.enter()
  }
  resetTiming()
  if(!matter){
   version=key;markVersion()
   if(engine?.morph&&clock.open)clock.disperse()
  }else comparison.hidden=true
  faces.hidden=matter||!comparison.hidden||version===53
  previous=engine?.canvas===renderer.canvas?null:engine
  engine=renderer
  if(!engine.soft)quality=max(.42,quality)
  main.classList.toggle('software',!!engine.soft)
  markMorph()
  engine.resize(quality)
  life.wake()
  const el=engine.canvas
  if(!el.dataset.watching){
   el.dataset.watching='1'
   el.addEventListener('webglcontextlost',e=>{e.preventDefault();if(engine?.canvas===el)toast('Restarting the animation.')})
   el.addEventListener('webglcontextrestored',()=>{
    cache.delete(key)
    if(engine?.canvas===el)selectView(key)
   })
  }
  fadeEnd=performance.now()+(reduce?0:530)
  // Crossfade on top of an opaque canvas, without a dark midpoint.
  if(previous){
   previous.canvas.style.zIndex='0';el.style.zIndex='1'
   previous.canvas.classList.add('beneath')
   previous.canvas.classList.remove('ready')
   const old=previous.canvas
   setTimeout(()=>old.classList.remove('beneath'),540)
  }else{
   el.style.zIndex='0'
  }
  el.classList.remove('beneath')
  el.classList.add('ready')
  main.classList.add('real')
  try{localStorage.setItem('lira.view',matter?'morf':'portrait')}catch{}
  if(first){
   main.classList.remove('booting')
   let show=!matter&&mode==='idle'&&!reduce
   try{show=show&&sessionStorage.getItem('lira.welcome53')!=='1'}catch{}
   if(show&&!dialog.open)state('meet')
   requestAnimationFrame(frame)
  }
 }catch(error){
  if(token!==requested)return
  console.warn(error)
  mark(!!engine?.morph)
  if(key==='morf'&&fallback){
   await selectView('morf54')
   if(engine?.morph)toast('Switched to V5.4 for this device.')
   return
  }
  if(!engine&&fallback)return selectView(matter?54:'morf',false)
  if(!engine){main.classList.remove('booting');toast('Animation failed to load. Try refreshing the page.')}
  else toast(matter?'Morph is unavailable on this device.':'Portrait is unavailable. Try Morph.')
 }finally{
  if(token===requested)group.removeAttribute('aria-busy')
 }
}
viewButtons[0].onclick=()=>{
 comparison.hidden=true
 faces.hidden=!!engine?.morph||version===53
 return selectView(54)
}
viewButtons[1].onclick=()=>selectView(generation)
const moodPanel=$('#moodPanel'),tryMoods=$('#tryMoods')
const options=['auto',...moods].map(id=>$('#'+id))
function closeMoods(restore=true){
 if(moodPanel.hidden)return
 moodPanel.hidden=true
 $('footer').classList.remove('testing')
 tryMoods.setAttribute('aria-expanded','false')
 if(restore)$('#more').focus({preventScroll:true})
}
$('#replay').onclick=async()=>{
 wake();dialog.close();closeMoods(false);markWelcome()
 if(!engine)await selectView(54)
 if(!engine)return
 $('#auto').onclick();hide(false);greet()
}
tryMoods.onclick=async()=>{
 wake()
 if(inMeeting()){markWelcome();stop()}
 dialog.close()
 if(!engine)await selectView(54)
 if(!engine)return
 hide(false)
 moodPanel.hidden=false
 $('footer').classList.add('testing')
 tryMoods.setAttribute('aria-expanded','true')
 $('#'+S.mood).focus({preventScroll:true})
}
for(const button of options)button.onclick=()=>{
 S.mood=button.id
 S.moodTake++
 for(const other of options)other.setAttribute('aria-pressed',String(button===other))
 $('#currentMood').textContent=button.textContent.trim()
 life.wake()
}
$('#moodClose').onclick=()=>closeMoods()
$('#moodPlay').onclick=()=>mode==='idle'?start('demo'):play.onclick()
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!dialog.open&&!$('#cameraSheet').open){
  if(!comparison.hidden)$('#endCompare').onclick()
  else if(inMeeting())leave.onclick()
  else closeMoods()
 }
})
let resizePending=false
new ResizeObserver(()=>{resizePending=true;pacer.reset()}).observe(main)
state('idle')
selectView(choice==='morf'?generation:version)
