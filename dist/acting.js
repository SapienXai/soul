// Phrase timing for the English recording comes from the same clock as
// its lips. Other recordings use pauses and emphasis, never this script.
import {script} from './speech.js'
const {min,max,sin,exp}=Math
const clamp=x=>max(0,min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const shape=(t,a,b,c,d)=>ease((t-a)/(b-a))*ease((d-t)/(d-c))
const endings=script.filter(([,s])=>s==='.').map(([ms])=>ms*.001)
const breaths=script.filter(([,s])=>s==='^').map(([ms])=>ms*.001)
export const moods=['curious','happy','pensive','surprised','sad','confident']

// Damped transitions preserve the current velocity, even on rapid changes.
// Eyebrows lead the cheeks, followed by head weight and gaze recovery.
function bank(){
 const value=new Float64Array(6),velocity=new Float64Array(6)
 return (goal,rate,dt)=>{
  for(let i=0;i<6;i++){
   const k=rate*(i===3?1.46:i===4?.72:1)
   const d=value[i]-goal[i],b=velocity[i]+k*d,e=exp(-dt*k)
   value[i]=goal[i]+(d+dt*b)*e
   velocity[i]=(velocity[i]-dt*k*b)*e
  }
  return value
 }
}
export function acting(){
 const fast=bank(),slow=bank(),face=bank(),goal=new Float64Array(6)
 let lastMode='',lastMood='',time=0,age=0,quiet=0,utterance=0,nod=2,answer=2
 let cycle=0,settle=0,up=0,release=0,previousSeal=0,lower=0,round=0,wide=0,dental=0
 let seed=31299,nextRest=6,restAt=0,restKind=0,restLength=0
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 let contact=false,touchAge=3,letGo=4,kindness=0,impact=3,baseline=0
 const restOrder=[2,0,1,5,0,2,1]
 return (v,dt)=>{
  const mode=v.sceneMode||'idle',choice=moods.indexOf(v.mood),manual=choice>=0
  const m=min(1,v.motion),active=mode==='greet'||mode==='demo'||mode==='song'||mode==='track'
  const listening=mode==='listen'||mode==='invite'||mode==='mic'||mode==='inhale'||v.held
  const t=v.lineTime||0
  if(lastMood!==v.mood||v.moodTake!==cycle){time=0;lastMood=v.mood;cycle=v.moodTake}
  if(mode!==lastMode){
   if(lastMode==='demo'||lastMode==='mic'||lastMode==='think')answer=0
   age=quiet=utterance=0;nod=2;nextRest=5.6;restLength=0
   lastMode=mode
  }
  time+=dt;age+=dt;nod+=dt;answer+=dt
  goal.fill(0)
  const audible=v.amp>.138
  if(audible){
   if(quiet>.21)utterance=0
   utterance+=dt;quiet=0
  }else{
   quiet+=dt
   if(quiet>.105&&utterance>.43){
    if(listening&&nod>1.35)nod=0
    if(mode==='track'||mode==='mic')answer=0
    utterance=0
   }
  }
  const listenNod=shape(nod,0,.18,.21,.49)-.32*shape(nod,.26,.53,.58,.85)
  const response=shape(answer,0,.3,.55,1.46)
  let air=0,end=0
  if(mode==='greet')air=shape(t,-.82,-.36,-.21,.13)
  if(mode==='inhale')air=shape(age,.18,.81,.93,1.42)
  if(mode==='demo'){
   for(const p of breaths)air=max(air,shape(t,p-.58,p-.26,p-.18,p+.03))
   for(const p of endings)end=max(end,shape(t,p-.15,p+.14,p+.24,p+.7))
  }
  if(mode==='song')air=shape(t,-.89,-.39,-.22,.07)
  if(mode==='track')air=shape(t,0,.21,.33,.56)*(1-v.amp)
  if(mode==='idle'&&!listening&&!v.directed){
   if(age>nextRest){
    restAt=age;restLength=2.5+rand()*2.4
    restKind=restOrder[seed%restOrder.length]
    nextRest=age+restLength+2.7+rand()*4
   }
   if(restLength>0)goal[restKind]=.51*shape((age-restAt)/restLength,0,.31,.45,1)*(1-v.press)
  }
  if(mode==='listen'&&v.reply){
   if(v.reply.stage==='reflect')goal[2]=.36
   if(v.reply.stage==='respond')goal[1]=.39*v.acknowledge
  }
  if(mode==='think')goal[2]=shape(age,0,.55,3.24,4.98)*.84
  if(listening)goal[0]=.29+.22*v.accent
  if(active){
   goal[0]=.18*v.accent
   goal[1]=.18*v.chorus+.44*end
   goal[5]=.18*v.talk
   goal[3]=.15*v.wavefront
   if(mode!=='demo')goal[2]=.17*(1-v.amp)*v.talk
  }
  goal[1]+=response*(mode==='mic'?.29:.4)
  // A glance precedes the tilt. Let the cheeks follow after release.
  const pressing=v.contact??(v.press>.16)
  if(pressing&&!contact){touchAge=0;kindness=0}
  if(!pressing&&contact){letGo=0;kindness=ease(touchAge/.72)}
  contact=pressing;touchAge+=dt;letGo+=dt;impact+=dt
  if(pressing)goal[0]=max(goal[0],.64*shape(touchAge,0,.29,.66,2.4)+.18*v.press)
  else goal[1]+=.5*kindness*shape(letGo,0,.43,.64,1.92)
  // Respond to an isolated accent, with a refractory period. Sound
  // energy controls timing only. It never determines the user's mood.
  if((active||mode==='mic')&&v.amp-baseline>.44&&impact>3.9)impact=0
  baseline+=(v.amp-baseline)*(1-exp(-dt*3.8))
  goal[3]+=.37*shape(impact,0,.12,.18,.68)
  if((mode==='track'||mode==='song')&&age>1.5){
   goal[4]+=.36*ease((quiet-.38)/.95)*ease((3.3-quiet)/1.26)
   goal[1]+=.24*v.chorus*v.amp
  }
  const auto=v.autoAct!==false?m:0
  for(let i=0;i<6;i++)goal[i]*=auto
  if(manual){
   goal.fill(0)
   const attack=choice===3?.26:.1
   goal[choice]=1-attack*ease((time-.48)/1.05)+m*.035*sin(time*1.87)
  }
  const upper=fast(goal,17,dt),mid=face(goal,11.8,dt),head=slow(goal,8,dt)
  const [curious,happy,thinking,surprise,sad,proud]=upper
  const [c,h,p,s,d,k]=head
  const settleGaze=manual?shape(time,.38,.94,1.12,2.41):0
  const gaze=(1-.94*v.press)*(1-.65*v.blink)
  const consider=thinking*(1-.83*ease((time-1.7)/1.5)*Number(manual))
  const speaking=active||mode==='mic'
  const mouthFreedom=speaking?.12:1
  const fade=1-exp(-dt*10)
  settle+=(auto*listenNod-settle)*fade
  up+=(m*air-up)*(1-exp(-dt*17))
  // Faster closures than releases. Do not filter a consonant back open.
  if(previousSeal>.68&&v.seal<=.68)release=1
  previousSeal=v.seal;release*=exp(-dt*24)
  lower+=(v.jaw-lower)*(1-exp(-dt*(v.jaw>lower?59:46)))
  round+=(v.round-round)*(1-exp(-dt*39))
  wide+=(v.wide-wide)*(1-exp(-dt*44))
  dental+=(v.teeth-dental)*(1-exp(-dt*35))
  return {
   upper,mid,manual,
   yaw:.073*c-.084*p-.057*d+.061*k-.018*h,
   pitch:.078*d-.062*s-.054*k+.03*p+.023*c-.022*up+.056*settle,
   bank:.107*c-.071*p+.044*h-.067*d+.038*k,
   lean:.026*c-.018*s-.014*d+.008*h+.008*up,
   gazeX:gaze*((3.8-3*settleGaze)*curious-12*consider-4.6*sad+1.9*happy*settleGaze),
   gazeY:gaze*(-6.8*consider+(8.2-3.6*settleGaze)*sad-2*surprise-1.1*curious),
   lid:.124*happy+.164*sad+.082*proud+.11*thinking-.19*surprise-.067*curious,
   air:up,
   restGap:mouthFreedom*(.255*mid[3]+.122*mid[1]+.043*mid[0])+.052*up*(1-v.seal),
   jaw:lower,purse:round,spread:wide,teeth:dental,release
  }
 }
}
