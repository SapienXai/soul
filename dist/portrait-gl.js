// Position in reference pixels, y down. Camera rotates around the neck,
// with controlled peripheral stretch outside the face on tall screens.
const common=`#version 300 es
precision highp float;
layout(location=0) in vec4 a;
layout(location=1) in vec4 b;
layout(location=2) in vec4 c;
layout(location=3) in vec4 d;
uniform vec4 viewport,pose,breath,look,eyes,lips,speech,smile,light,flow,pointer,muscle,inertia,emotion,expression,respiration,trail,vital,hand,focusRig,elastic,radiant,sceneLight;
float sat(float v){return clamp(v,0.,1.);}
mat2 rotation(float x){float y=cos(x),z=sin(x);return mat2(y,z,-z,y);}
vec2 project(vec3 v,float edge,float strand){
 vec2 base=v.xy-vec2(470.5,705.);
 vec3 p=vec3(base,v.z-93.);
 p.xz=rotation(-pose.x)*p.xz;
 p.yz=rotation(-pose.y)*p.yz;
 p.xy=rotation(pose.z)*p.xy;
 float scale=1./(1.-(p.z-v.z+93.)*.00048);
 vec2 q=p.xy*scale*(1.+pose.w)+breath.xy;
 // A translating viewpoint moves the nose, temples and hair by
 // different amounts. Anchor the middle plane at the eye sockets.
 q+=sceneLight.xy*vec2(29.,21.)*clamp((p.z-78.)/195.,-1.3,1.2);
 vec2 xy=mix(q,base,smoothstep(.0,1.,edge)*.90);
 // Contain the face on small phones. Only the peripheral currents stretch.
 vec2 pad=max(vec2(0),viewport.xy*.5-vec2(437.,780.));
 float offset=mix(min(pad.x,194.),pad.x,strand);
 float arc=smoothstep(355.,472.,abs(base.x))*sat(pad.x*.004);
 xy.y+=arc*(1.-strand)*(.19*base.y+54.*sin(3.75+base.y*.008+flow.x*.33));
 xy.x+=sign(base.x)*offset*pow(smoothstep(340.,472.,abs(base.x)),1.6);
 xy.y+=strand*sat(pad.x*.003)*smoothstep(350.,585.,abs(base.x))*sin(.007*base.y+flow.x*.38)*175.;
 xy.y+=sign(base.y)*pad.y*pow(smoothstep(.64,1.,abs(base.y)/(base.y<0.?705.:967.)),1.3)*(base.y<0.?.91:1.22);
 return vec2(2.,-2.)*(xy+vec2(0.,viewport.y*viewport.z))/viewport.xy;
}
vec2 wind(vec2 p,float time){
 vec2 q=p*.009;
 return vec2(6.1*sin(time*.72+q.y*.73+sin(q.x)) + 4.*cos(time*.56+q.x+q.y*.26),
  7.3*cos(q.x*.68-time*.61+sin(q.y*.58))+4.6*sin(q.y+time*.82));
}
vec2 touch(vec2 p){
 vec2 diff=p-pointer.xy;
 float fall=pointer.z*exp(-dot(diff,diff)*.000012);
 return vec2(diff.y,-diff.x)*fall;
}
`
export const skinVS=common+`
out vec4 uv;
out vec4 eye;
out vec4 oral;
out vec3 glow;
out vec4 contour;
float bell(float x){return exp(-x*x);}
void main(){
 vec3 p=a.xyz;
 float side=p.x<476.?-1.:1.;
 float edge=smoothstep(.83,1.,max(abs(p.x-470.5)/470.,abs(p.y-836.)/836.));
 float movable=a.w*(1.-edge);
 float dx=p.x-478.,ax=abs(dx),y=p.y;
 float cheek=mix(muscle.x,muscle.y,smoothstep(-60.,60.,dx));
 float blink=sat(eyes.x+eyes.y*side);
 float joy=emotion.y,thought=emotion.z,shock=emotion.w;
 float grief=expression.x,pride=expression.y;
 float squint=eyes.z+.038*cheek+side*(.041*thought-.051*emotion.x+.033*pride);
 float shut=clamp(blink+(1.-blink)*squint,-.195,1.);
 float h=b.y-b.x,layer=sat(b.z);
 float cx=side<0.?297.:645.;

 // The globe and both lids share a center. The upper lid slides along
 // the sphere, with a small leading arc above the iris during a blink.
 float centerY=side<0.?574.:575.;
 // At full closure both margins touch along the same shallow arc.
 float meet=.841-.037*cheek+.016*side*smile.z-.096*joy-.061*pride;
 float aim=look.y*.18*(1.-blink)*b.w*smoothstep(0.,28.,h);
 float lidRadius=sin(3.14159*layer);
 p.y+=(meet-layer)*shut*h*b.w;
 float track=(1.-blink)*b.w*smoothstep(4.,33.,h);
 float lidLift=mix(2.42,.83,layer)*focusRig.y-2.05*focusRig.z*layer;
 aim+=track*(lidLift+.52*side*look.x*.066*(1.-layer));
 p.y+=aim;
 float cap=sqrt(max(.0,10404.-(a.x-cx)*(a.x-cx)-(p.y-centerY)*(p.y-centerY)));
 float baseCap=sqrt(max(.0,10404.-(a.x-cx)*(a.x-cx)-(a.y-centerY)*(a.y-centerY)));
 p.z+=b.w*(cap-baseCap)*smoothstep(0.,24.,h);
 p.z+=b.w*lidRadius*(1.-shut)*h*.081;
 float squeeze=bell((ax-231.)/85.)*bell((y-609.)/57.);
 p.y-=squeeze*(3.7*joy+2.1*cheek+1.4*smile.y)*(1.-blink);
 p.x-=side*squeeze*2.3*joy;
 float brow=c.x*(1.-.38*shut);
 float innerBrow=bell((ax-114.)/72.)*bell((y-499.)/45.);
 p.y-=brow*(18.*look.z+side*12.*look.w)+innerBrow*(look.z*4.+inertia.z*4.5);
 float tail=bell((ax-235.)/78.)*brow;
 p.y+=tail*(7.*grief+3.*pride-4.*shock);
 p.y+=innerBrow*(7.2*thought-25.*grief-5.*shock+3.2*pride);
 p.x+=side*(brow*(3.1*look.z-1.5*eyes.z)-innerBrow*(6.5*thought+3.2*grief));
 // The lower lid rises with a genuine smile, independent of blinking.
 p.y-=bell((y-621.)/33.)*bell((ax-173.)/81.)*(4.5*joy+2.1*pride)*(1.-blink);
 // The cheeks lift the lower lid and the sides of the nose. Motion near
 // the philtrum is distributed over the upper lip and nasolabial fold.
 float flare=bell((ax-65.)/32.)*bell((y-817.)/29.);
 float ala=smile.w*.72+cheek*.64+lips.x*.24+.32*respiration.x;
 float nostril=bell((ax-44.)/26.)*bell((y-808.)/24.);
 p.x+=side*nostril*respiration.x*1.8;
 p.y-=nostril*respiration.x*1.2;
 float fold=bell((ax-99.-.51*(y-857.))/44.)*bell((y-869.)/87.);
 float cheekPull=cheek+.24*lips.z-.12*lips.y;
 p.y-=c.y*(11.*cheekPull+4.*smile.y)+fold*cheekPull*6.+flare*ala*3.2;
 p.x+=side*(c.y*cheekPull*6.+flare*ala*3.4+fold*3.8*cheekPull);
 p.z+=c.y*cheekPull*10.+flare*2.5*ala;
 // Alar expansion leads the upper cheek and the lateral face.
 // Move both lip margins together to preserve contact on a consonant.
 float lung=clamp(vital.x,-1.,1.);
 float cheekPad=c.y*(1.-.7*b.w);
 p.x+=side*(1.8*nostril*breath.z+2.6*lung*cheekPad);
 p.y-=1.4*lung*cheekPad+.88*breath.z*flare;
 p.z+=lung*(5.7*cheekPad+2.4*flare+1.3*c.z);
 p.y+=c.z*(.91*vital.y-.86*lung)*(1.-lips.x);
 p.z+=1.26*cheekPad*vital.z;
 float zygoma=mix(elastic.x,elastic.y,smoothstep(-88.,88.,dx));
 p.y-=c.y*zygoma*3.7+fold*zygoma*1.6;
 p.x+=side*(c.y*1.65+c.w*2.8)*zygoma;
 p.z+=zygoma*(c.y*5.1-fold*2.65);
 p.y-=c.w*zygoma*4.2;
 float lower=sat(d.x),r=(a.x-479.)/144.,radius=abs(r);
 float core=bell((a.x-482.)/89.);
 float width=22.*lips.z-46.*lips.y+10.*smile.y-4.*lips.x;
 float shift=350.*speech.w+smile.z*(3.+5.*lips.x);
 p.x+=c.z*(width*r+shift);
 p.x+=c.w*(side*(7.*lips.z-11.*lips.y+6.*smile.y)+4.5*smile.z);
 float stretch=smile.y*.75+cheek*.34+lips.z*.23;
 float cornerWeight=(1.-.6*lips.y)*(1.-.31*lips.x);
 // A downturned mouth pulls out toward the cheek, past the lip seam.
 float turn=bell((abs(a.x-482.)-165.)/86.)*bell((y-939.)/81.);
 p.y+=cornerWeight*(turn*20.*grief+c.w*(-10.8*joy+3.8*thought-7.2*side*pride));
 p.x+=cornerWeight*c.w*side*(5.2*joy-4.*grief);
 p.y-=d.w*(5.5*grief+3.3*thought);
 p.y+=c.w*(7.*lips.x-15.*stretch+7.*lips.y+12.*side*smile.z);
 // Lip arcs differ for spread, open and pursed phonemes. Lateral
 // asymmetry only develops after the lips have actually separated.
 // Lip funnel, corner pull and jaw opening are separate blend shapes.
 float height=lips.x*(85.+24.*lips.y-9.*lips.z);
 float chinLift=d.w*(muscle.w*.82+inertia.w*.52);
 p.y-=chinLift*5.3;
 p.z+=chinLift*5.1;
 float cupid=bell((radius-.22)/.18);
 p.y-=cupid*bell((y-915.)/27.)*(2.1*lips.z+3.2*lips.y);
 float lipRoll=core*expression.w;
 p.y+=lipRoll*(1.-lower)*d.y*1.3*smoothstep(.015,.14,lips.x);
 float oval=exp(-7.9*r*r*r*r)*(1.+.81*r*r)*(1.-.95*smoothstep(.58,.85,radius));
 float shape=mix((1.+.22*r*r)*(1.-.42*smoothstep(.65,1.,radius)),oval,1.-(1.-lips.y)*(1.-.59*lips.y));
 // The inner lower lip follows a soft bowl as the mandible drops,
 // while the cupid's bow belongs only to the upper vermilion.
 float soften=smoothstep(.1,.57,lips.x);
 float seamOffset=951.-a.y;
 float bowl=(seamOffset+.00038*(a.x-479.)*(a.x-479.))*bell((a.y-951.)/19.);
 float gap=d.y*height*shape*(1.+.19*r*smile.z+.065*muscle.z);
 float cusp=bell((radius-.29)/.23);
 float lift=height*(.182+.067*speech.x+.033*cusp+.163*lips.y)+5.8*lips.z-3.2*lips.y+1.9*cusp*lips.z;
 float roundness=lips.y*d.y;
 gap+=roundness*7.*smoothstep(.0,.24,lips.x)*shape;
 float liftY=d.y*lift*shape;
 float smoothLip=d.y*lower*soften*core*(.74*bowl*bell((d.x-1.)*4.)+2.*bell(r*2.9));
 p.y+=lower*gap-liftY+smoothLip;
 float arc=d.z*breath.w;
 p.z-=arc*(8.+.033*max(0.,y-980.));
 p.y+=arc*4.3;
 p.x+=arc*(speech.w*144.+smile.z*2.2);
 p.y+=d.z*breath.w*56.-d.w*2.*smile.x;
 p.y+=c.z*(1.6*lips.y+1.5*inertia.w)-core*lips.y*bell(r*3.)*d.y*3.4;
 float compression=inertia.w*6.3+muscle.w*8.8+thought*2.4;
 float upperBand=smoothstep(-.73,-.17,d.x)*(1.-smoothstep(-.17,0.,d.x));
 float lowerBand=smoothstep(1.,1.14,d.x)*(1.-smoothstep(1.14,1.55,d.x));
 p.y+=core*(upperBand*.61-lowerBand)*compression;
 p.z+=c.z*(22.*lips.y-6.*lips.z)-d.z*breath.w*18.-lowerBand*muscle.w*core*9.;
 p.x+=d.z*(3.8*smile.z-3.6*pose.x)*breath.w;
 // Secondary motion is zero at both inner lip margins. Move the
 // chin and masseter together under the skin, with a softer lip edge.
 float lipBody=core*(lowerBand-.46*upperBand);
 p.y+=elastic.w*lipBody*6.7+elastic.z*(d.z*6.5+d.w*2.2);
 p.z+=elastic.w*core*(lowerBand+upperBand)*8.3-elastic.z*d.z*4.5;
 p.x-=side*elastic.z*d.z*2.4;
 vec2 lag=mix(trail.xy,trail.zw,smoothstep(485.,1310.,a.y));
 p.xy+=movable*lag*vec2(21.,16.)*smoothstep(248.,446.,ax);
 p.xy+=movable*(wind(p.xy,flow.x)*(1.+.58*flow.z)+.19*touch(p.xy)-vec2(10.,8.)*inertia.xy);
 p.y+=breath.z*smoothstep(1040.,1410.,a.y)*(1.-edge)*11.;
 float neck=bell((y-1278.)/164.)*bell(dx/183.);
 float swallow=neck*bell(dx/61.);
 p.y-=neck*(4.8*respiration.y+3.4*breath.w)+swallow*2.7*speech.y;
 p.z+=neck*(6.*respiration.y+2.2*breath.w);
 p.x+=neck*side*respiration.y*2.4;
 // Dynamic shading is tied to the same muscle masks as the geometry.
 float noseGradient=dx*.012*bell(dx/72.)*bell((y-734.)/134.);
 float lateral=dx/445.+noseGradient*1.7+side*c.y*.18;
 float vertical=(y-671.)/518.+.7*bell(dx/81.)*bell((y-816.)/46.);
 float falloff=1.-a.w;
 contour=vec4((lateral*pose.x*.81+vertical*pose.y*.35)*falloff,
    zygoma*(.046*c.y-.062*fold)+cheekPull*(.068*c.y-.079*fold)+.031*squeeze*(joy+cheek)+flare*.055*ala+neck*(.028*respiration.y-.016*speech.y),
    core*(lowerBand+.33*upperBand),meet);
 gl_Position=vec4(project(p,edge,0.),0.,1.);
 uv=vec4(a.xy,b.z,d.x);
 eye=vec4(b.x+aim,b.y+aim,shut,h);
 oral=vec4(p.x-479.-shift*.37,gap+smoothLip,p.y-951.,lower);
 float sideFade=smoothstep(325.,465.,abs(a.x-470.5))*smoothstep(980.,1750.,viewport.x);
 glow=vec3(a.w,max(edge,sideFade),c.y);
}
`
export const skinFS=`#version 300 es
precision highp float;
uniform sampler2D photo;
uniform vec4 look,eyes,lips,speech,smile,light,flow,pose,muscle,inertia,emotion,expression,respiration,trail,vital,hand,focusRig,elastic,radiant,sceneLight;
in vec4 uv;
in vec4 eye;
in vec4 oral;
in vec3 glow;
in vec4 contour;
out vec4 result;
float sat(float v){return clamp(v,0.,1.);}
float bell(float x){return exp(-x*x);}
// Analytic enamel surfaces. Each crown has its own width and curvature,
// with the front row on a parabolic arch set back from the lips. Return
// the lit surface and its coverage at a point inside the opening.
vec4 arch(vec2 uvp,float lower,float depth){
 float x=uvp.x+1.35+depth*pose.x;
 float side=sign(x);
 float ax=abs(x)*(1.055+.19*lower);
 float idx=ax<35.?0.:(ax<63.?1.:(ax<86.?2.:3.));
 float center=idx<.5?17.5:(idx<1.5?49.:(idx<2.5?74.5:96.));
 float halfW=idx<.5?17.5:(idx<1.5?14.:(idx<2.5?11.5:10.));
 float u=clamp((ax-center)/(halfW+.18),-1.,1.);
 float zArch=.0031*ax*ax;
 float incisor=idx<.5?.52:(idx<1.5?-1.65:-.46);
 float notch=(2.6+.35*idx)*pow(abs(u),4.)+abs(u)*.57;
 float y=uvp.y+pose.y*(depth+zArch);
 float edge=incisor-.00062*ax*ax+.47*side+side*u*.37-notch;
 float dist=edge-y;
 float cover=(1.-.23*smoothstep(.87,1.,abs(u)))*smoothstep(-1.5,1.5,dist)*(1.-smoothstep(84.,105.,ax));
 float v=clamp((dist-10.)/22.,-1.,1.);
 // The shading normal is relative to each individual tooth. Weight
 // the narrower side teeth toward the back of the mouth.
 vec3 normal=normalize(vec3(side*(.53*u+.004*ax),-.29*v,sqrt(max(.09,1.-.72*u*u-.4*v*v))));
 vec3 key=normalize(vec3(-.24,-.48,.89));
 float diffuse=.5+.41*max(.0,dot(key,normal));
 float spec=pow(max(.0,dot(normal,normalize(key+vec3(0,0,1)))),18.);
 float occlusion=(1.-.11*pow(abs(u),3.))*(1.-.37*smoothstep(1.,20.,dist));
 vec3 enamel=mix(vec3(.866,.793,.738),vec3(.86,.82,.80),.47*smoothstep(6.,10.,10.-dist));
 enamel*=diffuse*occlusion*(1.-.48*smoothstep(23.,101.,ax))*(1.-.33*lower);
 enamel+=vec3(.087,.080,.07)*spec+.028*bell((dist-2.5)*.48);
 return vec4(enamel,cover);
}
vec3 mouth(){
 float ax=abs(oral.x);
 float fromTop=oral.y*oral.w,bottom=oral.y-fromTop;
 float back=1.-smoothstep(48.,130.,ax);
 float open=smoothstep(3.,30.,oral.y);
 float marker=2.1+speech.z*6.1+lips.z*1.55-lips.y*9.4-1.9*emotion.w;
 vec4 upper=arch(vec2(oral.x,oral.z-marker),0.,17.);
 vec4 low=arch(vec2(oral.x-2.5,bottom-7.2*speech.z-3.6*lips.z+5.3*speech.y+3.*lips.y+3.*lips.x),1.,22.);
 float tooth=upper.a*(1.-.98*smoothstep(.47,.93,lips.y))*smoothstep(.75,7.,oral.y);
 float tip=bottom-oral.y*(.37+.39*speech.y)+.0026*ax*ax;
 float toward=1.-smoothstep(-5.,10.,tip);
 float ridge=bell((ax-26.)*.031)*bell((tip+10.)*.065);
 vec3 tongue=vec3(.411,.157,.188)*(.92+.23*ridge-.11*bell(oral.x*.08));
 tongue+=vec3(.057,.037,.037)*bell((tip+9.+1.5*sin(.06*oral.x))*.27)*ridge;
 vec3 wall=mix(vec3(.112,.031,.053),vec3(.24,.065,.079),smoothstep(.52,.98,oral.w));
 vec3 tissue=mix(wall,tongue,toward*back);
 tissue=mix(tissue,low.rgb,low.a*back*open*.68*smoothstep(.37,.84,speech.z));
 tissue=mix(tissue,upper.rgb,tooth);
 float shade=(.45+.55*smoothstep(0.,10.,fromTop))*(.52+.48*smoothstep(0.,8.,bottom));
 vec3 wet=mix(vec3(.165,.052,.067),vec3(.285,.092,.112),oral.w)*(.64+.36*back);
 float rim=1.-smoothstep(0.,4.7,min(fromTop,bottom));
 return mix(tissue*shade*(.66+.34*back),wet,.68*rim);
}
// Resolve a ray against each eye in portrait space. Rotate its local
// normal into iris space, with an independently aimed visual axis.
vec2 globe(vec2 d,float side){
 vec3 n=normalize(vec3(d,sqrt(max(1.,10404.-dot(d,d)))));
 vec2 axis=look.xy+vec2(-side*(.48+2.28*focusRig.x),0.);
 vec3 aim=normalize(vec3(axis,sqrt(max(1.,10404.-dot(axis,axis)))));
 vec3 u=normalize(cross(vec3(0.,1.,0.),aim));
 vec3 v=cross(aim,u);
 return vec2(dot(n,u),dot(n,v))*102.;
}
// The corneal dome is smaller and steeper than the underlying globe.
 // Reflect the moving key into the viewer and soften it near the lashes.
 vec2 cornealReflection(vec2 iris,float side){
  vec2 local=iris+look.xy*.51-pose.xy*vec2(18.,13.);
  local.x-=side*focusRig.x*1.26;
  float z=sqrt(max(1.,5184.-dot(local,local)));
  vec3 normal=normalize(vec3(local,z));
  vec3 view=normalize(vec3(sceneLight.xy*.19,1.));
  vec3 ray=reflect(-view,normal);
  vec3 lamp=normalize(vec3(.18-.035*side+.19*sceneLight.z,-.20-.053*sceneLight.w,1.));
  return (ray-lamp).xy*36.;
 }
void main(){
 vec2 q=uv.xy;
 float side=q.x<476.?-1.:1.;
 bool ball=uv.z>=0.&&uv.z<=1.&&eye.w>1.;
 bool inner=uv.w>0.&&uv.w<1.;
 float shut=eye.z;
 vec2 iris=vec2(0);
 if(ball){
  float y=eye.x+eye.w*(uv.z*(1.-shut)+contour.w*shut);
  vec2 center=vec2(side<0.?297.:645.,side<0.?574.:575.);
  vec2 delta=vec2(q.x,y)-center;
  float mask=(1.-smoothstep(37.,75.,length(delta)))*smoothstep(12.,36.,eye.w);
  iris=mix(delta,globe(delta,side),mask);
  float pupil=1.-clamp(eyes.w,-.12,.16)*(1.-smoothstep(10.,26.,length(iris)));
  q=center+iris*pupil;
  float lim=abs(q.x-center.x);
  float lo=center.y-11.5+.00385*lim*lim;
  float hi=center.y+26.-.0011*lim*lim;
  q.y=clamp(q.y,min(lo,hi),hi);
  q.y=mix(uv.y,q.y,smoothstep(.8,16.,eye.w));
 }
 vec3 col=texture(photo,q/vec2(941.,1672.)).rgb;
 if(inner)col=mouth();
 if(ball){
  float dist=length(iris);
  float limbus=1.-smoothstep(30.,36.,dist);
  // Rounded, warm sclera, softened behind the tear line.
  float shadow=1.-.32*exp(-5.2*uv.z)-.17*exp(-7.*(1.-uv.z));
  vec3 sclera=vec3(.68,.617,.60)*shadow*(1.-.41*smoothstep(31.,84.,dist));
  col=mix(col,sclera,(1.-limbus)*.42*smoothstep(12.,34.,eye.w));
  col*=1.-.085*bell((dist-32.)*.4);
  float sparkle=1.-smoothstep(.2,.87,shut);
  float irisRim=bell((dist-26.)*.11);
  float sheen=irisRim*sat(.44+.033*iris.y)*sparkle;
  col+=sheen*vec3(.026,.078,.082)*(1.+.16*sin(flow.x*.95)+.28*inertia.z);
  // A corneal reflection translates less than the iris underneath.
  vec2 fleck=cornealReflection(iris,side);
  sparkle*=smoothstep(.015,.19,uv.z)*(1.-smoothstep(.82,.994,uv.z));
  sparkle*=1.+.41*focusRig.w+.14*sceneLight.w;
  float crescent=bell((dist-21.)*.22)*sat(.34+.044*iris.y-.014*iris.x*sceneLight.z);
  col+=sparkle*crescent*vec3(.044,.092,.097);
  col*=1.-(.065+.033*focusRig.y)*bell((uv.z-.075)*6.8)*limbus;
  float caustic=exp(-dot(fleck*vec2(.86,1.3),fleck*vec2(.86,1.3))*.067);
  col+=sparkle*caustic*vec3(.23,.31,.35)*min(1.24,light.x);
  float dew=exp(-dot(fleck,fleck)*.15);
  float glowDot=exp(-dot(fleck,fleck)*.017);
  col+=vec3(.52,.89,1.)*sparkle*(.052*glowDot+dew*.32);
  vec2 reflection=fleck-vec2(5.7+3.*trail.x,11.7-pose.y*13.);
  float glimmer=exp(-dot(reflection,reflection)*.26);
  col+=vec3(.47,.82,.99)*sparkle*glimmer*(.17+.23*respiration.z);
  float lineShine=bell((iris.y-15.+.012*iris.x*iris.x)*.44)*bell(iris.x*.052);
  col+=vec3(.022,.059,.07)*lineShine*sparkle;
  float water=bell((uv.z-.94)*25.)*smoothstep(22.,43.,eye.w)*sparkle;
  col+=vec3(.056,.07,.092)*water;
  col*=1.-.28*shut-(.09+.36*shut)*exp(-uv.z*5.);
 }
 float rim=glow.x*(1.-glow.y);
 float key=light.x;
 float sideKey=clamp(.5+(uv.x-470.)*.0015,0.,1.);
 float follow=mix(-1.,1.,sideKey)*(.062*trail.z+.045*respiration.w);
 key+=rim*(.036*respiration.z+follow);
 vec3 cool=vec3(.12,.74,1.),violet=vec3(.57,.27,1.);
 if(light.y>.5){cool=vec3(.89,.27,.69);violet=vec3(1.,.53,.22);}
 if(light.y>1.5){cool=vec3(.15,.99,.77);violet=vec3(.1,.75,1.);}
 vec3 tint=mix(cool,violet,smoothstep(176.,750.,q.x));
 if(light.y>.5)col=mix(col,tint*max(max(col.r,col.g),col.b),glow.x*.73);
 // Act on the existing key and edge light, preserving skin detail.
 vec3 grade=vec3(.16,.058,-.061)*emotion.y+vec3(-.086,.027,.16)*expression.x
           +vec3(-.038,.064,.109)*emotion.x+vec3(.092,-.018,.096)*emotion.z
           +vec3(.12,.04,-.02)*expression.y;
 col*=1.+grade*(.56+.68*rim);
 key+=.068*emotion.w-.048*expression.x+.023*expression.y;
 float pulse=light.z*.39+light.w*.18+flow.z*.09;
 col+=rim*(.25+col.b)*tint*(.038+.16*pulse+.035*sin(q.y*.01+flow.x));
 col+=glow.z*tint*(pulse*.058);
 float crossLight=(2.*sideKey-1.)*sceneLight.z;
 float underLip=bell((q.y-1003.)/24.)*bell((q.x-479.)/117.);
 float noseShade=bell((q.y-820.)/27.)*bell((q.x-478.+sceneLight.z*17.)/70.);
 col*=1.+contour.x+contour.y+.14*crossLight
       -underLip*(.036+.093*lips.x+.037*elastic.z)-.061*noseShade;
 col+=glow.z*radiant.x*vec3(.084,.026,.008)*(1.+.35*crossLight);
 col+=rim*(.042*radiant.y+.03*abs(crossLight))*tint;

 float line=sin(q.x*.17+q.y*.11+flow.x*.69);
 float glint=contour.z*(.62+.38*line)*(.54+.37*lips.x+.23*lips.y);
 col+=glint*vec3(.068,.052,.053);
 // Soft roll-off on highlights at the peak of a note.
 col*=key;
 col-=max(col-.8,vec3(0.))*.26;
 float fade=smoothstep(.05,.98,glow.y);
 col=mix(col,vec3(.009,.019,.064),fade);
 col*=mix(1.,.72,smoothstep(1180.,1610.,uv.y));
 result=vec4(col,1.);
}
`
export const silkVS=common+`
out vec4 shade;
out float crossSection;
void main(){
 bool filament=d.x<0.;
 float time=flow.x,t=filament?c.x:fract(c.x+flow.y*c.w),u=1.-t;
 float depth=filament?-1.-d.x:d.x;
 crossSection=filament?sign(c.w):2.;
 vec2 p=u*u*u*a.xy+3.*u*u*t*a.zw+3.*u*t*t*b.xy+t*t*t*b.zw;
 float s=t*3.141593;
 float ribbon=sin(2.*s+time*.81+d.w)+.46*sin(5.*s-time*.65+d.w);
 float onset=flow.z;
 if(filament){
  vec2 tangent=normalize(u*u*(a.zw-a.xy)+2.*t*u*(b.xy-a.zw)+t*t*(b.zw-b.xy)+vec2(.0001));
  vec2 n=vec2(-tangent.y,tangent.x);
  float curve=sin(s*1.6+time*d.z+d.y)+.46*sin(3.3*s-time*.67+d.w);
  float sweep=(7.+depth*16.)*curve+onset*22.*sin(d.w+s+time);
  p+=n*(c.w+c.y+sin(s)*(c.z+sweep))+wind(p,time)*(1.16+depth);
 }else p+=c.yz+wind(p,time)*1.48+ribbon*vec2(9.,7.);
 float freeEnd=smoothstep(.0,.89,t);
 vec2 drift=mix(trail.xy,trail.zw,freeEnd);
 float root=smoothstep(.03,.41,t);
 p+=root*(.27+depth)*drift*vec2(29.,24.);
 p-=vec2(7.,6.)*inertia.xy*(.33+depth)*sin(s);
 p+=touch(p)*(.18+.59*depth);
 p+=sceneLight.xy*(depth-.78)*vec2(53.,38.);
 vec2 center=vec2(470.,660.);
 if(!filament)p+=onset*vec2(sin(d.z+time*.92),cos(d.z+time*.83))*(32.+75.*d.y*d.y);
 float orbit=length((p-center)/vec2(342.,472.));
 float fade=smoothstep(.84,1.075,orbit);
 float rare=filament?.2:d.y*d.y;
 float edge=smoothstep(.83,1.,max(abs(p.x-470.5)/470.,abs(p.y-836.)/836.));
 gl_Position=vec4(project(vec3(p,48.+218.*depth),edge,1.),0.,1.);
 float twinkle=pow(.5+.5*sin(d.z+time*(1.7+d.y*1.6)+t*24.),4.);
 float front=exp(-pow(abs(t-fract(.22*time+.071*d.y))*6.,2.));
 float bright=(.25+front*respiration.z*.72+twinkle*.8+light.z*.54+light.w*.32);
 float power=sin(s)*bright*light.x*fade*(1.16+onset*.78);
 vec3 color=mix(vec3(.15,.79,1.),vec3(.68,.4,1.),smoothstep(135.,820.,p.x));
 if(light.y>.5)color=mix(vec3(1.,.29,.62),vec3(1.,.69,.28),smoothstep(200.,810.,p.x));
 if(light.y>1.5)color=mix(vec3(.12,1.,.72),vec3(.18,.53,1.),smoothstep(200.,810.,p.x));
 float size=1.72+4.2*d.y+1.8*twinkle;
 size*=1.+smoothstep(960.,1650.,viewport.x)*1.1;
 if(depth>.969){size*=3.8;power*=.23;}
 if(filament){
  float spark=pow(.5+.5*cos(2.1*s-time*d.z*2.4+d.y),5.);
  float intensity=.14+front*respiration.z*.51+.65*spark+.27*onset+.14*light.z;
  power=fade*sin(s)*intensity*light.x*(abs(c.w)>2.?.104:.46);
  shade=vec4(mix(color,vec3(.91,.97,1.),.21*spark),power);
  gl_PointSize=1.;
  return;
 }
 gl_PointSize=clamp(viewport.w*size,1.,22.);
 shade=vec4(mix(color,vec3(.92,.97,1.),.39*rare),power*(.27+.61*d.y));
}
`
export const silkFS=`#version 300 es
precision mediump float;
in vec4 shade;
in highp float crossSection;
out vec4 result;
void main(){
 if(crossSection<1.5){
  float fall=max(0.,1.-abs(crossSection));
  result=vec4(shade.rgb*shade.a*fall*fall,1.);
  return;
 }
 vec2 p=gl_PointCoord*2.-1.;
 float r=dot(p,p);
 result=vec4(shade.rgb*shade.a*(exp(-r*11.)+.15*max(0.,1.-r)),1.);
}
`
