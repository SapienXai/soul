// Movement has its own time base. Changing the speed of the currents should
// not move a blink, a nod or a consonant off the audio clock.
const {min,max,round,exp,sin,cos,abs,log2,PI}=Math
const clamp=x=>min(1,max(0,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const mix=(a,b,rate,dt)=>a+(b-a)*(1-exp(-rate*dt))

// Normalized difference on downsampled audio, using only voiced windows.
// Reject weak or ambiguous matches rather than treating sibilants as pitch.
export function pitchTracker(){
 const buffer=new Float32Array(1024),dif=new Float32Array(512)
 return (samples,rate)=>{
  const stride=max(1,round(rate/11500)),hz=rate/stride
  const n=Math.floor(samples.length/stride)
  const lo=max(3,Math.floor(hz/430)),hi=min(510,Math.floor(hz/77),n-68)
  if(hi<=lo+2)return 0
  for(let i=0;i<n;i++){
   let sum=0
   for(let k=0;k<stride;k++)sum+=samples[i*stride+k]
   buffer[i]=sum/stride
  }
  let total=0
  for(let d=1;d<=hi;d++){
   let e=0
   for(let j=0;j<n-hi;j++){
    const delta=buffer[j]-buffer[j+d]
    e+=delta*delta
   }
   total+=e
   dif[d]=total>1e-8?e*d/total:1
   if(d>lo&&dif[d-1]<.19&&dif[d]>=dif[d-1]&&dif[d-2]>dif[d-1]){
    const frac=.5*(dif[d-2]-dif[d])/(dif[d-2]+dif[d]-2*dif[d-1])
    return hz/(d-1+frac)
   }
  }
  return 0
 }
}

export function presence(){
 const pitch=pitchTracker()
 let seed=81503
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 let silence=0,drift=0,phase=.45,noise=.0015,oldMode='',lastTone=-1,base=0,tone=0
 let opened=0,slow=0,accent=0,attack=0,nodAge=8,nodScale=0,wasActive=false
 let blinkAt=2.56,blinkAge=1,blinkAmount=1,double=false
 let lastBlink=-2,quiet=0,blinkSpeed=1,eyeRest=0,side=1
 let gazeFollow=0,phrase=0,response=0,eyeLift=0
 let glanceAt=1.8,gx=0,gy=0,targetX=0,targetY=0,returning=false,attend=0
 // Short overlapping gestures, independent of the current animation speed.
 // The gaze leads the brow and the cheek follows the brow.
 let interest=0,joy=0,tilt=0,resolve=0,reunion=0,reflection=0,touched=false
 let smile=0,brow=0,pause=0,rest=0,heldTime=0
 function wake(){silence=0}
 function nod(size){if(nodAge>.66){nodAge=0;nodScale=size}}
 function step(s,dt,mode,rms,samples,rate,contact=false,portrait=false){
  const {age,amp,listen,talk,think,motion}=s
  const m=min(1,motion),nova=clamp(s.identity||0)
  const mic=mode==='mic'||mode==='listen',audio=mode==='demo'||mode==='track'||mode==='song'
  const changed=oldMode!==mode
  if(changed){
   if(mode==='demo'||mode==='inhale')joy=max(.69,joy)
   if(oldMode==='think'||oldMode==='demo'||oldMode==='track'||oldMode==='song')resolve=1
   if(mode==='think')reflection=0
   if(mode==='mic')interest=.83
   if(audio||mic){quiet=0;phrase=0;returning=false;targetX=targetY=0;glanceAt=age+1.44}
   if(audio)blinkAt=max(blinkAt,age+1.42)
   if(mic||mode==='inhale'||mode==='load'){noise=.0015;base=tone=0;lastTone=-1}
   if(mode==='meet')attend=0
   if(mode==='greet')blinkAt=max(blinkAt,age+2.53)
   if(mode==='idle'||mic||mode==='inhale'||audio){attend=0;nod(.44)}
   oldMode=mode;wake()
  }
  if(mic&&rms<noise*2+.005)noise=mix(noise,min(.025,rms),1.6,dt)
  const active=(mic||audio)&&rms>(mic?max(.0048,noise*2.55):.004)
  if((active||contact||changed)&&rest>.35)reunion=1
  if(contact&&!touched)joy=max(.76,joy)
  touched=contact
  if(active||contact||mode==='inhale'||mode==='load'||mode==='permission'||mode==='think')wake()
  else silence+=dt
  // Leave the face legible through word breaks and through the initial view.
  // The same transition can reverse from any point without respawning a grain.
  if(!portrait&&motion>0&&silence>(mic||audio?2.9:5.8))drift=clamp(drift+dt/5.6)
  else drift=clamp(drift-dt*(audio||mic?2.3:1.38))
  rest=smooth(drift)
  s.dissolve=rest
  if(mode!=='song'&&active&&age-lastTone>.035){
   const f0=pitch(samples,rate)
   lastTone=age
   if(f0){
    if(!base)base=f0
    const steps=12*log2(f0/base)
    if(abs(steps)<9.5){
     tone=mix(tone,max(-1,min(1,steps/5)),15,.04)
     base=mix(base,f0,.8,.04)
    }
   }else tone*=.83
  }
  if(!active)tone*=exp(-5*dt)
  opened=mix(opened,amp,15,dt);slow=mix(slow,opened,3.5,dt)
  const emphasis=clamp((opened-slow)*2.8+.22*amp)
  attack=mix(attack,emphasis,emphasis>attack?13:4,dt)
  nodAge+=dt
  if(active&&emphasis>.43&&nodAge>1.13)nod(.58+.35*emphasis)
  if(active)heldTime+=dt
  if(wasActive&&!active&&heldTime>.26){pause=age;heldTime=0}
  if(!active&&age-pause>.28)heldTime=0
  if(active){
   if(quiet>.23){response=1;side=rand()>.5?1:-1;glanceAt=max(glanceAt,age+.68)}
   quiet=0;phrase+=dt
  }else quiet+=dt
  response*=exp(-4.6*dt)
  const breakTime=quiet>.105&&quiet<.36&&phrase>.51
  if(breakTime){
   // Prefer a phrase boundary to blinking in the middle of an accent.
   if(age-lastBlink>2.36&&!double)blinkAt=min(blinkAt,age+.022)
   if(!returning&&age>glanceAt-.7)glanceAt=age
   phrase=0
  }
  wasActive=active
  if(pause>0&&age-pause>.21&&age-pause<.38&&!active&&listen>.45&&nodAge>1){
   nod(.84);resolve=.83
  }
  if(mode==='think')reflection+=dt
  const lift=max(0,tone)
  const wonder=listen*(.67*lift+.42*attack)+talk*.3*lift
  interest=mix(interest,clamp(wonder),wonder>interest?6:1.45,dt)
  const delight=clamp(.61*lift*attack+.34*attack)*talk
  joy=mix(joy,delight,delight>joy?8:1.18,dt)
  resolve*=exp(-1.52*dt);reunion*=exp(-1.25*dt)
  // A brief glance upward, then return to eye contact before the answer.
  const search=think*smooth(reflection/.47)*(1-smooth((reflection-3.6)/1.28))
  tilt=mix(tilt,.72*interest+.72*search-.52*resolve+.52*reunion,3.8,dt)
  s.cant=tilt*m
  s.curiosity=m*(interest+.44*search)
  s.ease=m*(.56*resolve+.35*joy+.26*reunion)
  const nodU=clamp(nodAge/.69)
  s.nod=nodScale*sin(PI*nodU)**2*sin(PI*nodU*1.68)*m
  // A longer exhale, a small rest, then the next inhalation.
  phase+=dt*(.205-.037*nova+.013*sin(age*.62)-.028*talk+.015*listen)*m
  phase-=Math.floor(phase)
  const peak=.41-.065*nova
  const air=phase<peak?smooth(phase/peak):1-smooth((phase-peak)/(.95-peak))
  s.breath=(air*2-1)*m*(1-.49*opened)
  attend+=dt
  if(age>=glanceAt&&(!audio||returning||quiet>.083||age-glanceAt>1.65)){
   if(returning){
    targetX=(rand()-.5)*.005;targetY=(rand()-.5)*.003
    glanceAt=age+1.14+rand()*2.28+.91*nova
   }else{
    targetX=(rand()>.5?1:-1)*(.006+rand()*.011)*(1-.28*nova)
    targetY=(rand()-.6)*.011
    glanceAt=age+.16+rand()*.49
   }
   returning=!returning
  }
  // Several short fixations around the listener. The head catches up
  // after the eyes, never quite reaching their full horizontal angle.
  const steady=(1-listen*.68)*(1-.42*talk*opened)*(1-response*.9)*smooth(attend/.55)
  gx=mix(gx,targetX*steady+search*.023,29,dt)
  gy=mix(gy,targetY*steady+search*.012,25,dt)
  s.gazeX=m*(gx+.0016*sin(age*2.29))
  s.gazeY=m*(gy+.001*cos(age*1.92))
  gazeFollow=mix(gazeFollow,gx,4.8,dt)
  s.trackX=m*gazeFollow
  const feeling=s.blinkMood||0
  blinkAge+=dt*blinkSpeed
  if(s.delayBlink){blinkAt=max(blinkAt,age+1.15);double=false}
  if(mode==='meet'&&attend<1.6)blinkAt=max(blinkAt,age+1.2)
  if(age>=blinkAt&&(!audio||quiet>.07||age-blinkAt>.98||double)){
   lastBlink=age
   blinkSpeed=.94+.2*rand()+.11*nova+.163*feeling
   blinkAge=0;blinkAmount=double?.68+rand()*.26:1
   double=!double&&rand()<.14+.084*feeling
   blinkAt=age+(double?.31+rand()*.12:2.72+rand()*2.85+listen*.44+.37*nova-.68*feeling)
  }
  const shut=smooth(blinkAge/.083)*(1-smooth((blinkAge-.101)/.192))
  const end=clamp((quiet-.04)*4.1)
  eyeRest=mix(eyeRest,talk*end*.076+listen*.022,6,dt)
  eyeLift=mix(eyeLift,talk*(.065*response+.06*attack+.033*max(0,tone)),9,dt)
  // Positive tension lifts the lower lid when the cheek rises. The
  // small closing/reopening phase difference is reversed on the other eye.
  s.lid=m*(eyeRest-eyeLift+.091*max(0,smile-.34)-.64*gy)
  s.offset=m*shut*(1-shut)*(blinkAge<.10?-.20:.12)
  s.blink=max(m*shut*blinkAmount,smooth(rest*2.12),m*think*.21)
  const uplift=max(0,tone)
  const warmth=.17+.092*sin(age*.78+.4)+listen*.29+talk*(.083+.18*uplift+.06*s.wide+.18*end)-think*.24+
    .49*joy+.58*resolve+.44*reunion+.15*interest
  smile=mix(smile,clamp(warmth),3,dt)
  brow=mix(brow,listen*.30+talk*(tone*.32+attack*.43+.17*response)+.18*attack-.17*think+.34*interest+.26*reunion+.12*joy,7,dt)
  accent=mix(accent,attack*(.65+.35*uplift),8,dt)
  s.skew=m*talk*(.081*sin(age*.89)+side*(.115*attack+.089*response))
  s.inflection=m*tone;s.warmth=m*smile;s.brow=m*brow;s.accent=m*accent
  s.lean=mix(s.lean||0,m*(listen*(.037+.018*opened)+.009*talk-.013*think+.017*interest+.021*reunion),3.7,dt)
 }
 return {step,wake}
}
