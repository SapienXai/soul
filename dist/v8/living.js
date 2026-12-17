// Evaluate once per rendered frame. Portrait and Morph consume the same
// response, including during the crossfade. No identity or observations persist.
const {min,max,exp,sin,cos,abs}=Math
const unit=x=>min(1,max(0,x))
const signed=x=>max(-1,min(1,x))
const follow=(x,to,rate,dt)=>to+(x-to)*exp(-rate*dt)
const smooth=x=>unit(x)**2*(3-2*unit(x))
const arc=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)))

// Analytic damped oscillator. Unlike an explicit Euler step, it remains
// bounded on long frames, including a low-power camera session.
function tissue(){
 let x=0,velocity=0
 return (goal,k,dt)=>{
  const f=.82*k,b=velocity+k*(x-goal),e=exp(-k*dt)
  const s=sin(f*dt)/f,c=cos(f*dt),a=x-goal
  x=goal+e*(a*c+b*s)
  velocity=e*(velocity*c-(k*b+f*f*a)*s)
  return x
 }
}

export function living(){
 const left=tissue(),right=tissue(),chin=tissue(),rim=tissue()
 const optics=[0,0,0,0],tension=[0,0,0,0],aura=[0,0,0,0],stage=[0,0,0,0]
 let affection=0,shy=0,returning=0,wonder=0,pattern=0,lastSmile=false,lastTilt=false
 let repeat=0,lastSide=1,emphasis=0,shyAge=10,reactionAge=10
 let air=0,think=0,joy=0,drive=0,vergence=0,lid=0,flash=0,adapt=0,key=0
 let wasPressed=false,epoch=-1,expressionTime=0
 function forget(){
  affection=shy=returning=wonder=repeat=emphasis=0
  shyAge=reactionAge=10
  pattern=0;lastSide=1;lastSmile=lastTilt=false
 }
 function apply(v,dt,tiltX=0,tiltY=0){
  const m=unit(v.motion)*(v.sleeping?0:1),id=unit(v.identity||0)
  const auto=v.autoAct!==false&&(!v.mood||v.mood==='auto')
  const c=v.social
  const active=!!c?.enabled
  if(epoch!==v.cameraEpoch||v.sleeping){forget();epoch=v.cameraEpoch}
  const tracking=v.cameraWeight??1
  const gate=m*(auto?1:0)*(v.cameraWeight??(v.inTransition?.64:1))
  const speaking=unit(v.talk||0),mouth=1-.84*speaking
  const pressed=!!v.contact,stroke=wasPressed&&!pressed&&!v.cancelled
  wasPressed=pressed
  const smile=!!c?.smiling,tilted=abs(c?.tilt||0)>.43
  const step=dt*m
  expressionTime+=step;reactionAge+=step;shyAge+=step
  repeat*=exp(-step/7.4)
  affection*=exp(-step/2.95)
  returning*=exp(-step/1.34)
  wonder*=exp(-step/1.65)
  if((smile&&!lastSmile)||(tilted&&!lastTilt)||stroke){
   if(reactionAge>.53){
    pattern=(pattern+1)%3
    lastSide=c?.tilt?Math.sign(c.tilt):-lastSide
    emphasis=(1-.42*repeat)*(stroke?.64:1)
    repeat=unit(repeat+.36)
    reactionAge=0
   }
   if(tilted)wonder=max(wonder,.48)
  }
  if(smile)affection=follow(affection,.93,3.7,step)
  if(stroke)affection=max(affection,.34)
  lastSmile=smile;lastTilt=tilted
  if(active&&c.absent>1.25){
   wonder=max(wonder,.87*arc(c.absent,1.25,4.3,7,13))
  }
  if(c?.reunion>0){
   returning=.55+.45*smooth(c.reunion/5)
   affection=max(affection,.44*returning)
   wonder=.16
  }
  if(c?.averted&&shyAge>2.6)shyAge=0
  shy=arc(shyAge,.035,.31,.53,1.43)*(1-.49*id)
  const echo=arc(reactionAge,.105,.38,.56,1.33)*emphasis
  const reserve=gate*(1-.73*(v.press||0))
  const held=affection*(smile?.16:1)
  v.warmth+=reserve*mouth*(.28*held+.17*shy+.075*returning+.093*echo)
  v.cheek+=reserve*mouth*(.18*held+.127*shy+.081*echo)
  v.lid+=reserve*(.054*shy-.044*returning-.029*wonder)
  v.turnY+=reserve*(.03*shy-.015*wonder+.019*echo*(pattern===2?1:-.27))
  v.bank+=reserve*lastSide*(.021*shy+.029*echo*(pattern===1?1:-.35))
  v.brow+=reserve*(.19*wonder+.092*returning+.105*echo*(pattern===0?1:.3))
  v.browSide+=reserve*lastSide*(.13*wonder+.1*echo)
  v.skew+=reserve*mouth*lastSide*.064*echo
  // Smile starts near one mouth corner, travels through the malar pad,
  // then lifts the lower eyelid. The voice owns the actual lip aperture.
  const manual=v.mood==='happy'?1:0
  const positive=unit(.84*(v.warmth-.17)+.39*v.cheek+.69*manual)
  const force=positive*mouth
  const l=left(force,14+2*id,dt),r=right(force,11.2+1.6*id,dt)
  const jaw=unit(.71*v.jaw+.29*v.hinge)
  const delayed=chin(jaw,23,dt)-jaw
  const lip=rim(.7*jaw+.31*v.round-.27*v.wide,30,dt)-(.7*jaw+.31*v.round-.27*v.wide)
  const freedom=(1-unit(v.seal*2))*(1-unit(v.tuck))
  tension[0]=m*unit(l);tension[1]=m*unit(r)
  tension[2]=m*signed(2.15*delayed)
  tension[3]=m*signed(lip*2.8)*freedom
  const close=unit(tracking*(c?.near||0)*.84+.14*(v.press||0))
  vergence=follow(vergence,close,9,dt)
  lid=follow(lid,unit((l+r)*.51),9.8,dt)
  const gazeWeight=v.fixation?.[2]||0
  const aim=(v.fixation?.[1]||0)*gazeWeight-305*v.gazeY*(1-gazeWeight)
  optics[0]=m*vergence
  optics[1]=follow(optics[1],m*signed(aim*.102),17,dt)
  optics[2]=m*lid
  optics[3]=m*unit(returning*1.14+.25*shy+.34*echo)*gate
  // Two time scales separate a moving key light from slow adaptation.
  adapt=follow(adapt,v.room?.[0]||0,1.56,dt*tracking)
  key=follow(key,v.room?.[1]||0,2.85,dt*tracking)
  stage[0]=m*signed(tiltX);stage[1]=m*signed(tiltY)
  stage[2]=m*signed(.72*key+.42*tiltX+.13*sin(.43*expressionTime))
  stage[3]=m*signed(adapt)
  v.light*=1+.116*stage[3]
  const excitement=unit(.53*v.amp+.38*v.accent+.48*v.kick+.40*positive+.32*echo+.33*returning+(v.mood==='surprised'?.51:0))
  joy=follow(joy,positive,positive>joy?5.6:2.7,dt)
  drive=follow(drive,excitement,excitement>drive?7.4:2.6,dt)
  think=follow(think,max(v.think,v.mood==='pensive'?1:0),4.7,dt)
  flash=follow(flash,max(0,positive-joy),8,dt)
  air+=step*(.73+1.35*drive+.18*id)
  aura[0]=m*joy;aura[1]=m*drive;aura[2]=m*think;aura[3]=air
  v.shimmer+=m*(.29*flash+.18*returning*tracking+.12*drive)
  v.orbit=optics;v.tension=tension;v.aura=aura;v.stage=stage
  v.blinkMood=m*signed(.41*drive+.31*returning-.63*think-.32*shy-.29*joy)
 }
 return apply
}
