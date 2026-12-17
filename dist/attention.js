import {acting} from './acting.js'
// Time-domain controls specific to this portrait. Independent of particle
// flow speed and of the file clock, which may jump when the user seeks.
const {min,max,exp,sin,abs}=Math
const unit=x=>min(1,max(0,x))
const ease=x=>unit(x)**2*(3-2*unit(x))
const blend=(a,b,k,dt)=>b+(a-b)*exp(-k*dt)
function spring(){
 let x=0,velocity=0
 return (goal,rate,dt)=>{
  const delta=x-goal,b=velocity+rate*delta,e=exp(-rate*dt)
  x=goal+(delta+b*dt)*e
  velocity=(velocity-rate*b*dt)*e
  return x
 }
}
export function attention(){
 const act=acting()
 const yaw=spring(),pitch=spring(),roll=spring(),focus=spring(),iris=spring()
 const left=spring(),right=spring(),alar=spring(),lower=spring(),respond=spring()
 let seed=415718,clock=0,last=0,next=.71,targetX=0,targetY=0,x=0,y=0
 let cue=1.7,duration=3.1,side=-1,kind=0,eagerness=.84
 let air=0,quiet=0,held=0,release=0,sideBias=.42
 let previousX=0,previousY=0,hairX=0,hairY=0,lastTouch=0
 // Two coupled lengths of hair. The roots follow the temple, while
 // the tips overshoot slightly and settle under viscous damping.
 let trailX=0,trailY=0,vx=0,vy=0,tipX=0,tipY=0,ux=0,uy=0,init=false
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 return v=>{
  const dt=min(.09,max(.001,last?v.age-last:1/60));last=v.age
  const m=min(1,v.motion),voice=unit(v.talk+v.listen),touch=unit(v.press)
  const a=act(v,dt)
  clock+=m*dt
  const nova=unit(v.identity||0)
  // Short fixations around the point of interest. Calm the eyes during
  // sustained notes and while the listener is explicitly guiding the gaze.
  if(clock>=next){
   const amplitude=(.38+rand()*1.53)*(1-.24*nova)
   targetX=(rand()*2-1)*amplitude;targetY=(rand()*2-1)*amplitude*.65
   next=clock+.18+rand()*.69+.11*nova
  }
  x=blend(x,targetX,56,dt);y=blend(y,targetY,52,dt)
  const interest=touch>.16&&lastTouch<=.16
  lastTouch=touch
  if(clock>cue+duration){
   cue=clock+.9+rand()*2.6;duration=2.1+rand()*2.7
   kind=(kind+1+Math.floor(rand()*2))%3
   side=rand()<.5?-1:1;eagerness=.64+.36*rand()
  }
  const progress=(clock-cue)/duration
  const gesture=eagerness*ease(progress/.28)*ease((1-progress)/.54)
  const easeBack=m*(1-.88*voice)*(1-.95*touch)*(1-v.think)
  const move=gesture*easeBack*(a.manual?.13:1-.95*(v.directed||0))
  const glance=(kind===1?.8:1)*move
  const wonder=kind===0?move:0,amused=kind===1?move:0
  if(interest)release=1
  release*=exp(-dt*2.25)
  const attention=respond(unit(touch*.76+release*.62+v.listen*.33),9,dt)*m
  const moving=unit(v.amp*1.8+v.jaw)
  if(moving>.26){
   if(quiet>.135)sideBias=rand()*1.6-.8
   held+=dt;quiet=0
  }else{
   quiet+=dt
   if(held>.36&&quiet>.07){air=1;held=0}
  }
  air*=exp(-dt*4.6)
  const inhale=alar(unit(air*.7+.32*max(0,v.breath)+.25*v.jaw+.22*v.listen),13,dt)*m
  const waiting=unit(1.-voice)*(1.-v.think)
  const warmth=unit(.41*amused+.155*move+.12*waiting+.34*attention+.21*v.ease)*m
  const cheek=unit(.56*v.cheek+.42*max(0,v.warmth-.16)+.58*warmth+.18*v.wide)
  const bias=m*(.21*side*move+sideBias*(.12*moving+.08*v.accent))
  const cheekL=left(cheek-bias,22,dt),cheekR=right(cheek+bias,18,dt)
  // Track one target with both eyes. The head and hair settle later.
  const headX=yaw(.066*side*glance+.048*touch*Math.tanh(v.tx/157)+.023*v.think+.012*sin(.47*clock),7.8,dt)*m
  const headY=pitch(.028*move*(kind===2?1:-.6)+.057*touch*Math.tanh(v.ty/294)-.015*attention-.012*inhale,8.2,dt)*m
  const bank=roll(.043*side*move-.024*attention+.009*sin(clock*.82),6.4,dt)*m
  const dx=headX+a.yaw+v.turnX+v.trackX*1.35,dy=headY+a.pitch+v.turnY+.065*v.nod
  const angleX=dx+v.bank*.79+a.bank*.58,angleY=dy+.47*v.lean
  if(!init){trailX=tipX=angleX;trailY=tipY=angleY;init=true}
  const steps=Math.ceil(dt*120),h=dt/steps
  for(let j=0;j<steps;j++){
   vx+=h*(161*(angleX-trailX)-19*vx);vy+=h*(178*(angleY-trailY)-21*vy)
   trailX+=h*vx;trailY+=h*vy
   ux+=h*(63*(trailX-tipX)-9.5*ux);uy+=h*(72*(trailY-tipY)-11.5*uy)
   tipX+=h*ux;tipY+=h*uy
  }
  hairX=blend(hairX,(dx-previousX)/dt,5,dt);previousX=dx
  hairY=blend(hairY,(dy-previousY)/dt,5,dt);previousY=dy
  const affect=.071*a.upper[0]+.101*a.upper[3]+.032*a.upper[1]+.022*v.think
  const pupil=iris(max(-.118,min(.155,.051*attention+affect-.31*(v.light-.68)+.012*v.breath)),5.8,dt)*m
  return {a,headX,headY,bank,cheekL,cheekR,warmth,bias,inhale,
   strands:[trailX-angleX,trailY-angleY,tipX-angleX,tipY-angleY].map(z=>Math.tanh(z*7)*m),
   hairX:Math.tanh(hairX*4)*m,hairY:Math.tanh(hairY*4)*m,
   gazeX:x*m*(1-touch)*(.94-.42*moving)+touch*15*Math.tanh(v.tx/124),
   gazeY:y*m*(1-touch)+touch*9*Math.tanh(v.ty/242),
   interest:attention,raise:m*(wonder*.43+attention*.31+.17*inhale),
   lift:side*.25*move+.11*attention,
   lean:focus(.009*move+.014*attention+.004*inhale,6.6,dt)*m,
   pupil,
   lower:lower(v.jaw*.66+v.hinge*.34,46,dt),part:waiting*m*max(0,v.breath-.4)*.043}
 }
}
