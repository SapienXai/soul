import {N,count,soundField,echoAt} from './tide.js'
// The original Lira rig, with the perimeter dissolving into the moving currents.
// The first six bytes are the neutral 3D position. The rest encode light, hue,
// jaw and eyelid displacements, anatomical group and lip weight.
const {min,max,sin,cos,abs,exp,hypot}=Math
const clamp=v=>min(1,max(0,v))
const soft=x=>clamp(x)**2*(3-2*clamp(x))
const bell=x=>exp(-x*x)
export function unpack(bytes){
 const data=new DataView(bytes)
 const size=bytes.byteLength/12*16
 const pts=new Float32Array(size*2)
 let extra=size
 let seed=104729
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0,j=0;i<bytes.byteLength;i+=12,j+=16){
  const x=data.getInt16(i,true)/26000,y=data.getInt16(i+2,true)/26000,z=data.getInt16(i+4,true)/26000
  const ax=abs(x),kind=data.getUint8(i+10)
  const edge=max(soft((hypot(x*1.38,(y+.12)*.93)-.49)/.39),soft((y-.22)/.48),soft((-y-.54)/.26))
  const noise=random()
  const weight=clamp((1-edge)*1.09)
  const iris=kind===1||kind===2
  const scatter=(iris?0:(kind===0?1.18:.39)+edge*22)*(random()**2)
  // Offset each sample once in its local relief, preserving the sharp
  // boundary of the iris and the seal between the two lips.
  const radius=kind===0?.0041:kind===5?.003:kind>=6?.00225:iris?0:.0014
  const fleck=random(),azimuth=random()*6.283
  const r0=radius*(.29+.91*random()+1.12*fleck**8)
  const grain=1+.15*sin(32*x+11*y+1.8*sin(y*33))+.064*cos(28*y-21*x)
  const dx=r0*cos(azimuth),dy=r0*sin(azimuth)
  const spec=kind===1&&data.getUint8(i+6)>=30
  let brightness=data.getUint8(i+6)/140*(kind===1||kind===2?1:1+.7*soft((-x+.06)/.26)+.23*soft((y+.13)/.29))
  let light=data.getUint8(i+7)/255
  // Light on the unchanged relief. Bake local highlights once so that even
  // the low-power renderer can use the same material in real time.
  const cheek=bell((ax-.343)/.148)*bell((y+.108+.05*(x<0))/.126)
  if(kind===0){
   const glancing=bell((ax-.398)/.142)*bell((y+.12-.49*(ax-.35))/.053)
   const tip=bell((x-.019)/.071)*bell((y+.246)/.053)
   const bridge=bell((x-.035)/.039)*bell((y+.04)/.164)
   const bounce=bell((ax-.21)/.083)*bell((y+.428)/.07)
   const rim=bell((ax-.46)/.067)*bell((y+.2)/.34)
   brightness*=.95+.48*glancing+.46*tip+.24*bridge+.13*bounce+.36*rim
   brightness*=1-.2*bell((x-.147)/.082)*bell((y+.39)/.066)
   light=clamp(light+.105*tip+.063*bridge+.116*glancing+.047*rim-.058*cheek)
  }else if(kind===1){
   const r=hypot(ax-.286,y-.116)
   const catchlight=data.getUint8(i+6)>=30
   const irisLight=bell((r-.036)/.013)*soft((.127-y)/.04)
   brightness*=catchlight?(y>.115?1.69:.94):.57+1.49*irisLight
   if(!catchlight)brightness*=.39+.79*soft((r-.016)/.012)-.51*soft((r-.044)/.011)
   if(!catchlight)brightness*=1+.29*cos(78*Math.atan2(y-.116,ax-.286)+16*r)
   light=catchlight?1:clamp(light+.18*irisLight)
  }else if(kind===2){
   brightness*=.56+.43*bell((y-.094)/.023)
  }else if(kind===3||kind===4){
   const corner=bell((ax-.185)/.057)
   const lid=bell((y-.153)/.018)*bell((ax-.305)/.09)
   brightness*=.84+.26*corner+.30*lid
   light=clamp(light+.07*lid)
  }else if(kind===6||kind===7){
   const lower=kind===7
   const ridge=lower?-.548+.034*(ax/.19)**2:-.448+.01*bell((ax-.057)/.028)-.026*(ax/.16)**2
   const gloss=bell((y-ridge)/(lower?.013:.009))*bell((x-.01)/.144)
   const line=bell((y+.499)/.012)
   brightness*=(lower?.93:.85)+gloss*(lower?.93:.72)-.42*line
   light=clamp(light+.114*gloss-.085*line)
  }
  const lip=max(data.getUint8(i+11)/255,bell(x/.24)*bell((y+.5)/.11))
  const brow=bell((ax-.3)*5.1)*bell((y-.27)*11)
  // Cache the influence of the corners and the adjoining cheek.
  const smile=bell((ax-.19)/.112)*bell((y+.489)/.093)+.32*cheek
  if(kind===0){
   brightness*=grain*(.63+.58*fleck+.51*fleck**10)
   brightness*=1-.14*bell((x-.035)/.058)*bell((y+.04)/.185)-.11*cheek-.085*bell((x-.21)/.13)*bell((y+.39)/.1)
   light=clamp(light+.087*(fleck-.5)+.047*(grain-1))
  }else if(!iris)brightness*=.73+.5*fleck+.32*fleck**8
  pts.set([x+dx,y+dy,z+.37*dy,kind,brightness*weight,light,noise,scatter,
   (data.getUint8(i+8)-128)/1000,(data.getUint8(i+9)-128)/1000,
   lip,brow,edge,random()*6.283,random(),spec?-1:hypot(x,y+.5)],j)
  // Surface points never use lid weights outside the eye area. Encode smile
  // influence in a disjoint range to keep the existing vertex layout.
  if(y<-.045 && kind!==3 && kind!==4)pts[j+9]=1+smile
  // Split some of the brightest grains into a core and a dimmer
  // nearby thread, keeping integrated intensity close to the source.
  if((kind===0||kind===6||kind===7)&&weight>.06&&fleck>.31){
   pts.copyWithin(extra,j,j+16)
   const a=azimuth+2.35,span=radius*(1.13+noise)
   pts[extra]=x+span*cos(a)
   pts[extra+1]=y+span*sin(a)
   pts[extra+4]*=.36
   pts[extra+6]=1-noise
   pts[extra+13]+=1.6
   pts[extra+14]=1-pts[j+14]
   pts[j+4]*=.73
   extra+=16
  }
 }
 // Two recessed arcs catch dim reflected light inside the opening.
 // The longitudinal coordinate is stored in the unused jaw slot.
 for(let k=0;k<1780;k++){
  const upper=k<990,span=upper?.151:.132
  const x=span*(2*random()-1),u=abs(x)/span,v=random()
  const shade=upper?.147:.082
  const enamel=upper?.82+.18*cos(x*122):1
  const energy=shade*enamel*(1-u*u)*(.68+.63*random())
  const z=(upper?.706:.665)-2.4*x*x
  pts.set([x,-.499,z,upper?8:9,energy,upper?.936:.62,random(),.12,
   v,1+bell((abs(x)-.19)/.112),1-u*u,0,0,random()*6.283,random(),abs(x)],extra)
  extra+=16
 }
 return pts.subarray(0,extra)
}
// Eye movements are quicker than head tracking. A small counter-rotation
// keeps the pupils on the same fixation point as the head moves.
export function expression(s){
 const {time:t,motion:m,listen,press,tx,ty,aspect,breath,nod,blink,lean,gazeX,gazeY}=s
 const drift=m*(1-.74*(s.capture||0))
 const tilt=.021+(s.turnY||0)+.018*sin(t*.55)*drift+.068*press*ty/440+.012*listen*m+.032*nod-.009*breath-.017*s.curiosity+.012*s.ease
 const yaw=.085+(s.turnX||0)+drift*(.052*sin(.72*t)+.026*sin(.31*t))+.115*press*tx/245+gazeX*.28+s.trackX*1.67
 const roll=-.031+(s.bank||0)+.020*cos(.6*t)*drift+.008*nod-.011*listen*m+.062*s.cant+.24*s.trackX
 const X=gazeX+.026*press*clamp(abs(tx)/220)*Math.sign(tx)-.047*yaw
 const Y=gazeY-.002-.017*press*clamp(abs(ty)/400)*Math.sign(ty)+.004*nod
 const scale=min(374,aspect*746)*(1+lean+.009*breath)
 return [scale,-71-4.4*breath+2.1*sin(.59*t)*m+5.7*nod-83*lean,tilt,yaw,roll,blink,X,Y]
}
export const veil=`#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D streams;
${soundField}
uniform vec4 lips; // pressure, lower-lip tuck, tongue, teeth
uniform vec4 muscle; // hinge, cheek, asymmetry, eyelid
uniform vec4 detail; // lateral jaw motion, brow difference, pressure, mix
uniform vec2 concert;
uniform vec2 lipsExtra; // upper and lower lip curvature
uniform vec4 mood; // curiosity, ease, tilt, speaking
uniform vec4 life; // smile, eyebrow lift, stress, silence
layout(location=0) in vec4 coord;
layout(location=1) in vec4 dye;
layout(location=2) in vec4 rig;
layout(location=3) in vec4 edge;
uniform vec4 face,look,screen,voice,pose,pointer;
out vec3 color;
out float defocus;
void main(){
 vec3 q=coord.xyz;
 float kind=coord.w,t=screen.z,phase=edge.y;
 float listen=pose.x,amp=pose.y,f=pose.z,motion=pose.w;
 float flash=sin(t*1.35+q.y*8.+q.x*3.);
 float fade=edge.x;
 float blink=look.y;
 float asym=sign(q.x);
 float squint=(muscle.w+pointer.w*asym+.075*mood.y-.046*mood.x*(1.+.42*asym))*(1.-blink);
 blink=clamp(blink+squint-.133*(1.-blink),-.22,1.);
 float grin=life.x,raise=life.y,accent=life.z,silence=life.w;
 bool eye=kind==1.||kind==2.;
 float iris=kind==1.?1.:0.;
 float blinkLight=1.;
 if(eye){
  bool glint=edge.w<0.;
  q.x+=iris*look.z;
  q.y+=(1.-iris)*.15*(q.y-.109);
  q.y+=iris*.002;
  q.z+=iris*.008*clamp(1.-abs(abs(coord.x)-.286)*19.,0.,1.);
  if(glint){
   q.x+=.0048*sin(t*.83)-.41*look.z-.046*(face.w-.085);
   q.y+=.0021*cos(.75*t)-.37*look.w+.027*face.z;
  }
  q.y+=iris*look.w;
  float u=(abs(q.x)-.287)/.146;
  float arch=pow(max(0.,1.-u*u),.78);
  float mid=.104+.022*u+.005*exp(-pow(abs(u-.06)/.45,2.));
  mid+=.28*look.w*arch;
  float upper=mid+mix(arch*(.043-.008*u),-.017,blink);
  float lower=mid+mix(-arch*(.031-.006*u),-.017,blink);
  blinkLight=smoothstep(0.,.008,upper-q.y)*smoothstep(0.,.007,q.y-lower);
  blinkLight*=.78+.24*smoothstep(.0,.032,upper-q.y);
  if(glint)blinkLight*=1.23+.33*sin(1.1*t+asym*.25);
  if(iris==0.)blinkLight*=smoothstep(.048,.062,length(vec2(abs(q.x-look.z)-.286,q.y-.116-look.w)));
 }else{
  float smile=max(0.,rig.y-1.);
  float jaw=voice.x,rounding=voice.y,spread=voice.z;
  float effort=muscle.y*(1.-lips.x);
  float lift=(.002+.037*grin)*(1.-.39*jaw-.58*rounding)+.005*spread-.008*rounding;
  float smileSide=1.+(.095+.08*mood.z+muscle.z)*asym;
  if(kind==3.||kind==4.)q.y+=.25*look.w;
  q.x+=smile*asym*(.014*grin+.003*accent);
  q.z+=smile*(.016*grin+.009*accent);
  q.y+=smile*lift*smileSide;
  if(kind>=6.){
   float ax=abs(coord.x),u=clamp(ax/.224,0.,1.);
   float span=1.-u*u;
   float arch=span*(1.-.86*rounding*smoothstep(.25,.91,u));
   arch*=1.-.17*u+.048*asym*muscle.z;
   float bow=exp(-65.*(u-.27)*(u-.27));
   float curve=.004*sin(coord.x*20.+muscle.z)*span*(.42+jaw)
             +.0035*bow*(1.-lips.x)+.008*muscle.z*asym*u;
   q.y+=curve+.006*effort*u*u;
   q.x+=.005*effort*asym*u*span;
   q.z+=span*(.007*bow+.013*effort);
   float seal=lips.x,labial=lips.y;
   float hi=(.021*jaw+.011*rounding+.008*spread+.006*labial-.005*seal)*arch;
   float lo=(-.109*jaw-.010*rounding-.004*spread+.004*seal)*arch;
   float drawIn=.142*spread-.308*rounding-.031*jaw;
   float rim=1.-abs(1.-u*2.);
   q.x+=detail.x*(.55+.45*span);
   q.x+=coord.x*drawIn*(1.-.08*rim);
   q.z+=span*(.064*rounding-.016*jaw-.014*spread);
   q.y-=.013*muscle.x*u*u;
   if(kind<8.){
    bool lower=kind==7.;
    q.y+=lower?lo:hi;
    float thickness=lower?lipsExtra.y:lipsExtra.x;
    thickness+=lower?.22*jaw-.17*effort:.18*bow-.22*jaw;
    blinkLight*=1.-.32*smoothstep(.7,1.,u);
    q.y+=(coord.y+.5)*span*(.16*thickness-.096*detail.z);
    q.z+=span*(.008*thickness-.006*detail.z);
    blinkLight*=1.-detail.w*(.105+.18*smoothstep(.69,1.,u));
    q.y+=(lower?-.008:.008)*rounding*rim;
    blinkLight*=1.-.53*rounding*smoothstep(.78,1.,u);
    q.y+=span*(coord.y+.5)*(.17*rounding-.12*spread-.10*seal);
    if(lower){
     q.z-=.048*labial*span;
     q.y+=.008*labial*span;
    }
    blinkLight*=1.-.19*seal-.09*jaw-.156*rounding;
   }else{
    // Hide the inner surfaces behind the lips as the gap closes.
    float gap=max(.0,hi-lo);
    float visible=smoothstep(.006,.031,gap)*(1.-seal);
    float v=rig.x;
    if(kind==8.){
     float reach=min(.49*gap,.018+.006*spread+.004*cos(122.*coord.x));
     q.y+=hi-.005-v*reach-.003*u*u;
     blinkLight*=visible*lips.w*(1.-.73*rounding)*(.66+.34*v);
    }else{
     float rise=min(.76*gap,.019+.024*lips.z);
     q.y+=lo+.003+v*rise*(1.-.35*u*u);
     q.z+=.032*lips.z;
     blinkLight*=visible*(.52+lips.z)*(.39+.61*v);
    }
   }
  }else{
   float lower=smoothstep(.39,.64,-coord.y);
   float weight=mix(jaw,muscle.x,lower);
   q.x+=detail.x*rig.z;
   q.y+=rig.w*.018*detail.y*asym;
   q.y+=rig.w*.016*mood.x*asym+rig.x*weight+(rig.y>.5?0.:rig.y)*blink+rig.w*(.004*listen+.029*raise*(1.+.22*asym)+.003*sin(.8*t+q.x)*motion);
   q.x+=q.x*rig.z*(.174*spread-.41*rounding-.05*jaw);
   q.z+=rig.z*(.041*rounding-.014*jaw)-.025*lower*muscle.x;
   q.y+=.009*rig.z*rounding*(1.-2.*lower);
   q.y+=smile*(.014*muscle.y-.013*muscle.x);
   // Carry the cheek up to the lower eyelid and out into the temple.
   float malar=exp(-dot((coord.xy-vec2(asym*.347,-.093))*vec2(6.,8.),(coord.xy-vec2(asym*.347,-.093))*vec2(6.,8.)));
   q.y+=malar*(.019*muscle.y+.012*grin+.015*effort+.006*muscle.z*asym);
   q.x+=asym*malar*(.009*grin-.01*rounding);
   q.z+=malar*.013*muscle.y;
   q.z+=malar*detail.w*.021*muscle.y;
   if(kind==3.||kind==4.)q.y+=.25*look.w;
  q.x+=smile*asym*(.007*muscle.y-.005*muscle.x);
  }
 }
 float side=sign(q.x);
 float z=q.z-.48;
 float x=q.x+z*face.w;
 float y=-q.y+z*face.z;
 vec2 xy=vec2(x*1.067-y*look.x,y+x*look.x)*face.x/(1.-.095*z)+vec2(-face.x*.033,face.y);
 float uncertainty=1.-f;
 float scatter=dye.w+(eye?0.:uncertainty*uncertainty*edge.z*edge.z*32.);
 float flow=sin(q.y*10.+q.x*4.+.89*t)+.48*sin(q.y*18.-q.x*6.-t*.66);
 xy+=motion*(scatter*vec2(sin(phase+.51*t),cos(phase+.57*t))+
       fade*vec2(16.*flow+side*scatter,15.*sin(.82*t+q.x*6.-q.y*3.)));
 vec2 source=vec2(-face.x*.033+.27*face.x*face.w,face.y+face.x*(.517+.038*voice.x));
 vec2 ripple=mood.w>.002?echoAt(streams,xy-source):vec2(0.);
 float response=amp*exp(-abs(edge.w)*2.8);
 float crest=ripple.x*(1.-silence)*smoothstep(.13,.45,abs(edge.w));
 if(!eye)xy+=ripple.y*(xy-source)*(.006+.008*fade);
 float beat=sin(18.*edge.w-7.*t)*response;
 xy.y+=motion*(1.+3.*fade)*(.68*flash+.62*beat);
 vec2 drag=xy-pointer.xy;
 xy+=pointer.z*exp(-.000031*dot(drag,drag))*vec2(.27*drag.x-.34*drag.y,.27*drag.y+.34*drag.x);
 // Transfer the very same surface grains to the moving centerlines in
 // the background texture. Phase is continuous when the motion reverses.
 float reach=smoothstep(.18,.53,abs(coord.x));
 float cycle=.5+.5*sin(t*(.77+.24*dye.z)+phase+3.*coord.y);
 float loose=(kind==0.?1.:0.)*reach*smoothstep(.86,1.,cycle)*smoothstep(.6,.98,edge.z)*min(motion,1.);
 float liftOff=smoothstep(0.,1.,silence*1.68-.55*edge.z-.10+.28*fade);
 float peel=kind==0.?concert.x*smoothstep(.08,.49,abs(coord.x)+.41*abs(coord.y+.06)):0.;
 float detach=smoothstep(.03,.78,peel*(1.52-.92*edge.z));
 float blend=max(liftOff,max(loose,detach));
 float luma=1.;
 if(blend>.0001){
  float lane=coord.y>.24?(dye.z<.5?2.:3.):coord.y>.015?(side<0.?5.:6.):coord.y>-.35?(side<0.?9.:10.):coord.y>-.565?(dye.z<.5?11.:12.):(dye.z<.5?13.:14.);
  float u=.5+.40*coord.x;
  if(lane==5.||lane==9.)u=.74+coord.x*.69;
  if(lane==6.||lane==10.)u=.19+coord.x*.72;
  u=clamp(u+.12*sin(t*.43+phase)+.16*(edge.z-.5)+.07*side*blend,.08,.92);
  vec2 uv=vec2((.5+u*${N-1}.)/${N}.,(lane+.5)/${count*3}.);
  vec4 spine=texture(streams,uv);
  vec2 tangent=texture(streams,uv+vec2(0.,2./3.)).xy;
  float wave=sin(phase+u*11.+.78*t);
  vec2 end=spine.xy+tangent*(10.+28.*dye.z)*wave;
  end+=detach*vec2(side*(74.+85.*dye.z),72.*sin(phase+.7*t)-55.);
  vec2 dir=end-xy;
  xy+=blend*dir+vec2(-dir.y,dir.x)*(blend*(1.-blend)*(.78*sin(phase)+.34*side));
  luma=mix(1.,.12+.17*clamp(spine.w,0.,1.)+.39*detach,blend);
  if(eye)luma*=1.-smoothstep(.0,.36,silence);
 }
 xy.x+=concert.y*(1.+1.36*z);
 float tint=smoothstep(.21,1.,dye.y);
 vec3 blue=mix(vec3(.24,.14,.94),vec3(.12,.62,1.),tint);
 if(voice.w>1.5)blue=mix(vec3(.04,.61,.74),vec3(.26,1.,.82),tint);
 else if(voice.w>.5)blue=mix(vec3(.49,.12,.98),vec3(1.,.48,.55),tint);
 vec3 hue=mix(blue,vec3(.91,.964,1.),.87*smoothstep(.57,1.04,dye.y));
 if(kind>=6.&&kind!=8.)hue=mix(hue,voice.w>1.5?vec3(.43,1.,.91):vec3(.73,.49,1.),.41);
 float sheen=sin(.96*t+coord.x*8.+coord.y*3.3+.72*flow);
 float rim=smoothstep(.26,.51,abs(q.x));
 float glimmer=eye?1.:1.+(.096+.21*rim)*sheen+.285*crest;
 float brightness=glimmer*(1.+motion*(.106*flash+.14*sin(phase+t*1.48))+.19*beat+.33*response);
 float size=(.80+.32*dye.z)*(eye?.78:1.);
 float diameter=max(2.,size*screen.y*4.);
 float ink=1.19*(kind>=6.?.77:1.)*dye.x*brightness*luma*screen.w*blinkLight*f*(eye?1.36:1.);
 color=hue*ink*min(1.,pow(size*screen.y*4./diameter,2.));
 defocus=.24*fade+.25*blend;
 gl_PointSize=diameter;
 gl_Position=vec4(xy*vec2(1./(512.*screen.x),-1./512.),0.,1.);
}`

// Same point rig, projection and pose for devices with a 2D canvas only.
export function project(pts,s,pose,plot,px,grid){
 const [scale,cy,tilt,yaw,roll,closing,gx,gy]=pose
 const {time:t,amp,jaw,round,wide,listen,focus,motion,theme,tx,ty,press}=s
 const {capture=0,shear=0,browSide=0,pressure=0,upper:up=0,lower:down=0}=s
 const baseBlink=closing,loss=(1-focus)**2
 const {warmth:grin,brow:raise,accent,dissolve:silence}=s
 const exposure=focus*s.light*1.29*px*px*430
 for(let i=0;i<pts.length;i+=16){
  let x=pts[i],y=pts[i+1],z=pts[i+2]
  const kind=pts[i+3],eye=kind===1||kind===2,phase=pts[i+13],fade=pts[i+12]
  let strength=pts[i+4]
  if(strength<.002)continue
  const flash=sin(t*1.35+y*8+x*3)
  const sideX=Math.sign(x)
  const blink=min(1,max(-.22,baseBlink+(s.lid-.133+s.offset*sideX+.075*s.ease-.046*s.curiosity*(1+.42*sideX))*(1-baseBlink)))
  if(eye){
   if(kind===1){
    x+=gx;y+=gy+.002;z+=.008*clamp(1-abs(abs(pts[i])-.286)*19)
    if(pts[i+15]<0){
     x+=.0048*sin(t*.83)-.41*gx-.046*(yaw-.085);y+=.0021*cos(.75*t)-.37*gy+.027*tilt
     strength*=1.23+.33*sin(1.1*t+sideX*.25)
    }
   }
   if(kind===2)y+=.15*(y-.109)
   const u=(abs(x)-.287)/.146,arch=max(0,1-u*u)**.78
   const mid=.104+.022*u+.005*bell((u-.06)/.45)-.017*blink+.28*gy*arch
   strength*=soft((mid+arch*(.043-.008*u)*(1-blink)-y)/.008)*soft((y-mid+arch*(.031-.006*u)*(1-blink))/.007)
   strength*=.78+.24*soft((mid+arch*(.043-.008*u)*(1-blink)-y)/.032)
   if(kind===2)strength*=soft((hypot(abs(x-gx)-.286,y-.116-gy)-.048)/.014)
  }else{
   const lip=pts[i+10],smile=max(0,pts[i+9]-1),ox=x,oy=y
   const lift=(.002+.037*grin)*(1-.39*jaw-.58*round)+.005*wide-.008*round
   if(kind===3||kind===4)y+=.25*gy
   x+=smile*sideX*(.014*grin+.003*accent)
   z+=smile*(.016*grin+.009*accent)
   y+=smile*lift*(1+(.095+.08*s.cant+s.skew)*sideX)
   if(kind>=6){
    const u=clamp(abs(ox)/.224),span=1-u*u
    const arch=span*(1-.86*round*soft((u-.25)/.66))*(1-.17*u+.048*sideX*s.skew)
    const bow=bell((u-.27)*8.06),effort=s.cheek*(1-s.seal)
    y+=.004*sin(ox*20+s.skew)*span*(.42+jaw)+.0035*bow*(1-s.seal)+.008*s.skew*sideX*u+.006*effort*u*u
    x+=.005*effort*sideX*u*span;z+=span*(.007*bow+.013*effort)
    const hi=(.021*jaw+.011*round+.008*wide+.006*s.tuck-.005*s.seal)*arch
    const lo=(-.109*jaw-.010*round-.004*wide+.004*s.seal)*arch
    x+=shear*(.55+.45*span)
    x+=ox*(.142*wide-.308*round-.031*jaw)*(1-.08*(1-abs(1-u*2)))
    z+=span*(.064*round-.016*jaw-.014*wide)
    y-=.013*s.hinge*u*u
    if(kind<8){
     const thickness=kind===7?down+.22*jaw-.17*effort:up+.18*bow-.22*jaw
     strength*=1-.32*soft((u-.7)/.3)
     y+=(oy+.5)*span*(.16*thickness-.096*pressure)
     z+=span*(.008*thickness-.006*pressure)
     strength*=1-capture*(.105+.18*soft((u-.69)/.31))
     y+=(kind===7?-.008:.008)*round*(1-abs(1-u*2))
     strength*=1-.53*round*soft((u-.78)/.22)
     y+=(kind===7?lo:hi)+span*(oy+.5)*(.17*round-.12*wide-.10*s.seal)
     if(kind===7){z-=.048*s.tuck*span;y+=.008*s.tuck*span}
     strength*=1-.19*s.seal-.09*jaw-.156*round
    }else{
     const gap=max(0,hi-lo),visible=soft((gap-.006)/.025)*(1-s.seal),v=pts[i+8]
     if(kind===8){
      y+=hi-.005-.003*u*u-v*min(.49*gap,.018+.006*wide+.004*cos(122*ox))
      strength*=visible*s.teeth*(1-.73*round)*(.66+.34*v)
     }else{
      y+=lo+.003+v*(1-.35*u*u)*min(.76*gap,.019+.024*s.tongue)
      z+=.032*s.tongue
      strength*=visible*(.52+s.tongue)*(.39+.61*v)
     }
    }
   }else{
    const lower=soft((-.39-oy)/.25),weight=jaw+(s.hinge-jaw)*lower
    x+=shear*lip
    y+=pts[i+11]*.018*browSide*sideX
    if(abs(oy+.093)<.44){
     const malar=bell((abs(ox)-.347)*6)*bell((oy+.093)*8)
     y+=malar*(.019*s.cheek+.012*grin+.015*s.cheek*(1-s.seal)+.006*s.skew*sideX)
     x+=sideX*malar*(.009*grin-.01*round)
     z+=malar*(.013+.021*capture)*s.cheek
    }
    y+=pts[i+11]*.016*s.curiosity*sideX+pts[i+8]*weight+(pts[i+9]>.5?0:pts[i+9])*blink+pts[i+11]*(.004*listen+.029*raise*(1+.22*sideX)+.003*sin(.8*t+x)*motion)
    x+=x*lip*(.174*wide-.41*round-.05*jaw)
    z+=lip*(.041*round-.014*jaw)-.025*lower*s.hinge
    y+=.009*lip*round*(1-2*lower)+smile*(.014*s.cheek-.013*s.hinge)
    x+=smile*sideX*(.007*s.cheek-.005*s.hinge)
   }
  }
  z-=.48
  const ux=x+z*yaw,uy=-y+z*tilt,zoom=scale/(1-.095*z)
  let X=(ux*1.067-uy*roll)*zoom-scale*.033,Y=(uy+ux*roll)*zoom+cy
  const scatter=pts[i+7]+(eye?0:loss*pts[i+14]**2*32)
  const flow=sin(y*10+x*4+.89*t)+.48*sin(y*18-x*6-.66*t)
  const response=amp*exp(-abs(pts[i+15])*2.8),beat=sin(18*pts[i+15]-7*t)*response
  X+=motion*(scatter*sin(phase+.51*t)+fade*(16*flow+Math.sign(x)*scatter))
  Y+=motion*(scatter*cos(phase+.57*t)+fade*15*sin(.82*t+x*6-y*3)+(1+3*fade)*(.68*flash+.62*beat))
  if(!eye){
   strength*=1+(.096+.21*soft((abs(x)-.26)/.25))*sin(.96*t+x*8+y*3.3+.72*flow)
   if(s.talk>.002){
    const dx=X+scale*(.033-.27*yaw),dy=Y-cy-scale*(.517+.038*jaw)
    const push=echoAt(grid,dx,dy,1)*(.006+.008*fade)
    X+=dx*push;Y+=dy*push
    strength*=1+.285*echoAt(grid,dx,dy,0)*soft((pts[i+15]-.13)/.32)
   }
  }
  if(press>.001){
   const dx=X-tx,dy=Y-ty,force=press*exp(-.000031*(dx*dx+dy*dy))
   X+=force*(.27*dx-.34*dy);Y+=force*(.27*dy+.34*dx)
  }
  const seed=pts[i+14],noise=pts[i+6],ox=pts[i],oy=pts[i+1]
  const peel=kind===0?(s.scatter||0)*soft((abs(ox)+.41*abs(oy+.06)-.08)/.41):0
  const detach=soft((peel*(1.52-.92*seed)-.03)/.75)
  let blend=max(detach,soft(silence*1.68-.55*seed-.1+.28*fade))
  if(kind===0&&abs(ox)>.18&&seed>.6){
   const cycle=.5+.5*sin(t*(.77+.24*noise)+phase+3*oy)
   const loose=soft((abs(ox)-.18)/.35)*soft((cycle-.86)/.14)*soft((seed-.6)/.38)*min(motion,1)
   blend=max(blend,loose)
  }
  if(blend>.0001){
   const side=Math.sign(x)
   const lane=oy>.24?(noise<.5?2:3):oy>.015?(side<0?5:6):oy>-.35?(side<0?9:10):oy>-.565?(noise<.5?11:12):(noise<.5?13:14)
   let u=lane===5||lane===9?.74+ox*.69:lane===6||lane===10?.19+ox*.72:.5+.40*ox
   u=min(.92,max(.08,u+.12*sin(t*.43+phase)+.16*(seed-.5)+.07*side*blend))
   const a=(lane*N+((u*(N-1))|0))*4,b=a+N*count*8
   const l=(u*(N-1))%1,k=1-l
   const wave=(10+28*noise)*sin(phase+u*11+.78*t)
   const dx=detach*side*(74+85*noise)+grid[a]*k+grid[a+4]*l+wave*(grid[b]*k+grid[b+4]*l)-X
   const dy=detach*(72*sin(phase+.7*t)-55)+grid[a+1]*k+grid[a+5]*l+wave*(grid[b+1]*k+grid[b+5]*l)-Y
   const arc=blend*(1-blend)*(.78*sin(phase)+.34*side)
   X+=blend*dx-arc*dy;Y+=blend*dy+arc*dx
   strength*=1+blend*(-.88+.39*detach+.17*clamp(grid[a+3]*k+grid[a+7]*l))
   if(eye)strength*=1-soft(silence/.36)
  }
  const h=pts[i+5],tint=soft((h-.21)/.79),white=.87*soft((h-.57)/.47)
  let r=.24-.12*tint,g=.14+.48*tint,b=.94+.06*tint
  if(theme===1){r=.49+.51*tint;g=.12+.36*tint;b=.98-.43*tint}
  if(theme===2){r=.04+.22*tint;g=.61+.39*tint;b=.74+.08*tint}
  r+=(.91-r)*white;g+=(.964-g)*white;b+=(1-b)*white
  if(kind>=6&&kind!==8){r+=((theme===2?.43:.73)-r)*.41;g+=((theme===2?1:.49)-g)*.41;b+=(1-b)*.41}
  const size=.86+.33*pts[i+6]
  const ink=strength*exposure*size*size*(eye?.79:kind>=6?.77:1)*(1+motion*(.106*flash+.14*sin(phase+t*1.48))+.19*beat+.33*response)
  plot(X+(s.pan||0)*(1+1.36*z),Y,r*ink,g*ink,b*ink)
 }
}
