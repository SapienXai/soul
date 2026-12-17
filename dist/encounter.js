import {response} from './v7/response.js'
import {intention} from './v7/intent.js'
// The microphone in the greeting scene drives attention, never lip sync.
// Hysteresis keeps a quiet consonant or a short breath inside the turn.
const {min,max,exp,abs,sin,cos}=Math
const unit=x=>min(1,max(0,x))
const smooth=x=>unit(x)**2*(3-2*unit(x))
const cue=(t,a,b,c,d)=>smooth((t-a)/(b-a))*smooth((d-t)/(d-c))
const follow=(v,target,k,dt)=>v+(target-v)*(1-exp(-dt*k))
export function listening(){
 let floor=.0025,voiced=0,pause=0,burst=0,stage='ready',turn=0
 return (rms,bass,mid,high,dt)=>{
  const gate=max(.006,floor*2.4)
  const loud=rms>gate&&(mid>.14||high>.14||bass>.38&&mid>.06)
  if(!loud)floor=follow(floor,min(.028,rms),2,dt)
  burst=follow(burst,+loud,loud?28:13,dt)
  if(burst>.48){
   if(stage!=='voice'){voiced=0;stage='voice';turn++}
   voiced+=dt;pause=0
  }else{
   pause+=dt
   if(stage==='voice'&&pause>.49)stage=voiced>.22?'reflect':'ready'
   if(stage==='reflect'&&pause>1.84)stage='respond'
   if(stage==='respond'&&pause>3.43)stage='ready'
  }
  return {stage,pause,turn,burst}
 }
}

// One attention director steers the underlying muscles. The eyes choose
// a direction first. The neck and then the reflected light settle later.
export function encounter(){
 const plan=intention(),respond=response()
 let previous='',age=0,awake=9,still=0,clock=0,phase=0,hold=0
 let next=4.4,begin=-9,duration=3,kind=0,side=1,seed=541
 let glance=0,down=0,turn=0,tilt=0,lean=0,smile=0,question=0,dip=0
 let tap=9,pressed=false,tx=0,ty=0,relief=0,light=0,air=0,rate=0,pulse=0
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 return (v,dt)=>{
  const mode=v.sceneMode,meet=mode==='meet',speak=mode==='greet'
  const ears=mode==='listen',wait=mode==='invite'||mode==='awaitMic'
  const free=mode==='idle'&&!v.held,manual=v.mood&&v.mood!=='auto'
  const on=v.autoAct!==false&&!manual,motion=min(1,v.motion),m=on?motion:0
  const input=v.reply||{},paused=input.pause||0
  if(mode!==previous){
   if(meet)awake=0
   if(speak&&previous!=='meet')awake=.42
   if(!meet&&!speak)awake=9
   if(wait&&previous==='greet')relief=1
   if(free){begin=-9;next=4.4+rand()*1.8}
   previous=mode;age=0;still=0
  }
  age+=dt;awake+=dt;clock+=dt*motion;tap+=dt
  const contact=v.press>.08
  if(contact&&!pressed){tap=0;tx=v.tx;ty=v.ty}
  if(contact){tx=v.tx;ty=v.ty}
  pressed=contact
  hold=follow(hold,contact?1:0,contact?20:4,dt)
  const near=unit(1-abs(ty+150)/135)
  const touch=cue(tap,0,.12,.23,.81)*motion
  const touchSide=Math.tanh(tx/95)
  relief*=exp(-dt*1.52)
  const justWoke=cue(awake,.56,1.35,1.65,3.55)
  const wake=1-smooth((awake-.32)/.78)
  const t=v.lineTime||0
  const start=speak?cue(t,-.67,-.19,.04,.36):0
  const name=speak?cue(t,.28,.63,.91,1.5):0
  const finish=speak?(cue(t,2.28,2.96,3.28,3.86)):0
  const speaking=v.talk>.08||speak
  const listener=ears||wait||v.held
  const consider=ears&&input.stage==='reflect'?cue(paused,.48,.76,1.29,1.84):0
  const understood=ears&&input.stage==='respond'?cue(paused,1.82,2.15,2.65,3.4):0
  const agree=ears&&input.stage==='respond'?cue(paused,1.85,2.09,2.13,2.48)-.23*cue(paused,2.21,2.49,2.61,2.98):0
  const active=ears&&input.stage==='voice'?input.burst:0
  if(meet||wait)still+=dt*motion
  if(hold>.1){still=0;begin=-9;next=3.7}
  if(still>next){
   begin=still;duration=1.9+rand()*2.35
   kind=(kind+1+Math.floor(rand()*3))%4
   side=rand()<.5?-1:1
   next=still+duration+1.55+rand()*3.25
  }
  const u=(still-begin)/duration
  const daydream=(meet||wait)?cue(u,0,.19,.33,.87)*(1-hold):0
  const explore=daydream*(kind===0||kind===3?1:.18)
  const returnLook=(meet||wait)?cue(u,.42,.63,.81,1):0
  const warmth=daydream*(kind===1?.65:kind===2?.25:.05)
  const curious=daydream*(kind===2?.68:.13)
  const target=m*(1-hold)*(explore*side-.94*consider+.24*wake)
  glance=follow(glance,target,27,dt)
  down=follow(down,m*(1-hold)*(wake*.88+explore*(kind===3?.65:-.58)-.84*consider),24,dt)
  turn=follow(turn,glance,5.2,dt)
  tilt=follow(tilt,m*(.73*justWoke-.54*name+.42*finish+.62*active-.53*consider+side*.71*daydream+.31*understood)+.48*touch*touchSide,4.3,dt)
  lean=follow(lean,m*(.64*justWoke+.36*name+.6*active-.48*consider+.28*returnLook-.72*wake),3.5,dt)
  smile=follow(smile,m*(.78*justWoke+.55*name+.74*finish+.8*relief+.7*understood+.23*returnLook+warmth+.53*touch*(1-near)),6.1,dt)
  question=follow(question,m*(.46*justWoke+.63*name+.51*active+.22*consider+curious+.36*start+.48*touch*near),9.5,dt)
  dip=follow(dip,m*(.94*wake+.72*agree-.47*start+.32*finish-.24*consider),10,dt)
  const soft=m*(1-hold)*(listener?.93:meet||free||speak?.7:speaking?.18:0)
  if(speak||meet||ears||wait){
   // Follow the other person's eyes while speaking. A half-smile can
   // part the lips in a pause, but must never break bilabial contact.
   const pause=1-unit(v.aperture*8)
   v.jaw+=.068*pause*smile*(1-v.seal)
   v.wide+=.13*smile*(1-v.round)*(1-v.seal)
   v.upper+=.19*smile*(1-v.seal)
   v.teeth+=.16*smile
  }
  v.gazeX=v.gazeX*(1-soft)+.020*glance
  v.gazeY=v.gazeY*(1-soft)-.022*down
  v.trackX=v.trackX*(1-soft)+turn*.049
  v.turnY+=.081*dip
  v.bank+=.069*tilt
  v.lean+=.023*lean
  v.brow+=.51*question-.26*consider*m-.23*wake*m
  v.browSide+=.41*tilt+.23*touch*touchSide
  v.warmth+=.54*smile-.17*consider*m
  v.cheek+=.30*smile
  v.skew+=.15*smile*sin(.78*clock+.56)+.085*touch*touchSide
  v.lid+=.073*smile-.053*question+.038*consider*m
  v.blink=max(v.blink,m*wake,near*touch*.57)
  v.offset+=near*touch*touchSide*.144
  if(awake<1.5)v.offset+=m*.084*sin(wake*3.14159)
  // Pitch and intensity affect phrasing, not a prediction of what was said.
  const tune=on?(v.inflection||0)*v.talk:0
  v.brow+=.24*tune;v.browSide+=.17*tune
  v.skew+=.085*tune;v.turnY-=.017*tune
  const beat=unit(.9*v.accent+.32*v.kick)
  pulse=follow(pulse,beat,beat>pulse?13:4,dt)
  const breath=unit(.5+.5*v.breath+.5*start)
  const speed=(breath-air)*17
  rate=follow(rate,speed,6.2,dt);air+=dt*rate
  phase=follow(phase,air,4,dt)
  light=follow(light,m*(.42*justWoke+.56*smile+.64*active+.32*question+.58*pulse+.29*daydream)+.74*touch,5.1,dt)
  v.shimmer+=.29*light
  v.light*=1+.038*light-.21*wake*m
  v.respire=[unit(air)*motion,unit(phase)*motion,light,hold*touchSide*motion]
  v.directed=soft
  v.acknowledge=understood
  plan(v,dt,v.inTransition||v.sleeping,v.identity)
  respond(v,dt)
  return v
 }
}
