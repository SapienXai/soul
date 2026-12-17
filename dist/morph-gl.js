import {cinemaGL} from './v6/cinema.js'
import {wavesGL} from './waves.js'
// Render the moving face in material coordinates. An extra strip opens
// between the two lip margins for the inside of the mouth. The second
// attachment holds subpixel projected positions (no float extensions).
import {skinVS,skinFS} from './portrait-gl.js'
// Both views share the same jaw, UV correspondence and depth offsets.
// Portrait projects directly. Morph also stores a strip for the oral cavity.
export const portraitVS=skinVS
 .replace('out vec4 uv;', 'out vec4 uv;uniform vec4 morph;layout(location=4) in vec4 target;out vec3 pairing;')
 .replace('gl_Position=vec4(project(p,edge,0.),0.,1.);',`
 float t=morph.x;
 float nova=t-t*(1.-t)*target.w;
 p+=target.xyz*nova;
 pairing=vec3(target.xy,target.w);
 gl_Position=vec4(project(p,edge,0.),0.,1.);`)
 .replace('p.x-479.-shift*.37,gap+smoothLip,p.y-951.', 'p.x-479.-shift*.37-target.x*nova,gap+smoothLip,p.y-951.-target.y*nova')
export const portraitFS=skinFS
 .replace('out vec4 result;',`uniform vec4 morph;
 uniform sampler2D other;
 in vec3 pairing;
 out vec4 result;`)
 .replace('vec3 col=texture(photo,q/vec2(941.,1672.)).rgb;',`
 vec2 res=vec2(941.,1672.);
 // Geometry and albedo share the same local clock, including at the lip seam.
 float localTime=morph.x-morph.x*(1.-morph.x)*pairing.z;
 float mixFace=mix(localTime,smoothstep(.035,.965,localTime),.68);
 vec3 aColor=texture(photo,q/res).rgb;
 vec3 bColor=texture(other,(q+pairing.xy)/res).rgb;
 vec3 col=mix(aColor,bColor,mixFace);
 // Keep the highlights of moving curls and the irises through the midpoint.
 vec3 contrast=aColor-bColor;
 col+=contrast*contrast*(.57*mixFace*(1.-mixFace));`)

export const atlasVS=portraitVS
 .replace('out vec4 uv;', 'out vec4 uv;out vec3 anchor;')
 .replace('gl_Position=vec4(project(p,edge,0.),0.,1.);',`
 float bridge=(1.-smoothstep(148.,236.,ax))*step(1.,d.x);
 anchor=vec3(project(p,edge,0.),p.z);
 gl_Position=vec4(2.*(a.xy+vec2(0.,bridge*66.))/vec2(941.,1738.)-1.,0.,1.);`)
export const atlasFS=portraitFS
 .replace('out vec4 result;',`in vec3 anchor;
 layout(location=0) out vec4 result;
 layout(location=1) out vec4 coords;`)
 .replace('result=vec4(col,1.);',`
 // The projected area tends to zero for closed eyes and sealed lips.
 // Prevent coincident particles from forming bright seams.
 vec2 screen=anchor.xy*vec2(941.,1738.)*.5;
 vec2 dx=dFdx(screen),dy=dFdy(screen);
 float area=abs(dx.x*dy.y-dx.y*dy.x)*morph.w;
 result=vec4(col*min(1.24,pow(area,.85)),clamp((anchor.z+45.)/460.,0.,1.));
 vec2 packedXY=clamp(.25*anchor.xy+.5,0.,1.)*255.;
 coords=vec4(floor(packedXY)/255.,fract(packedXY));`)

export const pointVS=`#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D atlas,field;
uniform vec4 viewport,flow,light,pointer,morph,cloud;
out vec3 color;
out float rare;
${wavesGL}
${cinemaGL}
uint hash(uint x){
 x^=x>>16; x*=0x7feb352du; x^=x>>15; x*=0x846ca68bu; return x^(x>>16);
}
void main(){
 // Integer low-discrepancy sequence. Every quality tier keeps the same
 // starting IDs, texture coordinates, depth and trajectory.
 uint i=uint(gl_VertexID)+1u;
 uint bits=hash(i);
 vec3 seed=vec3(bits&1023u,(bits>>10)&1023u,(bits>>20)&1023u)/1023.;
 vec2 uv=vec2(uvec2(3242174889u,2447445414u)*i)*2.32830643654e-10;
 uv+=(seed.xy-.5)*.00072;
 vec2 grid=uv*vec2(textureSize(field,0))-.5;
 ivec2 cell=clamp(ivec2(floor(grid)),ivec2(0),textureSize(field,0)-2);
 vec2 w=fract(grid);
 vec4 location=mix(mix(texelFetch(field,cell,0),texelFetch(field,cell+ivec2(1,0),0),w.x),
    mix(texelFetch(field,cell+ivec2(0,1),0),texelFetch(field,cell+ivec2(1,1),0),w.x),w.y);
 vec4 samplePt=textureLod(atlas,uv,0.);
 vec2 ndc=(location.xy+location.zw/255.-.5)*4.;
 vec2 xy=ndc*viewport.xy*vec2(.5,-.5);
 vec2 r=uv*vec2(941.,1738.)-vec2(470.5,705.);
 float t=flow.x,depth=samplePt.a;
 float rim=smoothstep(.65,1.15,length(r/vec2(420.,578.)));
 float angle=seed.x*6.283185;
 vec2 rand=vec2(cos(angle),sin(angle));
 float y=r.y*.0075,x=r.x*.007;
 float ripple=sin(y+t*.83+sin(x*.87))+.64*cos(x*1.18-t*.56+y*.34);
 float wave=sin(y*.76-x*.51+t*.73);
 float fleck=smoothstep(.905,1.,seed.y);
 float edge=smoothstep(.52,1.,seed.z)*rim;
 float delay=.20*sin(y*.57+x*.59)+.09*ripple+.28*(seed.z-.5);
 float split=smoothstep(0.,1.,tide.z*1.51-.255+delay);
 float loose=max(split,edge*.17+fleck*(.021+rim*.13));
 vec2 diff=xy-vec2(pointer.x-470.5,pointer.y-705.+viewport.z*viewport.y);
 float push=pointer.z*exp(-dot(diff,diff)*.000017);
 float pulse=.8*light.z+.45*light.w;
 // Branches follow a helical current with an independent depth for
 // each particle. As the wave recedes every ID returns to its own anchor.
 float band=floor(seed.z*5.)-2.;
 float theta=(.88+.19*band)*y+x*.44+t*(.71+.09*band)+band*1.63;
 vec2 curl=vec2(sin(theta+.64*wave),cos(.71*theta-x*.58+t*.38));
 vec2 drift=vec2(ripple,cos(x-y*.65-t*.61)+wave*.52);
 float lift=loose*(.68+.32*loose);
 float z=(depth-.44)*2.+loose*(seed.x-.5)*1.91;
 xy+=rand*(.29+edge*3.6+fleck*(2.+pulse)*3.);
 xy+=drift*(.54+rim*(3.1+pulse*4.2)+fleck*4.);
 xy+=lift*(curl*vec2(265.,159.)+drift*vec2(68.,111.)+vec2(112.*band,32.*band));
 xy+=loose*rand*(17.+seed.y*seed.y*146.)+loose*vec2(70.*sin(t+z*3.),-80.*z);
 // Gather the dispersed points into five evolving streams, each
 // retaining a continuous cross-section, fine turbulent rim and core.
 float lane=r.y*.0037+band*.9+.68*t+.00037*r.x*seed.y;
 float arc=lane+.54*sin(lane*1.42-t*.17)+.09*wave;
 float braid=sin(arc);
 float width=.035+.965*seed.y*seed.y*seed.y;
 vec2 ribbon=vec2(323.*braid+band*52.+.42*r.x*width,
    r.y*1.04+68.*cos(arc*1.69)+band*76.+.24*r.x*width);
 ribbon+=rand*width*(19.+seed.x*83.)+drift*(8.+seed.y*28.);
 float gather=smoothstep(.06,.99,split)*(.997-.88*fleck);
 xy=mix(xy,ribbon,gather);
 xy+=(vec2(diff.y,-diff.x)*1.42+diff*1.36+rand*61.)*push;
 xy*=1.+.18*lift*z+.07*push*z;
 vec4 surf;
 vec2 velocity=vec2(0.);
 float protect=(1.-smoothstep(63.,138.,abs(abs(r.x)-175.)))*(1.-smoothstep(31.,94.,abs(r.y+128.)))+
   (1.-smoothstep(107.,175.,abs(r.x)))*(1.-smoothstep(65.,131.,abs(r.y-278.)));
 float blur=0.;
 surf=vec4(0.);
 if(cinema.z>0.)transport(xy,z,velocity,uv,r,seed,protect,fleck,rand,surf,blur);
 else if(tide.y>0.)rippleField(xy,z,velocity,r,seed,rim,protect,t,fleck,surf);
 gl_Position=vec4(xy*vec2(2.,-2.)/viewport.xy,0.,1.);
 float lum=dot(samplePt.rgb,vec3(.32,.55,.13));
 vec3 blue=vec3(.03,.73,1.),pink=vec3(.64,.29,1.);
 if(light.y>.5){blue=vec3(1.,.57,.21);pink=vec3(.98,.32,.66);}
 if(light.y>1.5){blue=vec3(.14,1.,.69);pink=vec3(.22,.66,1.);}
 float side=smoothstep(.09,.93,uv.x+.11*ripple);
 vec3 tint=mix(mix(blue,pink,side),mix(vec3(1.,.55,.18),vec3(.18,.93,.93),side),morph.x*.92);
 float scatter=max(push,loose);
 float shimmer=sin(angle+t*(.83+seed.y)+y*.78);
 float fire=pow(max(0.,shimmer),6.)*fleck*(.18+.82*max(scatter,rim));
 float energy=smoothstep(.045,.82,lum);
 vec3 dye=mix(samplePt.rgb,tint*lum,.47+.26*rim);
 dye+=tint*energy*.23+vec3(.26,.44,.55)*max(0.,lum-.46);
 float a=.83+seed.x*.34+.075*shimmer;
 rare=fire+.22*surf.x+.29*surf.y;
 dye+=tint*(surf.x*.1+surf.y*.12);
 float scale=cloud.x*(.919+.12*seed.y+.03*energy+.017*z);
 gl_PointSize=max(1.2,(1.+blur*1.6)*scale*(1.+fire*1.4-scatter*.15));
 color=(dye*a+fire*tint*(.07+.36*energy))*(1.-scatter*.35);
 color=mix(color,tint*(lum*.94+.08)*(.56+.85*seed.y)+.47*fire*tint,scatter*.84);
 color*=cloud.y/(1.+4.*blur)*(.95+.079*pulse)*(1.+.18*morph.x+.45*scatter);
}`
export const pointFS=`#version 300 es
precision mediump float;
in vec3 color;
in float rare;
out vec4 result;
void main(){
 vec2 q=gl_PointCoord*2.-1.;
 float d=dot(q,q);
 float soft=max(0.,1.-d);
 float core=soft*soft;
 result=vec4(color*(core*soft*.47+core*core*core*core*core*.83+rare*(.19*core+2.1*core*core*core*core)),1.);
}`

export const bloomVS=`#version 300 es
out vec2 coord;
void main(){
 coord=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(coord*2.-1.,0.,1.);
}`
export const bloomFS=`#version 300 es
precision highp float;
uniform sampler2D radiance;
in vec2 coord;
out vec4 result;
void main(){
 vec3 src=textureLod(radiance,coord,0.).rgb;
 vec3 halo=textureLod(radiance,coord,2.35).rgb;
 vec3 mist=textureLod(radiance,coord,4.35).rgb;
 vec3 light=src*1.04+halo*.41+mist*mist*.89;
 light*=smoothstep(.0,.33,max(halo.r,max(halo.g,halo.b)))*.29+.79;
 light-=max(light-.79,vec3(0.))*.61;
 result=vec4(light,1.);
}`
