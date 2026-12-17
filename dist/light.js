import {unpack,expression,veil,project} from './veil.js'
import {count,N,particles,ocean,soundField,echoAt} from './tide.js'
export const vertex=`#version 300 es
precision highp float;
precision highp sampler2D;
layout(location=0) in vec4 p;
layout(location=1) in vec4 g;
uniform sampler2D atlas;
uniform vec4 frame,mode;
uniform vec4 field,origin;
uniform vec2 score;
${soundField}
out vec3 color;
out float defocus;
vec3 pearl(float h){
 vec3 a=vec3(.095,.29,.98),b=vec3(.155,.79,1.),c=vec3(.54,.205,1.);
 if(mode.w>1.5){a=vec3(.016,.48,.60);b=vec3(.39,1.,.87);c=vec3(.14,.58,1.);}
 else if(mode.w>.5){a=vec3(.38,.15,.91);b=vec3(.89,.43,.96);c=vec3(1.,.62,.32);}
 return mix(mix(b,a,smoothstep(.05,.41,h)),c,smoothstep(.36,.79,h));
}
void main(){
 float aspect=frame.x,px=frame.y,t=frame.z,travel=frame.w;
 float motion=mode.x,awake=mode.y,exposure=mode.z;
 float u=fract(p.y+g.z*travel);
 vec2 coord=vec2((.5+u*(field.x-1.))/field.x,(p.x+.5)/(field.y*3.));
 vec4 spine=texture(atlas,coord);
 vec4 fin=texture(atlas,coord+vec2(0.,1./3.));
 vec4 normal=texture(atlas,coord+vec2(0.,2./3.));
 fin.w+=t*1.01;
 float v=p.z,d=p.w,phase=g.w;
 float curl=fin.y+.92*v+.17*sin(4.*v+fin.w);
 float flap=sin(curl);
 float fold=v*flap+.13*sin(5.2*v+fin.w)+.032*sin(12.*v-1.24*fin.w)+.29*d;
 float depth=spine.z+fin.x*(.55*v*cos(curl)+.47*d);
 float wave=sin(fin.w+.94*v+phase)*motion;
 float angle=t*(.54+.22*g.x)+phase;
 vec2 xy=spine.xy+fin.x*normal.xy*fold;
 xy+=vec2(cos(angle+fin.y),sin(angle+.92*v))*motion*(1.2+abs(d)*7.);
 xy+=vec2(-normal.y,normal.x)*fin.x*(.18*d+.025*wave);
 vec2 delta=xy-origin.xy;
 vec2 crest=origin.z>.002?echoAt(atlas,delta):vec2(0.);
 float shift=crest.y*inversesqrt(625.+dot(delta,delta));
 xy+=shift*(delta*(5.+3.*v)+vec2(-delta.y,delta.x)*2.6);
 float parallax=clamp(depth/188.,-1.,1.);
 xy+=parallax*vec2(7.*sin(.41*t)+origin.w*9.,5.*cos(.37*t))*motion;
 xy.x+=mode.y*(.32+.83*parallax);
 float falloff=1.-smoothstep(217.,max(368.,aspect*517.),abs(xy.x))*.39;
 vec2 mask=(xy+vec2(0.,34.))/(field.w*vec2(.73,.89));
 float hollow=1.-smoothstep(.57,1.02,length(mask));
 // The cheek currents penetrate the outer relief, with deeper layers
 // remaining behind it. Keep the eyes and lips clear even at peak volume.
 float cheek=1.-smoothstep(0.,.295,abs(mask.y-.13+.51*(abs(mask.x)-.44)));
 float flowIn=smoothstep(.27,.68,abs(mask.x))*cheek*(.16+.21*smoothstep(-45.,70.,depth));
 falloff*=1.-smoothstep(.0,.75,field.z)*hollow*(.978-flowIn);
 // A narrow focus plane, a soft distant veil and a sparse, closer
 // population of larger circles of confusion. Keep their energy bounded.
 float soft=smoothstep(56.,199.,abs(depth-19.));
 float nearMist=smoothstep(104.,218.,depth)*smoothstep(.74,1.48,g.x);
 float size=g.x*(1.+.14*sin(angle)+soft*.98+nearMist*2.95);
 float sparks=score.x*smoothstep(.64,1.48,g.x)*(.55+.45*sin(phase*9.+t*6.));
 size*=1.+.33*sparks;
 float dia=max(2.,size*px*4.);
 float glint=.84+.34*sin(phase*2.+t*1.73+fin.w)+.19*wave;
 float ink=spine.w*g.y*glint*exposure*falloff*(1.-soft*.71)*(1.-nearMist*.73);
 ink*=1.+crest.x*(.76+.26*flap);
 ink*=1.+.16*sin(.008*xy.y-.013*xy.x+.7*t+parallax);

 ink*=1.+1.9*sparks;
 float k=.44*smoothstep(.58,1.92,ink)+.26*smoothstep(.9,1.55,g.x);
 vec3 hue=pearl(fin.z+.09*v+sin(phase)*.078);
 hue=mix(hue,vec3(.81,.91,1.),min(.51,.4*sparks+.035*score.y));
 color=mix(hue,vec3(.95,.982,1.),k)*ink*min(1.,pow(size*px*4./dia,2.));
 defocus=max(soft,nearMist);
 gl_PointSize=dia;
 gl_Position=vec4(xy*vec2(1./(512.*aspect),-1./512.),0.,1.);
}`
export const fragment=`#version 300 es
precision highp float;
in vec3 color;
in float defocus;
out vec4 value;
void main(){
 vec2 q=gl_PointCoord-.5;
 float r=dot(q,q);
 float weight=exp(-r*(23.-defocus*9.))+.085*exp(-r*9.);
 value=vec4(weight*color,1.);
}`
export const cover=`#version 300 es
out vec2 uv;
void main(){
 uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`
// Integrate backlight along short rays through the density of the
// current frame. Working at 1/5 linear resolution keeps cost predictable.
export const mist=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 outColor;
uniform sampler2D source;
uniform vec4 sun;
void main(){
 vec2 stepUV=(sun.xy-uv)*.021;
 vec2 p=uv;
 vec3 light=vec3(0.);
 float transmit=1.;
 for(int i=0;i<10;i++){
  p+=stepUV;
  vec3 d=textureLod(source,p,sun.z+float(i)*.16).rgb;
  float density=dot(d,vec3(.22,.46,.32));
  light+=d*(.35+2.9*density)*transmit;
  transmit*=.924-.31*density;
 }
 outColor=vec4(light*sun.w,1.);
}`
export const bloom=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 outColor;
uniform sampler2D source;
uniform float lod;
uniform sampler2D scatterMap;
uniform float shafts;
void main(){
 vec3 direct=textureLod(source,uv,0.).rgb;
 vec3 fog=textureLod(source,uv,lod+3.).rgb;
 vec3 aura=textureLod(source,uv,lod+5.).rgb;
 vec3 halo=textureLod(source,uv,lod+1.25).rgb;
 vec3 rays=texture(scatterMap,uv).rgb*shafts;
 vec3 color=direct*1.26+halo*.44+fog*.51+aura*.335;
 color+=rays*(1.-.71*min(1.,aura.b*3.2))+.15*halo*halo;
 color*=1.-.13*smoothstep(.32,.71,length(uv-.5));
 vec3 night=vec3(.003,.009,.033)+vec3(.012,.017,.053)*smoothstep(.0,.7,aura.b+.15);
 // Preserve hue at high particle densities instead of clipping all three channels.
 float peak=max(color.r,max(color.g,color.b));
 vec3 shoulder=color/max(.001,peak)*(1.-exp(-peak*1.27));
 vec3 mapped=mix(1.-exp(-color*1.22),shoulder,.46*smoothstep(.69,3.4,peak));
 outColor=vec4(mapped+night,1.);
}`

function hardware(gl,rig){
 const program=(vs,fs)=>{
  const p=gl.createProgram()
  for(const [type,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
   const shader=gl.createShader(type)
   gl.shaderSource(shader,text);gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
   gl.attachShader(p,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  return p
 }
 const human=program(veil,fragment),rigVAO=gl.createVertexArray()
 gl.bindVertexArray(rigVAO)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,rig,gl.STATIC_DRAW)
 for(let a=0;a<4;a++){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,64,16*a)}
 gl.bindVertexArray(null)
 const [face,look,screen,voice,pose,pointer]=['face','look','screen','voice','pose','pointer'].map(name=>gl.getUniformLocation(human,name))
 const life=gl.getUniformLocation(human,'life')
 const points=program(vertex,fragment),post=program(cover,bloom)
 const uniform=(name,p=points)=>gl.getUniformLocation(p,name)
 const frame=uniform('frame'),mode=uniform('mode'),lod=uniform('lod',post)
 const volume=program(cover,mist)
 const detail=uniform('detail',human),lipsExtra=uniform('lipsExtra',human)
 const lips=uniform('lips',human),muscle=uniform('muscle',human)
 const score=uniform('score'),concert=uniform('concert',human)
 const origin=uniform('origin'),mood=uniform('mood',human),sun=uniform('sun',volume)
 const field=uniform('field'),shafts=uniform('shafts',post),map=uniform('scatterMap',post)
 const data=gl.createTexture(),fbo=gl.createFramebuffer(),buf=gl.createBuffer()
 const tex=(image,min)=>{
  gl.bindTexture(gl.TEXTURE_2D,image)
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,min)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
 }
 tex(data,gl.LINEAR)
 const fullFloat=!!gl.getExtension('OES_texture_float_linear')
 gl.texStorage2D(gl.TEXTURE_2D,1,fullFloat?gl.RGBA32F:gl.RGBA16F,N,count*3)
 gl.bindBuffer(gl.ARRAY_BUFFER,buf)
 gl.bufferData(gl.ARRAY_BUFFER,particles(250000),gl.STATIC_DRAW)
 for(let a=0;a<2;a++){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,32,16*a)}
 gl.blendFunc(gl.ONE,gl.ONE)
 let color,amount=250000,px,scatter,width,height,mw,mh,rays
 const smallFbo=gl.createFramebuffer()
 function resize(W,H,q){
  if(color){gl.deleteTexture(color);gl.deleteTexture(scatter)}
  width=W;height=H;mw=Math.ceil(W/5);mh=Math.ceil(H/5);rays=q>.56
  scatter=gl.createTexture();tex(scatter,gl.LINEAR)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,mw,mh)
  gl.bindFramebuffer(gl.FRAMEBUFFER,smallFbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,scatter,0)
  gl.viewport(0,0,W,H)
  px=H/1024
  amount=Math.floor(250000*q)
  color=gl.createTexture();tex(color,gl.LINEAR_MIPMAP_LINEAR)
  gl.texStorage2D(gl.TEXTURE_2D,1+Math.floor(Math.log2(Math.max(W,H))),gl.RGBA8,W,H)
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer')
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 }
 function draw(s,grid){
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.clear(gl.COLOR_BUFFER_BIT)
  gl.useProgram(points);gl.enable(gl.BLEND)
  gl.bindTexture(gl.TEXTURE_2D,data)
  // Keep unbounded time out of half-float textures on long sessions.
  for(let row=0;row<count;row++){
   const start=(count+row)*4*N+1
   const rotation=Math.round(grid[start+4*(N>>1)]/(Math.PI*2))*Math.PI*2
   for(let a=start;a<start+4*N;a+=4){
    grid[a+2]-=s.time*1.01
    grid[a]-=rotation
   }
  }
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,N,count*3,gl.RGBA,gl.FLOAT,grid)
  const P=expression(s)
  gl.uniform2f(score,s.shimmer||0,s.chorus||0)
  gl.uniform4f(origin,P[0]*(.27*P[3]-.033),P[1]+P[0]*(.517+.038*s.jaw),s.talk,s.cant)
  gl.uniform4f(field,N,count,s.focus*(1-s.dissolve),P[0])
  gl.uniform4f(frame,s.aspect,px,s.time,s.travel)
  gl.uniform4f(mode,s.motion,s.pan||0,s.light*250000/amount,s.theme)
  gl.drawArrays(gl.POINTS,0,amount)
  if(s.focus>.001){
   gl.useProgram(human);gl.bindVertexArray(rigVAO)
   gl.uniform4f(detail,s.shear,s.browSide,s.pressure,s.capture)
   gl.uniform2f(concert,s.scatter||0,s.pan||0)
   gl.uniform2f(lipsExtra,s.upper,s.lower)
   gl.uniform4f(lips,s.seal,s.tuck,s.tongue,s.teeth)
   gl.uniform4f(muscle,s.hinge,s.cheek,s.skew,s.lid)
   gl.uniform4f(mood,s.curiosity,s.ease,s.cant,s.talk)
   gl.uniform4f(life,s.warmth,s.brow,s.accent,s.dissolve)
   gl.uniform4f(face,P[0],P[1],P[2],P[3])
   gl.uniform4f(look,P[4],P[5],P[6],P[7])
   gl.uniform4f(screen,s.aspect,px,s.time,s.light*1.29)
   gl.uniform4f(voice,s.jaw,s.round,s.wide,s.theme)
   gl.uniform4f(pose,s.listen,s.amp,s.focus,s.motion)
   gl.uniform4f(pointer,s.tx,s.ty,s.press,s.offset)
   gl.drawArrays(gl.POINTS,0,rig.length/16)
   gl.bindVertexArray(null)
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  gl.bindTexture(gl.TEXTURE_2D,color);gl.generateMipmap(gl.TEXTURE_2D)
  gl.disable(gl.BLEND)
  if(rays){
   gl.bindFramebuffer(gl.FRAMEBUFFER,smallFbo)
   gl.viewport(0,0,mw,mh);gl.useProgram(volume)
   gl.uniform4f(sun,.84+.21*Math.sin(s.time*.41),1.17,Math.log2(px)+2.54,.42+.1*s.accent)
   gl.drawArrays(gl.TRIANGLES,0,3)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   gl.viewport(0,0,width,height)
  }
  gl.useProgram(post)
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,scatter)
  gl.uniform1i(map,1);gl.uniform1f(shafts,rays?.27+.15*(s.chorus||0):0)
  gl.activeTexture(gl.TEXTURE0)
  gl.uniform1f(lod,Math.log2(px)+.83)
  gl.drawArrays(gl.TRIANGLES,0,3)
 }
 return {draw,resize,soft:false}
}
// When WebGL is unavailable use the same trajectories and light profiles,
// accumulated as subpixel splats, with two smaller buffers for scattered light.
function software(canvas,rig){
 const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
 const {min,max,abs,cos,sin}=Math, pts=particles(82000),stride=4*N*count
 const small=()=>document.createElement('canvas').getContext('2d',{alpha:false,willReadFrequently:true})
 const haze=small(),blur=small()
 let pixels,w,h,n,px,bits,halo,sky,hw,hh
 function resize(W,H,q){
  w=W;h=H;px=h/1024;n=Math.floor(82000*q)
  pixels=ctx.createImageData(w,h);bits=new Uint32Array(pixels.data.buffer)
  hw=haze.canvas.width=Math.ceil(w/8)+2;hh=haze.canvas.height=Math.ceil(h/8)+2
  halo=haze.createImageData(hw,hh);sky=new Uint32Array(halo.data.buffer)
  blur.canvas.width=Math.ceil(hw/4);blur.canvas.height=Math.ceil(hh/4)
 }
 function draw(s,grid){
  bits.fill(0xff060201);sky.fill(0xff010000)
  const out=pixels.data,fog=halo.data
  const gain=s.light*250000/n*px*px*316
  const t=s.time,P=expression(s),fall=min(1,s.focus*(1-s.dissolve)/.75)
  const shade=.978*fall*fall*(3-2*fall)
  const mx=P[0]*(.27*P[3]-.033),my=P[1]+P[0]*(.517+.038*s.jaw)
  const parX=(7*sin(t*.41)+s.cant*9)*s.motion,parY=5*cos(t*.37)*s.motion
  const rx=1/(P[0]*.73*px),ry=1/(P[0]*.89*px)
  for(let j=0;j<n*8;j+=8){
   const row=pts[j],v=pts[j+2],d=pts[j+3],size=pts[j+4],phase=pts[j+7]
   let u=pts[j+1]+pts[j+6]*s.travel;u=(u-Math.floor(u))*(N-1)
   const a=(row*N+(u|0))*4,b=a+stride,c=b+stride
   const l=u%1,k=1-l
   const x=grid[a]*k+grid[a+4]*l,y=grid[a+1]*k+grid[a+5]*l
   const span=grid[b]*k+grid[b+4]*l
   if(abs(x)>w*.5/px+span*3.9||abs(y)>512+span*3.9)continue
   const ang=grid[b+1]*k+grid[b+5]*l,curve=grid[b+3]*k+grid[b+7]*l
   const nx=grid[c]*k+grid[c+4]*l,ny=grid[c+1]*k+grid[c+5]*l
   const flap=sin(ang+.92*v+.17*sin(4*v+curve))
   const fold=span*(v*flap+.13*sin(5.2*v+curve)+.032*sin(12*v-1.24*curve)+.29*d)
   const amplitude=s.motion*(1.2+abs(d)*7),angle=t*(.54+.22*size)+phase
   const offset=span*(.18*d+.025*sin(curve+.94*v+phase)*s.motion)
   const depth=grid[a+2]*k+grid[a+6]*l+span*(.55*v*cos(ang+.92*v)+.47*d)
   const z=max(-1,min(1,depth/188))
   let wx=x+nx*fold+amplitude*cos(angle+ang)-ny*offset+parX*z
   let wy=y+ny*fold+amplitude*sin(angle+.92*v)+nx*offset+parY*z
   let crest=0
   if(s.talk>.002){
    const dx=wx-mx,dy=wy-my
    crest=echoAt(grid,dx,dy,0)
    const push=echoAt(grid,dx,dy,1)/Math.sqrt(625+dx*dx+dy*dy)
    wx+=push*(dx*(5+3*v)-dy*2.6);wy+=push*(dy*(5+3*v)+dx*2.6)
   }
   wx+=(s.pan||0)*(.32+.83*z)
   const X=w*.5+wx*px,Y=h*.5+wy*px
   if(X<0||Y<0||X>=w-1||Y>=h-1)continue
   const alpha=(grid[a+3]*k+grid[a+7]*l)*pts[j+5]*(.9+.34*sin(phase*2+t*1.73+curve))
   const r2=((X-w*.5)*rx)**2+((Y-h*.5+34*px)*ry)**2
   const d0=r2<.3249?0:r2>1.0404?1:(Math.sqrt(r2)-.57)/.45
   const ax=abs(X-w*.5)*rx
   const cheek=max(0,1-abs((Y-h*.5+34*px)*ry-.13+.51*(ax-.44))/.295)
   const gate=1-shade*(1-d0*d0*(3-2*d0))*(1-.29*cheek*min(1,max(0,(ax-.27)/.41)))
   const sparkle=(s.shimmer||0)*max(0,min(1,size-.64))*(.55+.45*sin(phase*9+t*6))
   const ink=(1+1.8*sparkle)*(1+.79*crest)*gate*gain*alpha*min(1.55,size*size)*(.92+.23*sin(angle))
   const tint=grid[b+2]*k+grid[b+6]*l+.09*v+sin(phase)*.078
   const ice=max(0,min(1,(.39-tint)*3.45)),violet=max(0,min(1,(tint-.36)*2.6))
   const white=min(.81,.45*sparkle+.11*(s.chorus||0)+alpha*.18+max(0,size-.9)*.3)
   let r=.11+.075*ice+.5*violet,g=.32+.49*ice-.11*violet,B=1
   if(s.theme===1){r=.44+.47*ice+.56*violet;g=.16+.31*ice+.38*violet;B-=.6*violet}
   if(s.theme===2){r=.04+.31*ice+.16*violet;g=.52+.48*ice;B=.71+.18*ice+.29*violet}
   const R=(r+(1-r)*white)*ink,G=(g+(1-g)*white)*ink,blue=B*ink
   const hazeOnly=abs(depth-19)>122&&size>.8
   plot(X,Y,R,G,blue,hazeOnly)
  }
  if(s.focus>.001)project(rig,s,P,(x,y,r,g,b)=>{
   const X=w*.5+x*px,Y=h*.5+y*px
   if(X>=0&&X<w-1&&Y>=0&&Y<h-1)plot(X,Y,r,g,b)
  },px,grid)
  function plot(X,Y,R,G,blue,hazeOnly=false){
   // Diffuse energy is deposited before the fine pass can clip to white.
   const U=X/8+.5,V=Y/8+.5,fx=U%1,fy=V%1
   let off=((U|0)+(V|0)*hw)*4
   const scale=hazeOnly?.088:.036,fr=R*scale,fg=G*scale,fb=blue*scale
   let m0=(1-fx)*(1-fy)
   fog[off]+=fr*m0;fog[off+1]+=fg*m0;fog[off+2]+=fb*m0
   m0=fx*(1-fy);fog[off+4]+=fr*m0;fog[off+5]+=fg*m0;fog[off+6]+=fb*m0
   off+=hw*4
   m0=(1-fx)*fy;fog[off]+=fr*m0;fog[off+1]+=fg*m0;fog[off+2]+=fb*m0
   m0=fx*fy;fog[off+4]+=fr*m0;fog[off+5]+=fg*m0;fog[off+6]+=fb*m0
   if(hazeOnly)return
   const dx=X%1,dy=Y%1
   let i=((X|0)+(Y|0)*w)*4
   let m=(1-dx)*(1-dy);out[i]+=R*m;out[i+1]+=G*m;out[i+2]+=blue*m
   m=dx*(1-dy);out[i+4]+=R*m;out[i+5]+=G*m;out[i+6]+=blue*m
   i+=w*4
   m=(1-dx)*dy;out[i]+=R*m;out[i+1]+=G*m;out[i+2]+=blue*m
   m=dx*dy;out[i+4]+=R*m;out[i+5]+=G*m;out[i+6]+=blue*m
  }
  ctx.putImageData(pixels,0,0)
  haze.putImageData(halo,0,0);blur.imageSmoothingQuality='medium'
  blur.drawImage(haze.canvas,0,0,blur.canvas.width,blur.canvas.height)
  ctx.globalCompositeOperation='lighter'
  ctx.globalAlpha=.76;ctx.drawImage(haze.canvas,1,1,w/8,h/8,0,0,w,h)
  // A low resolution approximation to the light shafts for the CPU path.
  const sx=.84+.21*sin(t*.41)
  ctx.globalAlpha=.048+.018*s.accent
  for(let i=1;i<=4;i++){
   const scale=i*.039
   ctx.drawImage(haze.canvas,1,1,w/8,h/8,-sx*scale*w,.17*scale*h,w*(1+scale),h*(1+scale))
  }
  ctx.globalAlpha=.36;ctx.drawImage(blur.canvas,blur.canvas.width/hw,blur.canvas.height/hh,w*blur.canvas.width/(hw*8),h*blur.canvas.height/(hh*8),0,0,w,h);ctx.globalAlpha=1
 }
 return {draw,resize,soft:true}
}
export async function scene(canvas){
 const response=await fetch('relief.bin')
 if(!response.ok)throw Error('Rig unavailable')
 const raw=await response.arrayBuffer()
 if(raw.byteLength!==50228*12)throw Error('Invalid rig')
 const rig=unpack(raw)
 const gl=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false,powerPreference:'high-performance'})
 let view,quality=1
 const field=ocean()
 function fallback(){
  if(gl){const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next}
  view=software(canvas,rig)
 }
 if(gl){try{view=hardware(gl,rig)}catch(e){console.warn(e);fallback()}}else fallback()
 function resize(q=quality){
  quality=q
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const max=view.soft?960000:2650000
  const scale=Math.min(Math.sqrt(max/(w*h)),view.soft?1.65:Math.max(1.36,devicePixelRatio))*Math.pow(q,view.soft?.53:.5)
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
  try{view.resize(canvas.width,canvas.height,q)}catch(e){if(view.soft)throw e;fallback();resize(q)}
 }
 resize()
 return {resize,get soft(){return view.soft},get canvas(){return canvas},paint(s){
   s.aspect=canvas.width/canvas.height
   view.draw(s,field.step(s))
 }}
}
