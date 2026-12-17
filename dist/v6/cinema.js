// Material coordinates follow the animated mesh, including during speech.
// One front travels across the face. A slower wake follows toward the lens.
export const depthField=`
uniform vec4 cinema;
float envelope(float t){
 return smoothstep(.124,.403,t)*(1.-smoothstep(.596,.902,t));
}
vec4 billow(vec2 r){
 float phase=cinema.x,u=cinema.y;
 vec2 axis=cinema.w*vec2(.9165,.4);
 float along=dot(r,axis),across=dot(r,vec2(-axis.y,axis.x));
 float bend=sin(.0068*across+.0019*along+.57*sin(phase)-1.84*u);
 float path=along+78.*bend+37.*sin(.013*across+1.84*bend+.48*cos(phase));
 float lag=clamp(.000312*path,-.14,.14);
 float t=u-lag*(1.-.55*smoothstep(.45,.84,u));
 float lift=envelope(t);
 float crest=(t-.396)*13.8,echo=(t-.642)*14.6;
 float a=exp(-.235*crest*crest),b=exp(-.264*echo*echo);
 float eddy=sin(.011*path+.007*across+1.55*bend-5.2*u+phase);
 float height=.59*a*cos(crest)-.42*b*cos(echo)+lift*(.48+.16*eddy);
 float roll=a*sin(crest)-.77*b*sin(echo)+.31*lift*eddy;
 float seam=a*a+.59*b*b;
 return vec4(height,lift,roll,seam);
}`

export const cinemaGL=depthField+`
uniform highp sampler2D volume;
void transport(inout vec2 xy,inout float z,inout vec2 speed,vec2 uv,vec2 r,
 vec3 seed,float features,float extra,vec2 rand,out vec4 surf,out float blur){
 float u=cinema.y,amount=cinema.z;
 vec2 axis=cinema.w*vec2(.9165,.4),tangent=vec2(-axis.y,axis.x);
 vec4 f;
 float velocityZ=0.;
 if(morph.z>.5){
  f=textureLod(volume,uv,0.);
  velocityZ=f.y;
  float lag=clamp(dot(r,axis)*.000312,-.14,.14);
  f.y=envelope(u-lag*(1.-.55*smoothstep(.45,.84,u)));
 }else f=billow(r);
 vec2 nose=(r-vec2(6.,63.))/vec2(114.,141.);
 float guard=(1.-.983*features)*(.27+.73*smoothstep(.02,1.,dot(nose,nose)));
 float shell=smoothstep(.29,1.16,length(r/vec2(372.,498.)));
 float band=sin(dot(r,tangent)*.015+.68*sin(cinema.x)+f.z*1.25-u*4.);
 // The base follows the skin. Loose sheets fold in opposite directions
 // around it. Only a small population travels all the way to the lens.
 float loose=max(extra,smoothstep(.816-.22*shell,.909-.22*shell,seed.z+.116*band));
 float sheet=smoothstep(.42,.62,seed.y);
 float spray=smoothstep(.954,.999,seed.y)*loose;
 float weight=amount*guard*((.18+.82*shell)*(.009+loose*(.54+.44*sheet))+
                            .44*spray*(1.-.68*shell));
 float lane=2.*sheet-1.;
 float strand=dot(r,tangent)*.018+.98*band+1.56*f.z+u*4.8+lane*.74;
 float front=sin(dot(r,axis)*.008+strand*.73-5.1*u);
 float sweep=f.z*134.+f.y*(49.*band+lane*54.+38.*front);
 // Converge nearby trajectories into fine folds, then release together.
 float fold=sin(strand);
 float roll=f.x*66.+f.y*(lane*37.+72.*fold+18.*sin(2.*strand));
 // The same upward flow carries the wake back into the face.
 float crest=f.w*(.5+.5*front);
 sweep+=crest*39.;
 roll-=36.*crest*band;
 vec2 drift=weight*(axis*sweep+tangent*roll+rand*(1.3+2.8*seed.z)*f.y);
 // Perspective is relative to the live focal surface. At zero lift
 // projection exactly recovers the original animated point.
 float focal=1360.,range=focal-230.*z;
 float layer=f.y*(lane*162.+32.*(seed.x-.5)+487.*spray);
 float lift=clamp(weight*(f.x*594.+layer+crest*145.),-.315*range,.705*range);
 vec2 principal=vec2(0.,viewport.y*viewport.z);
 vec2 world=(xy-principal)*range/focal+drift;
 world-=spray*(lift/focal)*(.95*world+.39*drift);
 world+=(axis*(32.*f.y)+tangent*(18.*f.z))*(lift/focal);
 float zoom=range/(range-lift);
 xy=principal+world*(focal/(range-lift));
 z+=lift/230.;
 // Include the depth spring's measured velocity in the projected tangent.
 float zoomRate=weight*(568.*velocityZ+layer*(.52-u)*4.)/(range-lift);
 speed+=zoom*weight*(axis*(335.*f.x)-tangent*(178.*f.z))+(xy-principal)*zoomRate;
 blur=smoothstep(.117,1.25,abs(zoom-1.))*(.38+.62*seed.y);
 float glint=f.w*amount*guard*(.08+.92*shell);
 float ridge=1.-smoothstep(.0,.64,abs(fold+.39*f.z));
 float light=weight*(.24+.76*seed.x)*(.34*f.y+.45*abs(f.x)+1.34*ridge*f.y);
 surf=vec4(.56*glint,light,zoom-1.,weight*(.7*f.y+.3*f.w));
}`
