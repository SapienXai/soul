import {control} from '../portrait.js'
const {min,max,exp,sin,abs,tanh}=Math
const sat=x=>min(1,max(0,x))
const ease=x=>sat(x)**2*(3-2*sat(x))
export const muscles={
 lids:['blinkL','blinkR','wideL','wideR'],
 gaze:['yawL','yawR','pitchL','pitchR'],
 lidsLow:['squintL','squintR','lowerLidL','lowerLidR'],
 browArc:['innerL','innerR','outerL','outerR'],
 nose:['flareL','flareR','sneerL','sneerR'],
 malar:['raiseL','raiseR','puffL','puffR'],
 mandible:['open','thrust','jawLeft','jawRight'],
 commissure:['smileL','smileR','frownL','frownR'],
 lateral:['dimpleL','dimpleR','stretchL','stretchR'],
 labial:['funnel','pucker','pressL','pressR'],
 vermilion:['upperL','upperR','lowerL','lowerR'],
 chin:['raise','rollUpper','rollLower','depress'],
 oralPose:['close','part','tongue','dental']
}
// These 52 procedural channels are evaluated in face space. Fast occlusions
// stay on the audio clock. The two halves of the face have different release
// rates and converge to the same contact surface on closure.
export function director(){
 let last=0,voice=0,tune=0,attention=0,thought=0,lift=0,after=0,air=0
 const filters=new Float32Array(52)
 let phase=0,x=0,y=0,down=false,held=0,release=2,impulse=0,spin=0
 return (v,w,h,depth,g,identity,amount,rest=0)=>{
  const p=control(v,w,h,depth,g)
  const dt=last?max(.0001,min(.085,v.age-last)):1/60
  last=v.age
  const follow=(a,b,k)=>a+(b-a)*(1-exp(-k*dt))
  const moving=min(1,v.motion),awake=1-rest,t=v.time
  const song=v.sceneMode==='song'||v.sceneMode==='track'
  tune=follow(tune,Number(song),4)
  attention=follow(attention,v.listen,7)
  thought=follow(thought,v.think,4)
  voice=follow(voice,sat(v.talk*(.32*v.amp+.82*v.jaw+.16*v.high)),14)
  lift=follow(lift,sat(v.accent*.58+v.kick*.42+v.amp*.32),9)
  air=follow(air,sat(.49+.49*v.breath+.24*p.respiration[0]),5)
  phase+=dt*moving*(.56+.41*tune+.54*voice)
  const [curious,joy,pensive,shock]=p.emotion,[grief,pride]=p.expression
  const [op,round,wide,seal]=p.lips,[upper,tongue,teeth,shear]=p.speech
  const [l,r,tension,tuck]=p.muscle
  const [blink,offset,lid]=p.eyes
  const [gx,gy,brow,ask]=p.look
  const warmth=p.smile[1],skew=p.smile[2],breath=p.breath[3]
  const touch=v.press,alive=awake*moving
  const roll=sin(phase*1.8+.73)*.4+sin(phase*.91)*.6
  const lead=(curious*.04+attention*.043+thought*.084)*alive
  after=follow(after,alive*(.48*tune*lift+.38*joy+.27*attention+.48*touch),6)
  p.pose[0]=.228*tanh((p.pose[0]*1.30+alive*(.039*tune*roll+.041*thought+.024*touch*tanh(v.tx/110)))/.228)*awake
  p.pose[1]=(.176*tanh((p.pose[1]+alive*(.015*lift*tune-.013*attention+.012*thought))/.176))*awake+.115*rest
  p.pose[2]+=.029*roll*tune*alive+.029*rest
  p.pose[3]+=lead*.13+.011*after-.045*amount-.05*rest
  // Keep eye contact as the head counter-rotates into the new face.
  const arc=4*identity*(1-identity)*alive
  p.pose[0]+=.047*arc*(1-2*identity)
  p.pose[1]-=.022*arc
  p.pose[2]+=.015*arc
  p.pose[3]+=.032*arc
  const saccade=.44*sin(8.7*t+.34)*alive
  const settle=1-(v.refocus||0)
  const gazeX=gx+settle*(saccade-1.6*arc*(1-2*identity)-3.6*thought*alive)
  const gazeY=gy+settle*(-3.1*thought*alive+sin(phase)*.62*alive)
  const close=max(blink,ease(rest*2.1))
  const shut=side=>sat(close+side*offset*(1-ease((close-.84)/.16)))
  const left=shut(-1),right=shut(1)
  const lateral=shear*26+skew*.22
  const funnel=round*(1-.5*wide)
  const smile=warmth*.43+.49*joy+.093*voice
  const data=[
   [left,right,sat(.43*shock+.16*curious-lid),sat(.42*shock+.1*curious-lid)],
   [gazeX+.7*touch,gazeX-.7*touch,gazeY-.16*ask,gazeY+.16*ask],
   [lid+.095*pride+.05*l,lid+.074*pensive+.05*r,.28*joy+.25*l,.30*joy+.24*r],
   [brow+.48*grief-.14*pensive-.21*ask,brow+.52*grief-.12*pensive+.21*ask,brow-.61*ask-.13*pride,brow+.61*ask-.12*pride],
   [.72*air+.21*l+.12*op,.67*air+.22*r+.14*op,.17*upper+.11*l+.06*pride,.19*upper+.12*r+.09*pride],
   [l+.12*lift,r+.11*lift,sat(.31*seal+.16*funnel-.1*op),sat(.28*seal+.18*funnel-.1*op)],
   [sat(.48*op+.52*breath),.64*funnel+.25*tuck,sat(-lateral),sat(lateral)],
   [sat(smile-.35*skew),sat(smile+.35*skew),sat(grief-.12*skew),sat(grief+.12*skew)],
   [sat(.38*l+.16*pride),sat(.4*r+.37*pride),wide*(1-.18*skew),wide*(1+.18*skew)],
   [funnel,round*(1-.62*op),seal*(1-.16*skew),seal*(1+.16*skew)],
   [upper-.16*skew,upper+.16*skew,op*(1-.19*skew),op*(1+.19*skew)],
   [tuck+.35*tension+.28*grief,tuck+.28*seal,tuck+.19*funnel,op*.71+grief*.18],
   [seal,op,tongue,teeth]
  ]
  let n=0
  for(const name in muscles){
   const vec=data[n>>2]
   for(let j=0;j<4;j++,n++){
    const direct=n<8||n>=48
    const k=n<24?18:n<28?34:26
    const target=max(-1.5,min(1.5,vec[j]))
    filters[n]=direct?vec[j]:follow(filters[n],target,k*(j%2?.94:1.06))
    vec[j]=filters[n]
   }
   p[name]=vec
  }
  p.eyes[0]=close
  p.look[0]=gazeX;p.look[1]=gazeY
  p.mind=[attention,thought,voice,tune]
  p.tone=[sat(.64*joy+.26*warmth+.14*pride),lift,air,rest]
  const px=v.tx*p.viewport[1]/1024,py=v.ty*p.viewport[1]/1024
  const contact=v.contact??(touch>.1)
  const vx=contact&&down?tanh((px-x)/max(.1,dt*760)):0
  const vy=contact&&down?tanh((py-y)/max(.1,dt*760)):0
  if(contact){
   if(!down){held=0;impulse=0;spin=px<0?-1:1}
   held+=dt
   const cross=px*vy-py*vx
   spin=follow(spin,abs(cross)>34?Math.sign(cross):spin,5)
  }else if(down){
   release=0;impulse=sat(held*3.6)
  }
  down=contact;release+=dt
  const ring=.51*impulse*ease(release*9)*ease(1-release/1.14)*alive
  p.gesture=[spin,contact?ease(held/.58)*alive:0,min(1.2,release),ring]
  const skinTouch=.42+.23*p.hand[1]-.16*p.hand[0]
  p.force=[min(dt,.05),contact?sat(touch)*alive*skinTouch:0,154*vx,154*vy]
  x=px;y=py
  return p
 }
}
export function density(p,n,w,h,motion=1){
 const A=941*1738
 return [[2.74*Math.sqrt(A/n)*p.viewport[3],.46,n,sat(motion)],p.viewport[0]*p.viewport[1]*w*h/(A*A)]
}
