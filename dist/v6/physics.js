import {currents} from '../v7/currents.js'
import {depthField} from './cinema.js'
// Integrate a shared displacement field at a fraction of display resolution.
// All particles that touch one cell exchange momentum through its neighbors.
export const physicsFS=`#version 300 es
precision highp float;
uniform highp sampler2D history,previousZ;
${depthField}
uniform vec4 flow,force,pointer,mind,tone,gesture,emotion,expression,cloud,breath;
in vec2 coord;
layout(location=0) out vec4 state;
layout(location=1) out vec4 heightMap;
${currents}
// Rotate the analytic gradient of a smoothly interpolated random scalar.
// Two spatial frequencies produce nested eddies, evaluated once per cell.
float hashCell(vec2 p){
 vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
 h+=dot(h,h.yzx+33.33);
 return fract((h.x+h.y)*h.z);
}
vec2 curlNoise(vec2 p){
 vec2 q=floor(p),f=fract(p);
 float a=hashCell(q),b=hashCell(q+vec2(1.,0.));
 float c=hashCell(q+vec2(0.,1.)),d=hashCell(q+1.);
 vec2 h=f*f*f*(10.+f*(-15.+6.*f));
 vec2 grad=30.*f*f*(f-1.)*(f-1.)*(vec2(b-a,c-a)+(a-b-c+d)*h.yx);
 return vec2(grad.y,-grad.x);
}
void main(){
 vec2 cell=1./vec2(textureSize(history,0));
 vec4 last=texture(history,coord);
 vec4 avg=(texture(history,coord+vec2(0.,cell.y))+
           texture(history,coord-vec2(0.,cell.y))+
           texture(history,coord+vec2(cell.x,0.))+
           texture(history,coord-vec2(cell.x,0.)))*.25;
 vec2 d=last.xy,v=last.zw;
 vec2 p=coord*vec2(941.,1738.);
 p.y-=66.*smoothstep(927.,1013.,p.y)*(1.-smoothstep(148.,236.,abs(p.x-478.)));
 vec2 r=p-vec2(470.,681.);
 float radius=length(r/vec2(384.,533.));
 float edge=smoothstep(.45,1.13,radius);
 float time=flow.x;
 vec2 a=p*.009+vec2(time*.47,-time*.34);
 vec2 curl=vec2(sin(a.x)*cos(a.y),-cos(a.x)*sin(a.y));
 curl+=.43*vec2(cos(1.4*a.y+.9*a.x),-.642857*cos(1.4*a.y+.9*a.x));
 float inhale=breath.z*.65+.35*sin(time*1.42-radius*3.);
 float swell=.030*inhale+.053*emotion.w+.015*expression.y;
 vec2 orbit=vec2(-r.y,r.x);
 vec2 tide=r*swell+orbit*(.023*emotion.x+.034*emotion.z+.012*curl.y);
 tide.y+=24.*expression.x-28.*emotion.y;
 float awake=cloud.w*(1.-tone.w);
 vec2 target=(curl*(.24+edge*12.+4.*mind.y+edge*mind.w*11.*tone.y)
             +tide*(.058+.94*edge))*awake;
 heightMap=vec4(0.);
 vec2 flowXY=curlNoise(r*.0057+vec2(time*.19,-time*.29));
 if(cinema.z>0.){
  vec2 rel=p-vec2(470.5,705.);
  vec4 field=billow(rel);
  vec2 dir=cinema.w*vec2(.9165,.4);
  vec2 q=rel*.0068-dir*cinema.y*2.9+vec2(cinema.x,1.4*cinema.y);
  vec2 current=curlNoise(q)+.42*curlNoise(q*2.16+vec2(cinema.y*2.,7.));
  flowXY=mix(flowXY,current,cinema.z);
  vec2 eyes=(abs(rel-vec2(5.,-126.))-vec2(175.,0.))/vec2(166.,112.);
  vec2 lips=(rel-vec2(8.,249.))/vec2(208.,139.);
  float clear=smoothstep(.21,1.1,min(dot(eyes,eyes),dot(lips,lips)));
  float release=cinema.z*field.y*(.09+.91*edge)*clear;
  // Semi-Lagrangian backtrace through the previous displacement, velocity
  // and depth textures. Elastic anchors restore the surface as the wake dies.
  vec2 advect=release*(current*138.+dir*(142.*field.z)+clamp(v,vec2(-170.),vec2(170.))*.32);
  vec2 origin=coord-advect*force.x/vec2(941.,1738.);
  vec4 carry=texture(history,origin);
  vec4 trail=texture(previousZ,origin);
  d=carry.xy;v=carry.zw;
  vec2 old=trail.xy;
  float deltaZ=old.x-field.x;
  float b=old.y+18.*deltaZ;
  float decay=exp(-18.*force.x);
  float height=field.x+(deltaZ+force.x*b)*decay;
  float velocity=(old.y-18.*force.x*b)*decay;
  float roll=mix(trail.z,field.z+.31*release*dot(current,dir),1.-exp(-13.*force.x));
  float seam=mix(trail.w,field.w,1.-exp(-21.*force.x));
  heightMap=vec4(height,velocity,roll,seam);
  target+=release*(r*(.025*height)+current*17.+dir*roll*10.);
 }
 if(force.y+gesture.w>0.){
  vec2 delta=p-pointer.xy;
  float dist=length(delta);
  float touch=force.y*exp(-dot(delta,delta)*.000028);
  vec2 orbitMask=vec2(abs(r.x-5.)-175.,r.y+102.)/vec2(140.,82.);
  vec2 lipMask=(r-vec2(8.,230.))/vec2(190.,98.);
  float mobile=smoothstep(.16,1.9,min(dot(orbitMask,orbitMask),dot(lipMask,lipMask)));
  float angle=gesture.x*(.48+gesture.y*(.64+.19*sin(time*3.2)))*touch;
  float u=sin(angle),w=cos(angle);
  vec2 turned=mat2(w,u,-u,w)*delta;
  target+=mobile*(.10+.47*edge)*(turned*(1.+.29*touch)-delta+.18*force.zw*touch);
  float shell=(dist-gesture.z*515.)*.015;
  target+=mobile*(.26+.63*edge)*gesture.w*exp(-shell*shell)*delta*(60./max(58.,dist));
 }
 // Velocity diffusion and elastic propagation are stable at a 50 ms step.
 float spring=mix(178.,93.,edge);
 float dt=force.x,f=sqrt(spring-36.),s=sin(f*dt)/f,c=cos(f*dt),k=exp(-6.*dt);
 vec2 offset=d-target;
 vec2 speed=mix(v,avg.zw,dt*4.)+(avg.xy-d)*(dt*355.);
 d=target+k*(offset*c+(speed+6.*offset)*s);
 v=k*(speed*c-(spring*offset+6.*speed)*s);
 state=vec4(d,v);
 stream=advectLight(r,edge,v,flowXY,heightMap.w);
}`
