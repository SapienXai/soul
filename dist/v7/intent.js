// One attention plan is shared by Portrait and Morph. Choose a new beat
// only at a boundary. Frame rate never changes the sequence of choices.
const {min,max,exp}=Math
const sat=x=>min(1,max(0,x))
const smooth=x=>sat(x)**2*(3-2*sat(x))
const span=(x,a,b,c,d)=>smooth((x-a)/(b-a))*smooth((d-x)/(d-c))
const blend=(v,to,k,dt)=>v+(to-v)*(1-exp(-dt*k))
// lateral gaze, vertical gaze, head yaw, brow, smile, bank, approach
const gestures=[
 [.95,-.42,.91,.31,.04,.48,-.1],   // recall
 [.14,.10,.17,.15,.70,.28,.38],    // recognition
 [.68,.54,.58,-.09,.10,-.38,-.33], // a private thought
 [.23,-.18,.32,.61,.24,.95,.67],   // curiosity
 [.08,.23,.11,-.04,.18,-.14,-.35]  // exhale
]
export function intention(random=Math.random){
 let next=1.25+random()*1.28,kind=4,older=0,sign=1,tempo=1,strength=0
 let elapsed=10,quiet=0,x=0,y=0,neck=0,bank=0,lean=0,cheek=0,brow=0,air=0
 let contact=false,after=8,weight=0,spoken=0,breakAge=9
 return function apply(v,dt,blocked=false,identity=0){
  const motion=sat(v.motion),nova=sat(identity)
  const auto=v.autoAct!==false&&(!v.mood||v.mood==='auto')
  const free=v.sceneMode==='idle'&&!v.held
  const touching=v.contact||v.press>.11
  const ready=auto&&free&&!blocked&&!touching&&motion>0
  weight=blend(weight,+ready,ready?5:10,dt)
  if(touching)after=9
  else if(contact)after=0
  contact=touching
  after+=dt
  if(!ready){quiet=0;elapsed=10}
  else{
   quiet+=dt*motion
   if(quiet>next){
    const candidates=[0,1,2,3,4].filter(i=>i!==kind&&i!==older)
    older=kind;kind=candidates[Math.floor(random()*candidates.length)]
    sign=random()<.5?-1:1
    tempo=(1.97+random()*1.68)*(1+.23*nova)
    strength=.64+.36*random()
    elapsed=0
    next=tempo+1.15+3.2*random()+.56*nova
    quiet=0
   }
  }
  elapsed+=dt*motion
  const u=elapsed/tempo,plan=gestures[kind]
  const lead=span(u,0,.053,.36,.455)*strength
  const head=span(u,.039,.227,.43,.77)*strength
  const lift=span(u,.064,.19,.32,.59)*strength
  const returnLook=span(u,.43,.58,.69,.97)*strength
  const greet=.42*span(after,.01,.16,.3,.95)
  const inhale=span(u,.015,.28,.38,.83)*strength
  // Voice pauses invite a small release of the expression. No changes
  // to articulation, playback or the eyelid closure clock.
  const speech=v.sceneMode==='demo'||v.sceneMode==='song'||v.sceneMode==='track'
  if(speech&&v.amp>.105)spoken+=dt
  else{
   if(speech&&spoken>.38&&breakAge>1.5)breakAge=0
   spoken=0
  }
  breakAge+=dt
  const pause=auto&&speech&&!blocked?span(breakAge,.065,.18,.22,.58):0
  const powering=auto&&!blocked?motion*(1-sat(v.press)):0
  const m=weight*motion*(1-sat(v.press))
  x=blend(x,sign*lead*plan[0],36,dt)
  y=blend(y,lead*plan[1],29,dt)
  neck=blend(neck,sign*head*plan[2],7.3,dt)
  bank=blend(bank,sign*head*plan[5],5.9,dt)
  lean=blend(lean,plan[6]*head+.43*returnLook,4.7,dt)
  brow=blend(brow,plan[3]*lift+.14*returnLook+.23*greet,12,dt)
  const warm=plan[4]*span(u,.15,.32,.47,.91)+.30*returnLook+.43*greet
  cheek=blend(cheek,warm,cheek<warm?6.3:3.8,dt)
  air=blend(air,inhale*(kind===4?.85:.34),5,dt)
  // Lira leads with curious, open movement. Nova keeps eye contact
  // longer, lifts her chin and favours an asymmetric smile.
  const bias=auto*motion*(1-sat(v.press))*(free?1:.24)
  v.gazeX+=(.031-.011*nova)*m*x
  v.gazeY-=(.023-.006*nova)*m*y
  v.turnX+=(.076-.019*nova)*neck*m
  v.turnY+=.032*m*y-.014*pause*powering+bias*(.004-.025*nova)
  v.bank+=(.065-.026*nova)*m*bank
  v.lean+=.027*m*lean
  v.brow+=(.80-.27*nova)*m*brow+.078*powering*pause
  v.browSide+=.35*m*sign*brow+.102*bias*nova
  v.warmth+=bias*(.063-.082*nova)+(.69-.24*nova)*m*cheek+.071*powering*pause
  v.cheek+=.38*m*cheek
  v.skew+=.13*m*sign*cheek+.092*bias*nova
  v.lid+=bias*(.041*nova-.012)+m*(.084*cheek-.071*brow+.052*y)+.026*pause*powering
  v.breath+=m*air+.19*pause*powering
  v.shimmer+=m*(.22*brow+.17*cheek)
  v.directed=max(v.directed||0,m)
 }
}
