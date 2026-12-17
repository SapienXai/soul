import {cinemaGL} from './cinema.js'
import {wavesGL} from '../waves.js'
import {silkVS,silkFS} from '../portrait-gl.js'
export {atlasVS,atlasFS} from './geometry.js'
export {bloomVS} from '../morph-gl.js'
export {physicsFS} from './physics.js'
export const threadFS=silkFS
export const threadVS=silkVS.replace('out vec4 shade;', 'uniform vec4 morph,mind,tone,tide,cinema,motionStyle;out vec4 shade;')
.replace('float orbit=length',`
 // Momentum arrives at the ends of the hair later than the roots.
 float slack=sin(s)*(.33+.67*depth);
 float roll=sin(4.8*t+time*.69+depth*4.+.6*ribbon);
 float bend=sin(7.7*t-time*.57+depth*5.+.54*roll);
 p+=slack*vec2(17.*roll+9.*bend,13.*bend-8.*roll);
 p+=slack*vec2(24.*trail.z,28.*trail.w)*(1.+.42*mind.z);
 float release=smoothstep(.04,.9,tide.z);
 float a=(cinema.y-.396)*13.8-cinema.w*dot(p-vec2(470.,705.),vec2(.00395,.00172));
 float swing=cinema.z*exp(-.165*a*a);
 p+=swing*(cinema.w*vec2(65.*sin(a),43.*cos(a))+.127*(p-center)*cos(a));
 p+=tide.y*vec2(31.*sin(p.y*.008+time),26.*cos(p.x*.006+time));
 float pitch=(p.y-710.)*.005+time*.83+d.y*.12;
 p+=release*vec2(100.*sin(pitch),108.*cos(pitch*.93));
 float orbit=length`)
.replace('float size=1.72',`
 color=mix(color,mix(vec3(1.,.49,.11),vec3(.12,.9,.97),smoothstep(211.,744.,p.x)),morph.x*.9);
 color=mix(color,vec3(1.,.74,.46),tone.x*.34);
 color=mix(color,vec3(.23,.56,1.),.46*expression.x);
 color=mix(color,vec3(.67,1.,.99),.48*emotion.w);
 float threadWave=exp(-32.*pow(abs(roll+.18*bend),2.));
 color=mix(color,vec3(.82,.94,1.),.23*threadWave);
 if(motionStyle.x>.5)color*=1.+.21*radiant.y+.057*vital.x+.08*sceneLight.z*sign(p.x-470.);
 color*=(1.82+3.25*swing+1.18*threadWave+.68*tide.y+.25*tone.z+.48*mind.w*tone.y)*(1.-.75*release)*(1.-tone.w);
 float size=1.72`)

export const pointVS=`#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D atlas,field,history,rivers;
uniform vec4 viewport,flow,light,pointer,morph,cloud,mind,tone,breath,pose;
uniform vec4 emotion,expression,gesture,force,vital,hand,weave,radiant,focusRig,sceneLight,motionStyle;
out vec3 color;
out vec4 optics;
out vec2 velocity;
${wavesGL}
${cinemaGL}
uint hash(uint x){
 x^=x>>16; x*=0x7feb352du; x^=x>>15; x*=0x846ca68bu; return x^(x>>16);
}
float sq(float x){return x*x;}
float gauss(float x){return exp(-x*x);}
float sat(float x){return clamp(x,0.,1.);}
void main(){
 uint i=uint(gl_VertexID)+1u;
 // A prefix of the same low-discrepancy sequence forms tiny chains.
 // Both endpoints repeat the real particles' projection and flow.
 bool link=weave.x>.5;
 float filament=0.;
 if(link){
  uint group=uint(gl_VertexID)/6u;
  uint n=hash(group+941u);
  uint base=1u+n%49001u;
  uint gap=(n&1u)==0u?1081u:1897u;
  uint stepID=(uint(gl_VertexID)%6u+1u)/2u;
  uint k=base+gap*stepID-1u;
  i=(k/25u)*32u+7u+k%25u;
  vec2 root=vec2(uvec2(3242174889u,2447445414u)*base)*2.32830643654e-10;
  vec2 margin=abs(root-.5);
  // Reject the entire chain at UV wrap boundaries, including the lip patch.
  if(margin.x>.422||margin.y>.444||abs(root.x-.5)<.222){
   gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=1.;return;
  }
  float fade=.5+.5*sin(flow.x*(.83+.00065*float(n&1023u))+float(n%321u));
  filament=fade*fade*smoothstep(.22,.33,abs(root.x-.5))*(1.-morph.y)*(1.-cinema.z);
 }
 uint bits=hash(i);
 vec3 seed=vec3(bits&1023u,(bits>>10)&1023u,(bits>>20)&1023u)/1023.;
 uint layer=i%32u;
 uint rank=layer<7u?i/32u+layer*72551u+1u:(i/32u)*25u+layer-6u;
 vec2 uv=vec2(uvec2(3242174889u,2447445414u)*rank)*2.32830643654e-10;
 uv+=(seed.xy-.5)*mix(.00112,.00273,1.-smoothstep(81000.,262000.,cloud.z));
 // Two orbital patches and one lip patch get a second population of
 // smaller particles. Correct their radiance with local sample density.
 bool detail=layer<4u,energy=layer==4u,aura=layer==5u,spark=layer==6u;
 if(detail){
  // Break the periodic sampling grid at the smaller patch scale.
  uv+=(seed.yz-.5)*.0057;
  if(layer<2u)uv=(vec2(168.+350.*float(layer),489.)+uv*vec2(266.,173.))/vec2(941.,1738.);
  else uv=(vec2(285.,851.)+uv*vec2(388.,253.))/vec2(941.,1738.);
 }
 uv=clamp(uv,.0015,.9985);
 vec2 r=uv*vec2(941.,1738.)-vec2(470.5,705.);
 vec2 o=abs(r-vec2(5.,-126.));
 float eye=(1.-smoothstep(79.,129.,abs(o.x-175.)))*(1.-smoothstep(57.,82.,o.y));
 float mouth=(1.-smoothstep(146.,193.,abs(r.x-8.)))*(1.-smoothstep(89.,126.,abs(r.y-272.)));
 float local=eye+mouth;
 // Untinted detail samples beyond the anatomical patch carry no energy.
 if(detail&&local<=0.){
  gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=1.;return;
 }
 vec2 xy;
 if(morph.z>1.5){
  // Direct signed clip coordinates allow hardware bilinear filtering.
  xy=textureLod(field,uv,0.).xy*viewport.xy*vec2(.5,-.5);
 }else{
 vec2 grid=uv*vec2(textureSize(field,0))-.5;
 ivec2 cell=clamp(ivec2(floor(grid)),ivec2(0),textureSize(field,0)-2);
 vec2 f=fract(grid);
 vec4 loc=mix(mix(texelFetch(field,cell,0),texelFetch(field,cell+ivec2(1,0),0),f.x),
    mix(texelFetch(field,cell+ivec2(0,1),0),texelFetch(field,cell+ivec2(1,1),0),f.x),f.y);
 xy=(loc.xy+loc.zw/255.-.5)*viewport.xy*vec2(2.,-2.);
 }
 vec4 src=textureLod(atlas,uv,0.);
 float acuity=1./(.78125+eye*1.11+mouth*1.04);
 r.y-=66.*smoothstep(225.,305.,r.y)*(1.-smoothstep(148.,236.,abs(r.x-7.5)));
 float t=flow.x;
 float edge=length(r/vec2(385.,521.));
 float rim=smoothstep(.71,1.15,edge);
 float z=2.*src.a-.93;
 vec2 rand=vec2(cos(seed.x*6.283185),sin(seed.x*6.283185));
 float phase=seed.z*6.28318;
 float beat=tone.y,rest=tone.w;
 float axial=r.y*.0053+.9*sin(.007*r.x+t*.66);
 float noise=sin(axial+t*.61)+.52*sin(r.x*.011+t*.42+r.y*.0057);
 float shift=sin(r.x*.0044+r.y*.0023+t*.32);
 vec4 drift=vec4(0.);
 if(morph.z>.5)drift=textureLod(history,uv,0.);
 else {
  vec2 delta=r-(pointer.xy-vec2(470.5,705.));
  float touch=force.y*exp(-dot(delta,delta)*.000026);
  float a=touch*gesture.x*(.48+.65*gesture.y);
  vec2 rot=mat2(cos(a),sin(a),-sin(a),cos(a))*delta;
  drift.xy=vec2(noise,shift)*rim*7.+rot*(1.+.29*touch)-delta;
  drift.xy+=gesture.w*gauss((length(delta)-gesture.z*515.)*.015)*delta*.18;
  drift.xy*=(1.-.95*local)*(.13+.66*rim);
  drift.xy+=rim*cloud.w*(r*(.021*breath.z+.041*emotion.w)+vec2(0.,22.*(expression.x-emotion.y)));
 }
 vec4 river=morph.z>.5?textureLod(rivers,uv,0.):vec4(shift,noise,.12,.05);
 float touch=smoothstep(2.,65.,length(drift.xy))*(1.-rim*.79);
 touch*=.23+.77*sat(force.y+gesture.w);
 touch*=1.-cinema.z*(1.-sat(force.y+gesture.w));
 xy+=drift.xy*(.87+.26*seed.y)+rand*(.21+rim*1.46+touch*seed.z*8.);
 xy+=vec2(shift,noise)*(.28+rim*4.7);
 float voice=mind.z*gauss((r.y-258.)/103.)*gauss(r.x/207.);
 float temple=mind.y*gauss((abs(r.x)-282.)/104.)*gauss((r.y+93.)/184.);
 float attention=mind.x*eye;
 float wave=sin(.022*r.y+.007*r.x-3.8*t+2.*noise);
 // V8.7 uses the original V7.8 clock for both traveling bands.
 // A/B runs on the same buffers. Only the V8.6 variant couples the
 // particles to emotional arousal and camera distance.
 bool reactive=motionStyle.x>.5;
 float roll=fract((reactive?.103*t+.078*radiant.w:.16*t)+.00086*r.y+shift*.07);
 float current=gauss((roll-.5)*14.)*(.5+.5*wave);
 float release=0.;
 vec2 speed=drift.zw;
 // Bright grains depart the moving skin along the local flow, arc in
 // perspective and return to their original IDs. No spawn or respawn pop.
 float skin=(1.-local*.98)*(1.-rest)*cloud.w*(1.-smoothstep(.06,.78,tide.y));
 float wake=skin*(.22+.78*rim);
 float heat=max(0.,river.z-.38*river.w);
 float flight=sin(phase+t*(.39+.18*seed.y)+.005*r.y+shift);
 float peel=smoothstep(.962,.997,seed.z)*wake*sq(max(0.,flight));
 float hover=peel*(.25+.75*seed.x);
 float air=0.,caress=0.;
 if((vital.y+hand.y)>.001&&(energy||aura||seed.y>.976)){
  vec2 vent=vec2(abs(r.x)-209.,r.y-107.)/vec2(163.,142.);
  air=vital.y*skin*exp(-dot(vent,vent))*(.27+.73*seed.z);
  vec2 sweep=vec2(0.);
  if(hand.y>.001){
   vec2 gap=r+vec2(470.5,705.)-pointer.xy;
   float nearTip=gauss((length(gap)-83.)*.013);
   caress=hand.y*skin*nearTip;
   float turn=gesture.x*caress*(.78+.55*noise+seed.x+.31*sin(t*3.+phase));
   sweep=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*gap-gap;
  }
  xy+=air*(r*.39+vec2(shift*31.,-74.+26.*noise)) +sweep;
  z+=air*1.59+caress*.76;
  speed+=sweep+river.xy*air;
 }
 vec2 path=river.xy*.51+r*.31+vec2(-r.y,r.x)*(.25*noise);
 xy+=hover*path;
 z+=hover*1.74;
 speed+=hover*(river.xy+rand*14.);
 // Sparse emissive particles run through the dense material. The focal
 // plane stays on the eyes as a viewer leans toward the display.
 float flush=0.,reflective=0.;
 if(reactive&&(energy||aura||spark)){
  vec2 cheekUV=vec2(abs(r.x)-226.,r.y-36.)/vec2(128.,106.);
  flush=radiant.x*skin*exp(-dot(cheekUV,cheekUV));
  vec2 crown=vec2(r.x,r.y+291.)/vec2(240.,129.);
  reflective=radiant.z*skin*exp(-dot(crown,crown));
  xy+=vec2(sign(r.x)*28.,-19.)*flush*(.42+seed.y);
  xy-=crown*reflective*(28.+37.*seed.x);
 }
 float stars=0.;
 if(aura||spark){
  float spread=.17+rim*.83;
  xy+=river.xy*spread*.33*cloud.w;
  z+=1.46*(seed.y-.5);
  xy+=rand*spread*(26.+seed.z*196.+49.*mind.w*beat);
  xy+=spread*vec2(42.*cos(t*.48+phase),55.*sin(phase+t*.67));
  xy+=pose.xy*z*96.;
  if(reactive){
   xy+=sceneLight.xy*z*vec2(55.,38.);
   xy+=r*spread*(.027*vital.x+.036*focusRig.x+.015*vital.y);
  }
 }else if(energy){
  float along=(reactive?t*.36+radiant.w*.69:t*.86)+.012*r.y+phase;
  xy+=(vec2(9.*sin(along),13.*cos(along*.83))+river.xy*.24)*(.08+rim+.45*temple);
 }
 vec4 surf;
 float extra=(aura||spark||energy)?1.:0.;
 float blur=0.;
 if(cinema.z>0.){
  transport(xy,z,speed,uv,r,seed,local,extra,rand,surf,blur);
 }else{
  surf=vec4(0.);
  if(tide.y>0.)rippleField(xy,z,speed,r,seed,rim,local,t,extra,surf);
 }
 float handover=morph.x;
 if(morph.x>0.&&morph.x<1.){
  float lag=clamp((r.x-7.5)*.00134+(r.y+13.)*.0007+.13*sin((r.y+705.)*.0062+r.x*.0021),-.86,.86);
  lag=mix(lag,.09,eye*.52);
  lag=mix(lag,.25,mouth*.74);
  float localTime=morph.x-morph.x*(1.-morph.x)*lag;
  handover=mix(localTime,smoothstep(.035,.965,localTime),.68);
 }
 if(tide.z>.001){
  // Propagate the release across the surface. Each band curls around
  // the optical axis, tightens into a filament and returns to its own ID.
  float delay=.238*shift+.046*noise+.061*(seed.z-.5)+.14*r.y/640.;
  release=smoothstep(0.,1.,tide.z*2.-.5+delay);
  float band=floor(seed.z*7.)-3.;
  float lane=r.y*.00364+t*.74+band*.86;
  float turn=.49*sin(lane*1.4-.36*t)+lane;
  float a=sin(turn),b=cos(turn);
  float width=.012+.988*seed.y*seed.y*seed.y;
  float scale=1.+.32*smoothstep(930.,2050.,viewport.x);
  vec2 goal=vec2(scale*(286.*a+band*33.+.42*r.x*width),r.y+68.*b+band*34.+.23*r.x*width);
  goal+=rand*width*(31.+seed.x*91.)+vec2(noise,shift)*(6.+width*28.);
  vec2 swirl=vec2(-r.y,r.x)*.48+rand*(41.+131.*seed.y)+vec2(74.*noise,97.*shift);
  z+=release*(.69*b+.89*(seed.x-.5));
  if(aura||spark)goal+=rand*(112.+264.*seed.z);
  xy=mix(xy,goal,release)+swirl*(4.*release*(1.-release));
  xy*=1.+.147*z*release;
  speed+=vec2(283.*b,-57.*a)*release+swirl*release*(1.-release)*3.;
  stars=smoothstep(.09,.97,rest);
  xy=mix(xy,r*(1.32+.4*seed.z)+rand*161.+vec2(52.*noise,-62.*shift),stars);
 }
 gl_Position=vec4(xy*vec2(2.,-2.)/viewport.xy,0.,1.);
 if(any(greaterThan(abs(xy),.5*viewport.xy+vec2(17.))))return;
 float lum=dot(src.rgb,vec3(.32,.55,.13));
 vec3 left=vec3(.028,.79,1.),right=vec3(.59,.30,1.);
 if(light.y>.5){left=vec3(1.,.54,.18);right=vec3(1.,.24,.6);}
 if(light.y>1.5){left=vec3(.055,1.,.69);right=vec3(.19,.55,1.);}
 float side=smoothstep(.1,.92,uv.x+.084*noise);
 vec3 tint=mix(mix(left,right,side),mix(vec3(1.,.52,.155),vec3(.13,.91,.96),side),handover*(light.y<.5?.94:.32));
 tint=mix(tint,vec3(1.,.61,.32),tone.x*.34);
 float cool=expression.x+.53*emotion.z;
 tint=mix(tint,vec3(.21,.51,1.),cool*.44);
 tint=mix(tint,vec3(.23,1.,.9),emotion.x*.31);
 tint=mix(tint,vec3(1.,.49,.21),expression.y*.24);
 tint=mix(tint,vec3(.79,.98,1.),emotion.w*.52);
 if(link){
  color=mix(tint,vec3(.73,.94,1.),.27)*filament*(.10+.19*heat+.14*hand.y+.09*vital.z)*(1.-local);
  optics=vec4(0.,0.,-1.,0.);velocity=vec2(0.);gl_PointSize=1.;return;
 }
 float lightness=smoothstep(.06,.83,lum);
 float flash=pow(max(0.,sin(phase+t*(.9+.47*seed.x)+r.y*.002)),8.);
 float glimmer=flash*sq(seed.y)*(.26+.84*rim+.24*temple);
 float sparkPower=smoothstep(.75,1.,seed.y)*flash;
 vec3 ink=mix(src.rgb,lum*tint,.405+rim*.39);
 ink+=tint*lightness*.24+vec3(.16,.23,.26)*max(0.,lum-.42);
 ink*=1.+.13*morph.x+.09*tone.z+.14*attention+.07*voice+.12*temple;
 float shimmer=sq(max(0.,wave))*(.42*emotion.y+.55*emotion.w+.28*emotion.x);
 ink+=tint*(.08+.68*lum)*(shimmer*rim+.088*gesture.w*touch);
 // Fine flowing highlights sit below the sharp upper layer.
 vec3 vein=mix(tint,vec3(.73,.94,1.),.27);
 ink+=vein*(.058+.63*lum)*skin*(.25*heat+.15*river.w);
 ink+=vein*hover*(.15+.35*flash);
 // Spread the same flux over neighboring micro-points on the focal plane.
 float footprint=1.+(.13+.12*local+.067*cinema.z)*(1.-rim)*(1.-extra);
 footprint*=1.+(.21*seed.y-.097)*(1.-.68*local)+.092*(1.-rim)*(1.-local);
 float point=cloud.x*sqrt(acuity)*footprint,intensity=1./(footprint*footprint);
 float focus=.39*hover+.49*air;
 float dust=0.;
 if(energy){
  float pulse=.12+.5*flush+.67*reflective+.62*air+.92*caress+.84*heat+.4*river.w+.39*current+.21*beat+.45*temple+.14*voice;
  ink=tint*(.05+lum*.88)*pulse;
  point=cloud.x*1.46;
  intensity=.78;
 }else if(aura||spark){
  float scatter=.085+rim*.78;
  dust=(spark?1.:.22)*sparkPower;
  ink=mix(tint,vec3(.89,.96,1.),.52*dust)*scatter*(.44+lum+1.18*flash);
  focus=(reactive?smoothstep(.62-.15*focusRig.x,1.47,abs(z-.13)):smoothstep(.64,1.56,abs(z)))*(.33+.67*seed.x);
  float lens=smoothstep(.88,.996,seed.z)*scatter*focus;
  if(reactive)lens*=1.+.28*focusRig.x;
  blur=max(blur,min(1.,lens*.88));
  point=cloud.x*(.33+.32*seed.x+.87*dust+1.47*focus+2.35*lens);
  intensity=(spark?.87:.32)/(1.+14.*focus*focus);
 }else{
  if(detail)intensity*=local;
  ink*=.95+.10*seed.x+.025*sin(phase+t*1.08);
  ink+=tint*lum*(.14*current+.27*glimmer+.12*mind.w*beat*rim);
 }
 if(surf.x+surf.y+surf.w>.0001){
  vec3 crestColor=mix(vec3(.19,.81,1.),vec3(1.,.63,.23),handover);
  float crossing=cinema.z*4.*handover*(1.-handover);
  vec3 opal=mix(vec3(.12,.72,1.),vec3(.98,.45,.17),smoothstep(.44,.7,handover));
  crestColor=mix(crestColor,opal,crossing);
  ink=mix(ink,ink*(vec3(.69)+.5*opal),crossing*(.22+.78*surf.w));
  float clear=1.-.81*local;
  // Hold a coherent, saturated body under the moving layer.
  float film=cinema.z*clear*sat(.59*river.z+.45*river.w);
  ink+=vein*film*(.074+.19*lum);
  focus+=.14*film;
  float glint=surf.x*(.11+.74*sq(seed.y))+.41*surf.y*clear;
  vec3 pearl=mix(crestColor,vec3(.97,.97,1.),.27+.56*flash);
  ink=mix(ink,pearl*(.08+.77*lum),min(.79,surf.w*.75));
  ink+=pearl*glint*(.066+.29*lum+.1*flash);
  dust+=glint*(.15+.40*flash);
  float nearPlane;
  if(cinema.z>0.){
   nearPlane=clamp(1.+surf.z,.76,1.68)+blur*2.15;
   focus=mix(focus,1.,blur);
   ink+=pearl*blur*(.14+.46*flash);
  }else{
   nearPlane=clamp(1.+.53*surf.z,.56,1.59);
   focus+=.53*smoothstep(.38,1.,abs(surf.z));
  }
  point*=nearPlane;
  intensity*=1./(nearPlane*nearPlane);
  // Only a sparse population scatters enough light to resolve the aperture.
  if(blur>.015){
   float pearlMask=smoothstep(.93,.999,seed.x)*blur;
   point+=pearlMask*cloud.x*3.9;
   ink+=pearlMask*mix(tint,vec3(1.),.35)*(.97+.38*flash);
   intensity+=pearlMask*.25;
  }
 }
 if(reactive&&extra>.5){
  ink=mix(ink,vec3(1.,.53,.24)*(.22+lum+.45*flash),.57*flush);
  ink+=mix(vec3(.31,.71,1.),vec3(1.,.74,.4),handover)*reflective*(.13+.54*heat+.22*flash);
  ink+=vein*rim*radiant.y*(.023+.16*current)*skin;
 }
 ink+=vein*(air*.23+caress*(.33+.53*flash));
 float loose=max(release,touch*(.32+.44*rim));
 if(loose>0.){
  float streak=(.26+.56*seed.y+.14*beat)*(.4+.6*light.x);
  ink=mix(ink,mix(tint,vec3(.73,.89,1.),.32*flash)*(.12+lum)*streak,.95*loose);
  point*=1.-.23*loose;
  intensity*=1.+.25*loose;
  dust+=loose*flash*sq(seed.x)*.43;
  focus+=loose*smoothstep(.88,1.53,abs(z))*.46;
 }
 if(stars>0.){
  float glitter=smoothstep(.963,1.,seed.y);
  ink=mix(ink,tint*(.28+1.06*flash),stars);
  intensity=mix(intensity,.065+glitter*2.36,stars);
  point*=1.+stars*flash*glitter*.89;
 }
 // Fade foreground glitter over the central features using its final
 // position. Even a grain originating in the hair can cross a nostril.
 if(extra>.5){
  vec2 axis=(xy-vec2(0.,viewport.z*viewport.y))/vec2(212.,330.);
  float margin=smoothstep(.24,1.54,dot(axis,axis));
  intensity*=mix(energy?.43:.11,1.,max(max(margin,release),cinema.z));
 }
 float move=sat(length(speed)*.0015)*(.17+.83*seed.y);
 // Bound the virtual shutter on long frames and keep the focal plane clear.
 float exposure=clamp(force.x*47.,.63,1.14);
 float stretch=1.+move*mix(1.62,exposure*1.24,cinema.z)*(1.-blur);
 velocity=normalize(vec2(.005,0.)+speed);
 gl_PointSize=clamp(point*stretch,1.18,32.);
 // Taper the final IDs so a changing draw count has no hard cutoff.
 float coverage=(1.-smoothstep(.91,1.,float(i)/cloud.z))*(1./.955);
 color=ink*(cloud.y*intensity*coverage/stretch);
 optics=vec4(min(1.,focus),dust,stretch,blur);
}`
export const pointFS=`#version 300 es
precision mediump float;
in vec3 color;
in vec4 optics;
in vec2 velocity;
out vec4 result;
void main(){
 if(optics.z<0.){result=vec4(color,1.);return;}
 vec2 q=gl_PointCoord*2.-1.;
 float along=dot(q,velocity);
 float across=q.x*velocity.y-q.y*velocity.x;
 float d=along*along+across*across*optics.z*optics.z;
 float m=max(0.,1.-d);
 float c=m*m;
 float hot=c*c*c*c;
 float footprint=.615*c*m+.32*hot+.13*hot*hot;
 footprint=mix(footprint,.29*m+.15*c,optics.x);
 float core=footprint+optics.y*(.55*c+2.38*hot);
 float disk=(.149+.33*optics.y)*smoothstep(0.,.37,m);
 result=vec4(color*mix(core,disk,optics.w),1.);
}`
export const bloomFS=`#version 300 es
precision highp float;
uniform sampler2D radiance;
uniform vec4 cinema,cloud;
in vec2 coord;
out vec4 result;
void main(){
 vec3 sharp=textureLod(radiance,coord,0.).rgb;
 vec3 shortBlur=textureLod(radiance,coord,1.32).rgb;
 vec3 mid=textureLod(radiance,coord,2.8).rgb;
 vec3 broad=textureLod(radiance,coord,4.55).rgb;
 // Recover subpixel continuity at peak speed from the existing mip chain.
 float diffusion=cinema.z*smoothstep(.16,.38,cinema.y)*(1.-smoothstep(.63,.87,cinema.y));
 float sparse=1.-smoothstep(82000.,238000.,cloud.z);
 vec3 col=(.68-.25*diffusion-.19*sparse)*sharp+(.56+.20*diffusion+.19*sparse)*shortBlur+.21*mid+broad*broad*.67;
 float lum=dot(col,vec3(.24,.68,.08));
 col=mix(vec3(lum),col,1.105);
 col*=.83+.34*smoothstep(.035,.52,lum);
 col-=max(col-.76,vec3(0.))*.62;
 result=vec4(col+vec3(.001,.002,.009),1.);
}`
