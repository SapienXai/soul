// Position in reference pixels, y down. Camera rotates around the neck,
// with controlled peripheral stretch outside the face on tall screens.
const common=`#version 300 es
precision highp float;
layout(location=0) in vec4 a;
layout(location=1) in vec4 b;
layout(location=2) in vec4 c;
layout(location=3) in vec4 d;
uniform vec4 viewport,pose,breath,look,eyes,lips,speech,smile,light,flow,pointer,muscle,inertia,emotion,expression,respiration,trail;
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
 // At full closure both margins touch along the same shallow arc.
 float meet=.818-.046*cheek+.017*side*smile.z-.19*joy-.092*pride;
 float lidRadius=sin(3.14159*layer);
 p.y+=(meet-layer)*shut*h*b.w;
 p.z+=b.w*lidRadius*(1.-shut)*h*.076;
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
 float lower=sat(d.x),r=(a.x-482.)/148.,radius=abs(r);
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
 float height=lips.x*(93.+21.*lips.y-11.*lips.z);
 float lipRoll=core*expression.w;
 p.y+=lipRoll*(1.-lower)*d.y*1.3*smoothstep(.015,.14,lips.x);
 float oval=exp(-7.9*r*r*r*r)*(1.+.81*r*r)*(1.-.95*smoothstep(.58,.85,radius));
 float shape=mix((1.+.22*r*r)*(1.-.42*smoothstep(.65,1.,radius)),oval,1.-(1.-lips.y)*(1.-.59*lips.y));
 float gap=d.y*height*shape*(1.+.19*r*smile.z+.065*muscle.z);
 float cusp=bell((radius-.29)/.23);
 float lift=height*(.182+.067*speech.x+.033*cusp+.163*lips.y)+5.8*lips.z-3.2*lips.y+1.9*cusp*lips.z;
 float roundness=lips.y*d.y;
 gap+=roundness*7.*smoothstep(.0,.24,lips.x)*shape;
 float liftY=d.y*lift*shape;
 p.y+=lower*gap-liftY;
 p.y+=d.z*breath.w*56.-d.w*2.*smile.x;
 p.y+=c.z*(1.6*lips.y+1.5*inertia.w)-core*lips.y*bell(r*3.)*d.y*3.4;
 float compression=inertia.w*6.3+muscle.w*8.8+thought*2.4;
 float upperBand=smoothstep(-.73,-.17,d.x)*(1.-smoothstep(-.17,0.,d.x));
 float lowerBand=smoothstep(1.,1.14,d.x)*(1.-smoothstep(1.14,1.55,d.x));
 p.y+=core*(upperBand*.61-lowerBand)*compression;
 p.z+=c.z*(22.*lips.y-6.*lips.z)-d.z*breath.w*18.-lowerBand*muscle.w*core*9.;
 p.x+=d.z*(3.8*smile.z-3.6*pose.x)*breath.w;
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
    cheekPull*(.048*c.y-.052*fold)+flare*.055*ala+neck*(.028*respiration.y-.016*speech.y),
    core*(lowerBand+.33*upperBand),meet);
 gl_Position=vec4(project(p,edge,0.),0.,1.);
 uv=vec4(a.xy,b.z,d.x);
 eye=vec4(b.x,b.y,shut,h);
 oral=vec4(p.x-482.-shift*.63,gap,p.y-951.,lower);
 float sideFade=smoothstep(325.,465.,abs(a.x-470.5))*smoothstep(980.,1750.,viewport.x);
 glow=vec3(a.w,max(edge,sideFade),c.y);
}
`
export const skinFS=`#version 300 es
precision highp float;
uniform sampler2D photo;
uniform vec4 look,eyes,lips,speech,smile,light,flow,pose,muscle,inertia,emotion,expression,respiration,trail;
in vec4 uv;
in vec4 eye;
in vec4 oral;
in vec3 glow;
in vec4 contour;
out vec4 result;
float sat(float v){return clamp(v,0.,1.);}
float bell(float x){return exp(-x*x);}
vec3 mouth(){
 float ax=abs(oral.x),x=oral.x*.01,y=oral.y*oral.w;
 float bottom=oral.y-y;
 float back=1.-smoothstep(42.,129.,ax);
 // Tongue rises towards the palate on lingual sounds. Keep the texture
 // and its shadow attached to the lower jaw as it descends.
 float tip=bottom-oral.y*(.348+.38*speech.y)+.0021*ax*ax;
 float roll=1.-smoothstep(-6.,12.,tip);
 float center=bell(x*7.5);
 vec3 wall=mix(vec3(.135,.032,.051),vec3(.25,.057,.076),smoothstep(.48,1.,oral.w));
 vec3 tongue=vec3(.476,.186,.207)*(.84+.18*bell((tip+9.)*.072)-.14*center);
 tongue+=vec3(.096,.057,.049)*bell((tip+9.+1.8*sin(x*6.))*.25)*bell((ax-23.)*.035);
 vec3 tissue=mix(wall,tongue,roll*back);
 // Vary the incisal line and individual widths. A soft meniscus picks
 // up the same key light as the lips, and occlusion grows at the corners.
 float local=abs(oral.x+1.6-12.*pose.x);
 float dental=local<32.?local/32.:local<60.?1.+(local-32.)/28.:2.+(local-60.)/22.;
 float k=abs(fract(dental)-.5)*2.;
 float notch=pow(k,5.)*(1.52+.46*smoothstep(.5,2.,dental));
 float incisor=mix(1.,-1.55,smoothstep(.75,1.2,dental))+.43*sin(x*9.);
 float line=2.3+speech.z*7.4+lips.z*1.3-lips.y*9.8-.00095*ax*ax+incisor-1.8*emotion.w;
 float dy=line-oral.z-notch;
 float upper=smoothstep(-1.,1.,dy)*(1.-smoothstep(77.,110.,ax))*(1.-.97*smoothstep(.5,.92,lips.y));
 float shadow=.2*smoothstep(3.,18.,dy)+.099*k*k*k+.075*k*k+.041*smoothstep(27.,85.,ax);
 shadow+=.08*(1.-smoothstep(1.,11.,y));
 vec3 tooth=vec3(.962,.904,.849)*(.903-.24*x*x-shadow-.036*sin(1.9*dental));
 tooth+=vec3(.08,.074,.07)*bell((dy-2.)*.43)*(.58+.42*back);
 tooth+=vec3(.035,.035,.036)*bell((k-.25)*5.)*bell((dy-4.)*.24);
 float lowerEdge=4.5*speech.z+2.*lips.z-.0011*ax*ax-4.*speech.y-2.*lips.y;
 float low=smoothstep(-1.,2.,lowerEdge-bottom)*smoothstep(9.,26.,oral.y);
 tissue=mix(tissue,vec3(.68,.58,.54)*(.72-.19*k*k),low*back);
 tissue=mix(tissue,tooth,upper);
 float shade=(.43+.57*smoothstep(0.,10.,y))*(.53+.47*smoothstep(0.,7.,bottom));
 vec3 innerLip=vec3(.227,.071,.096)*(.64+.36*back);
 float rim=(1.-smoothstep(.0,4.2,min(y,bottom)))*.61;
 return mix(tissue*shade*(.68+.32*back),innerLip,rim);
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
  vec2 center=vec2(side<0.?298.:651.,side<0.?571.:570.);
  vec2 delta=vec2(q.x,y)-center;
  float mask=(1.-smoothstep(38.,71.,length(delta)))*smoothstep(14.,42.,eye.w);
  iris=delta-look.xy*mask;
  float pupil=1.-eyes.w*(1.-smoothstep(9.,31.,length(iris)));
  q=center+iris*pupil;
  q.y=clamp(q.y,eye.x+.45,eye.y-.45);
 }
 vec3 col=texture(photo,q/vec2(941.,1672.)).rgb;
 if(inner)col=mouth();
 if(ball){
  float dist=length(iris);
  float sparkle=1.-smoothstep(.2,.87,shut);
  float irisRim=bell((dist-24.)*.105);
  float sheen=irisRim*sat(.44+.033*iris.y)*sparkle;
  col+=sheen*vec3(.026,.078,.082)*(1.+.16*sin(flow.x*.95)+.28*inertia.z);
  vec2 fleck=iris-vec2(-12.-look.x*.46+pose.x*22.,-4.-look.y*.48+pose.y*13.);
  float dew=exp(-dot(fleck,fleck)*.15);
  float glowDot=exp(-dot(fleck,fleck)*.017);
  col+=vec3(.52,.89,1.)*sparkle*(.064*glowDot+dew*.7);
  vec2 reflection=iris-vec2(10.5+5.*trail.x,7.-pose.y*18.);
  float glimmer=exp(-dot(reflection,reflection)*.26);
  col+=vec3(.47,.82,.99)*sparkle*glimmer*(.17+.23*respiration.z);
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
 float pulse=light.z*.39+light.w*.18+flow.z*.09;
 col+=rim*(.25+col.b)*tint*(.038+.16*pulse+.035*sin(q.y*.01+flow.x));
 col+=glow.z*tint*(pulse*.058);
 col*=1.+contour.x+contour.y;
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
