// The shared controller runs once per frame, including during a view change.
// Pointer coordinates are expressed in the unprojected 941 x 1672 plate.
const {min,max,abs,exp,tanh,sin,PI}=Math
const sat=x=>min(1,max(0,x))
const ease=x=>sat(x)**2*(3-2*sat(x))
const bell=x=>exp(-x*x)
const follow=(a,b,k,dt)=>a+(b-a)*(1-exp(-k*dt))
export function region(tx,ty,height){
 const x=tx*height/1024-7.5,y=(ty/1024+.078)*height
 const forehead=bell(x/214)*bell((y+326)/110)
 const cheek=bell((abs(x)-228)/119)*bell((y-43)/117)
 return {x,y,forehead,cheek}
}
export function response(){
 let last=0,forehead=0,cheek=0,pressed=false,release=5,affinity=0
 let glance=0,lookX=0,lookY=0,yaw=0,pitch=0,smile=0,lead=1
 let cardiac=.2,air=0,exhale=0,breath=0,previousBlink=0,lag=0
 const pulse=[0,0,0,0],hand=[0,0,0,0],fix=[0,0,0,0]
 return (v,dt)=>{
  const id=sat(v.identity||0),m=sat(v.motion)*(v.sleeping?0:1)
  const auto=+(v.autoAct!==false&&(!v.mood||v.mood==='auto'))
  const active=!!v.contact
  // Handle taps that land entirely between two display samples.
  const click=v.tapSerial&&v.tapSerial!==last
  last=v.tapSerial||0
  const height=v.plateHeight||1850
  const {x,y,forehead:brow,cheek:pad}=region(v.tx||0,v.ty||0,height)
  if(active||click){
   if(!pressed){affinity=0;lead=x<0?-1:1}
   if(click)forehead=max(forehead,brow*.44)
   affinity=max(affinity,pad,.51*brow,.23)
   release=5
  }
  if((pressed||click)&&!active)release=v.cancelled?5:0
  pressed=active
  release+=dt
  const after=ease(release/.21)*ease((1.52-release)/.94)
  const track=m*(active||click?1:0)
  forehead=follow(forehead,active?brow:0,active?17:5.5,dt)
  cheek=follow(cheek,active?pad:0,active?12:5,dt)
  glance=follow(glance,track,active?30:12,dt)
  lookX=follow(lookX,16.8*tanh(x/214),28,dt)
  lookY=follow(lookY,10*tanh((y+129)/222),26,dt)
  const dx=active?(v.dragX||0):0,dy=active?(v.dragY||0):0
  yaw=follow(yaw,.135*tanh(dx/204),active?10:5.1,dt)
  pitch=follow(pitch,.103*tanh(dy/205),active?10:5.4,dt)
  smile=follow(smile,affinity*after,after>smile?9:5,dt)
  const warm=m*auto*(.68*cheek+smile)*(1-.83*v.talk)
  v.turnX+=m*yaw
  v.turnY+=m*(pitch+.024*forehead)
  v.bank+=m*(.042*yaw+.019*cheek*lead)
  v.warmth+=warm*(.37-.12*id)
  v.cheek+=warm*(.28-.07*id)
  v.skew+=lead*warm*(.043+.046*id)
  v.lid+=warm*.046
  v.blink=max(v.blink,.81*forehead*m)
  // A 6–13 ms lead in the closing lid. Both eventually reach the same seal.
  const rising=v.blink-previousBlink
  const slope=rising/max(dt,.008)
  if(previousBlink<.05&&v.blink>=.05)lag=sin(v.age*2.87)<0?-1:1
  previousBlink=v.blink
  v.offset+=lag*max(-.092,min(.092,slope*(.004+.0025*id)))*m*ease(v.blink/.18)*ease((1-v.blink)/.16)
  hand[0]=m*forehead;hand[1]=m*cheek;hand[2]=m*yaw;hand[3]=m*pitch
  fix[0]=lookX;fix[1]=lookY;fix[2]=glance*m;fix[3]=smile*m
  v.hand=hand;v.fixation=fix
  // Rate changes gradually through a morph. The slower second pulse is a
  // reflected wave. Respiration follows the existing phrase-aware envelope.
  cardiac=(cardiac+dt*m*(1.024+.105*id+.153*v.amp+.07*v.press+.031*v.breath))%1
  const beat=bell((cardiac-.21)/.079)+.29*bell((cardiac-.42)/.097)
  const volume=follow(breath,v.breath,5.6,dt)
  const outward=sat((breath-volume)/max(.01,dt)*.91)
  breath=volume
  exhale=follow(exhale,outward,outward>exhale?8:3.1,dt)
  air=follow(air,breath,4.7,dt)
  pulse[0]=air*m
  pulse[1]=exhale*m
  pulse[2]=beat*m
  pulse[3]=m*sin(2*PI*cardiac)
  v.pulse=pulse
 }
}
