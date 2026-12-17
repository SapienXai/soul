// Camera observations are irregular and slower than the display. Only commit
// a face after consecutive detections, then bridge blinks and short occlusions.
const {max,min,abs,sin,exp,tanh}=Math
const sat=x=>min(1,max(0,x))
const smooth=x=>sat(x)**2*(3-2*sat(x))
const follow=(a,b,k,dt)=>a+(b-a)*(1-exp(-k*dt))
const quiet=(x,d)=>Math.sign(x)*max(0,abs(x)-d)
export function connection(random=Math.random){
 const social={enabled:false,near:0,tilt:0,smiling:false,absent:0,reunion:0,averted:false}
 let epoch=0,reunion=0
 let latest=null,last=-10,previous=-10,hits=0,live=false,seen=false
 let onset=0,greet=10,gap=0,contact=0,aside=10,sign=1,limit=4,scale=0
 let gx=0,gy=0,hx=0,hy=0,lean=0,roll=0,weight=0,smile=0,interest=0
 let smileTime=0,smileRest=0,smiling=false,mirror=true,enabled=false
 function sample(face,t){
  enabled=true
  if(!face){hits=0;return}
  if(!Object.values(face).every(Number.isFinite)||!(face.span>0))return
  hits=t-last<.78?hits+1:1
  const sampleDt=min(.24,max(.004,t-last))
  last=t
  if(hits>=2||live){
   // Suppress sub-pixel drift on a still face but let a deliberate shift
   // reach the eyes in a single camera sample.
   if(live&&latest&&sampleDt<.23){
    const velocity=Math.hypot(face.x-latest.x,face.y-latest.y)/sampleDt
    const k=6+32*smooth(velocity/.47)
    latest={...face,x:follow(latest.x,face.x,k,sampleDt),y:follow(latest.y,face.y,k,sampleDt),
            tilt:follow(latest.tilt,face.tilt,12,sampleDt),span:follow(latest.span,face.span,12,sampleDt)}
   }else latest=face
   if(!live){
    reunion=seen?max(0,t-gap):0
    live=true;onset=t;greet=seen?0:.09;seen=true
    limit=3.1+random()*2.1;contact=0;aside=10
    scale=face.span;smileTime=smileRest=0;smiling=false
   }
  }
 }
 function stop(){
  epoch++;reunion=0
  enabled=live=seen=smiling=false
  last=previous=-10;latest=null;hits=contact=smileTime=smileRest=0
  greet=aside=10
 }
 function apply(v,dt,t){
  v.cameraEpoch=epoch
  v.social=null
  if(!enabled&&weight<.0001){weight=gx=gy=hx=hy=lean=roll=smile=interest=0;return}
  const m=sat(v.motion)*(v.sleeping?0:1)
  const id=sat(v.identity||0)
  const auto=v.autoAct!==false&&(!v.mood||v.mood==='auto')
  const target=latest
  const stale=t-last
  if(stale>.51&&live){
   live=false;gap=t;smileTime=contact=0;smiling=false;greet=aside=10
   hits=0
  }
  const searching=enabled&&seen&&!live&&t-gap<3.8
  const searchingTime=t-gap
  const visible=live&&target
  const free=1-sat(v.press*1.35)
  const strength=visible?1:searching?1-smooth((searchingTime-2.45)/1.35):0
  weight=follow(weight,strength,visible?13:5,dt)
  const w=weight*free*m
  let x=0,y=0,angle=0,near=0,warm=0,curious=0,breakX=0,breakY=0
  if(visible){
   const elapsed=t-onset
   const fresh=last!==previous
   const step=min(.17,max(0,last-previous))
   previous=last
   // A slow distance reference compensates for each phone's field of view.
   if(elapsed<.42)scale=follow(scale,target.span,7,dt)
   else scale=follow(scale,target.span,.038,dt)
   near=tanh(quiet(target.span/max(.03,scale)-1,.046)*2.65)
   x=tanh(quiet(target.x-.5,.012)*4.55)
   y=tanh(quiet(target.y-.42,.019)*4.3)
   angle=tanh(quiet(target.tilt,.047)*2.35)
   if(fresh&&mirror){
    if(target.smile>.33)smileTime+=step
    else if(target.smile<.21)smileTime=max(0,smileTime-step*2)
    if(smileTime>.13&&elapsed>.17)smiling=true
    if(smileTime<=0)smiling=false
    smileTime=min(.29,smileTime)
   }
   if(!mirror)smiling=false
   if(smiling)smileRest=.37
   else smileRest=max(0,smileRest-dt)
   greet+=dt;aside+=dt
   const welcome=smooth((greet-.07)/.37)*(1-smooth((greet-.57)/1.07))
   const echo=mirror&&smileRest>0?.62+.38*smooth((target.smile-.25)/.52):0
   warm=max(.58*welcome,echo)*(.96-.21*id)
   curious=.42*welcome+(mirror?.76*abs(angle)+.22*max(0,near):0)
   if(aside>1&&fresh&&free>.85){
    contact=target.facing>.36&&abs(x)<.81&&abs(y)<.8?contact+step:max(0,contact-step*1.6)
    if(contact>limit+id*1.75&&auto&&!v.inTransition){
     aside=0;sign=random()>.5?1:-1;contact=0;limit=3.55+random()*2.25
    }
   }
   const avert=smooth(aside/.12)*(1-smooth((aside-.32-id*.08)/.25))
   breakX=sign*avert*(.54-.14*id)
   breakY=.38*avert
  }else if(searching){
   // Look where the face disappeared, then make two increasingly soft
   // searching glances. Settle back into the ordinary idle performance.
   const u=searchingTime
   const side=(latest?.x??.5)<.5?-1:1
   x=side*(.51-.99*smooth((u-.55)/.38)+.71*smooth((u-1.62)/.46))
   y=.13+.19*sin(3.1*u)
   curious=.44*(1-smooth((u-1.6)/1.35))
  }
  social.enabled=enabled
  social.near=visible?near:0
  social.tilt=visible&&mirror?angle:0
  social.absent=enabled&&seen&&!live?max(0,t-gap):0
  social.smiling=!!(visible&&mirror&&smiling)
  social.averted=!!(visible&&aside<.24)
  social.reunion=visible?reunion:0
  reunion=0
  v.social=social
  const k=visible?23:7
  gx=follow(gx,x+breakX,k,dt);gy=follow(gy,y+breakY,k,dt)
  hx=follow(hx,gx-.81*breakX,5.5-id,dt);hy=follow(hy,gy-.78*breakY,5.2-id,dt)
  lean=follow(lean,near,3.1,dt)
  roll=follow(roll,angle,3.65,dt)
  smile=follow(smile,warm,smile<warm?5.5:3.25,dt)
  interest=follow(interest,curious,4.7,dt)
  if(w<.0001)return
  // Touch has priority, and manual expression selection owns the mouth.
  // The eyes lead, followed by a smaller turn with a vestibular correction.
  const arc=v.cameraWeight??(v.inTransition?.8:1)
  const guide=w*arc
  v.turnX=v.turnX*(1-.68*guide)+guide*hx*(.116-.017*id)
  v.turnY=v.turnY*(1-.53*guide)+guide*hy*.079
  v.bank=v.bank*(1-.48*guide)+guide*(mirror?roll*(.103-.042*id):0)
  v.lean+=guide*lean*(.050-.009*id)
  v.directed=max(v.directed||0,guide)
  const gaze=v.fixation
  if(gaze){
   const a=guide*(1-gaze[2])*(.96-.065*id),total=gaze[2]+a
   const mix=a/max(.0001,total)
   gaze[0]+=(max(-17,min(17,19.2*gx))+.53*sin(2.31*v.time)-gaze[0])*mix
   gaze[1]+=(max(-10,min(10,11*gy))+1.1-gaze[1])*mix
   gaze[2]=total
  }
  if(auto){
   const expression=guide*(1-.77*v.talk)
   v.warmth+=.67*smile*expression
   v.cheek+=.49*smile*expression
   v.skew+=(.04+.085*id)*smile*expression
   v.lid+=.093*smile*expression-.042*interest*guide
   v.brow+=.45*interest*guide
   if(mirror)v.browSide+=.26*roll*interest*guide
   v.shimmer+=.16*smile*guide
  }
 }
 return {sample,apply,stop,get following(){return live},set mirror(value){mirror=value}}
}
