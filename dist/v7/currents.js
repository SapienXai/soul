// One half-float field per simulation step. The two velocity components
// carry a bright filament and its diffuse wake across the skin. The source
// is always in rest coordinates, so it follows expressions and head turns.
export const currents=`
uniform highp sampler2D pigment;
uniform vec4 vital,hand,radiant,motionStyle;
layout(location=2) out vec4 stream;
vec4 advectLight(vec2 r,float edge,vec2 forceXY,vec2 flowXY,float seam){
 vec4 old=texture(pigment,coord);
 float dt=force.x;
 float radius=length(r/vec2(372.,512.));
 vec2 dir=cinema.w*vec2(.9165,.4);
 vec2 axis=normalize(vec2(r.x*.83,r.y)+vec2(.001,.007));
 vec2 across=vec2(-axis.y,axis.x);
 float t=flow.x;
 float spiral=sin(.010*r.y+.006*r.x+1.23*t+.8*flowXY.x);
 float push=cinema.z*seam;
 vec2 target=flowXY*(12.+17.*edge)+across*(13.*spiral+9.*breath.z);
 target+=cinema.z*(dir*(84.+74.*seam)+flowXY*89.);
 target+=.13*clamp(forceXY,vec2(-210.),vec2(210.));
 // Outward pressure travels from the nose to the temples. Keep the
 // slower pulse in the dye, separate from silhouette displacement.
 vec2 air=vec2(abs(r.x)-206.,r.y-133.)/vec2(176.,150.);
 float puff=vital.y*exp(-dot(air,air));
 target+=puff*(axis*61.+vec2(0.,-34.));
 float brush=0.;
 if(force.y>0.){
  vec2 delta=r+vec2(470.,681.)-pointer.xy;
  float dist=length(delta);
  float ring=(dist-82.)*.016;
  brush=force.y*exp(-ring*ring)*(.42+.58*hand.y);
  target+=brush*(vec2(-delta.y,delta.x)*gesture.x*2.4+force.zw*.41);
 }
 // Only A uses the secondary cheek and brow currents.
 float smile=0.,idea=0.,runner=0.;
 if(motionStyle.x>.5){
  vec2 cheekUV=vec2(abs(r.x)-234.,r.y-43.)/vec2(125.,104.);
  smile=radiant.x*exp(-dot(cheekUV,cheekUV));
  vec2 templeUV=vec2(r.x,r.y+268.)/vec2(244.,113.);
  idea=radiant.z*exp(-dot(templeUV,templeUV));
  float beatPhase=radiant.w*2.65-radius*7.4+flowXY.y*.54;
  runner=.5+.5*cos(beatPhase);
  target+=smile*vec2(sign(r.x)*76.,-53.)-idea*templeUV*84.;
  target+=edge*(flowXY*54.+across*27.)*radiant.y*(.4+.6*runner);
  target+=axis*(13.*vital.x+18.*vital.y)*edge;
 }
 vec2 tracing=coord-old.xy*dt/vec2(941.,1738.);
 vec4 parcel=texture(pigment,tracing);
 vec2 velocity=mix(parcel.xy,target,1.-exp(-dt*6.9));
 // Long curved convection bands break up into short arcs around a cheek.
 float arc=.009*r.y+.004*abs(r.x)+t*.94+(.52*breath.z+.37*tone.y);
 float phase=.018*abs(r.x)+.008*r.y+1.9*sin(arc)+flowXY.y*.73;
 float strand=sin(phase);
 float fine=exp(-18.*strand*strand);
 float gate=smoothstep(.2,.78,radius)*(1.-smoothstep(1.19,1.56,radius));
 float pulse=.5+.5*cos(2.6*arc+spiral-t*1.8);
 float source=gate*(fine*(.12+.45*pulse+.29*tone.y)+.055*pulse);
 source+=gate*((.12*vital.z+.032*vital.w)*fine+.39*puff*(.22+fine));
 source+=brush*(.43+.57*fine);
 source+=push*(.17+.82*fine)*(.32+.68*gate);
 source+=(smile*.58+idea*.88)*(.16+.62*fine+.36*runner);
 source+=edge*gate*radiant.y*(.08+.61*fine)*runner;
 float hot=mix(parcel.z,source,1.-exp(-dt*13.));
 float trail=mix(parcel.w,hot,1.-exp(-dt*3.8));
 return vec4(velocity,hot,trail);
}`
