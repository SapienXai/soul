// Persistent Scatter uses its own current, independent of the depth pass.
// tide = linear character phase, scatter level, entrance/sleep, motion.
export const wavesGL=`
uniform vec4 tide;
void rippleField(inout vec2 xy,inout float z,inout vec2 speed,vec2 r,
 vec3 seed,float rim,float features,float time,float extra,out vec4 opticsWave){
 opticsWave=vec4(0.);
 float u=tide.x;
 float loose=tide.y*(.42+.58*tide.w);
 if(loose<.00001)return;
 float anchor=1.-.86*features;
 vec2 axis=vec2(.827,.562);
 vec2 tangent=vec2(-axis.y,axis.x);
 float along=dot(r,axis);
 float transverse=dot(r,tangent);
 float path=along+.18*abs(transverse)+67.*sin(.007*transverse+.001*along);
 float bend=sin(.0052*along-.003*transverse+1.18*time);
 float curl=.0077*r.y+.003*r.x+1.26*time+.84*bend;
 float sway=sin(curl),bob=cos(curl);
 float stream=sin(.017*path-1.53*time+1.65*sway);
 // The eyes and lip margins keep a dense core. Randomness controls the
 // fraction lifted, never the direction of the underlying current.
 float pick=seed.z+.093*stream+.074*bend;
 // Break off curved bands in Scatter only. The ridge follows the same
 // coordinates as the skin so the loose layer gathers without a seam.
 float ridge=0.,freedom=anchor;
 if(loose>0.){
  ridge=smoothstep(-.31,.88,sin(.033*transverse+.009*along+2.46*sway+time*.81));
  vec2 nose=(r-vec2(4.,68.))/vec2(114.,143.);
  freedom*=.61+.39*smoothstep(.07,1.,dot(nose,nose));
  pick+=loose*freedom*(.085+.37*ridge+.058*rim);
 }
 float peel=smoothstep(.75-.32*rim+.13*features,1.02-.13*rim,pick);
 peel=max(peel,extra);
 float mist=peel*(.18+.70*seed.y);
 float mobility=(.16+.84*anchor)*(.48+.52*rim);
 float strength=mobility*(.027+.96*mist);
 vec2 drift=vec2(sway+.31*stream,bob-.31*bend);
 vec2 orbit=vec2(-r.y,r.x)*.32;
 float spread=loose*(.76+.24*stream);
 vec2 offset=spread*(drift*vec2(125.,81.)+orbit*(.46+.29*bob)+.12*r);
 // A breathing undercurrent ties the loose particles to the moving skin.
 float undulate=loose*(.34+.66*rim)*anchor;
 xy+=drift*undulate*9.;
 if(loose>0.){
  float detach=loose*freedom*peel*(.34+.66*seed.y);
  vec2 fan=vec2(.19*r.x-.14*r.y,.14*r.x+.12*r.y);
  vec2 arc=fan+vec2(78.*sway+31.*stream,54.*bob-19.*bend);
  xy+=detach*(.32+.68*ridge)*arc;
  speed+=detach*vec2(97.*bob,-68.*sway);
 }
 float fall=spread*strength*(.61*bob+.42*stream);
 float distanceZ=fall;
 vec2 parallax=(r+vec2(61.*bend,-58.*sway))*.44;
 xy+=offset*strength+parallax*distanceZ;
 z+=distanceZ*1.59;
 speed+=strength*spread*vec2(147.*bob,-96.*sway);
 float lace=0.;
 // In the loose layer, lift narrow counter-rotating arcs along the
 // temples and under the chin. These currents belong to Scatter only.
 if(extra>.99&&loose>0.){
  float pull=.86*loose;
  float side=seed.z<.5?-1.:1.;
  float phi=side*(seed.x*3.46-1.73)+3.6*u+.27*time;
  float curve=phi+.086*sin(3.*phi+side*5.*u+time);
  float strand=fract(6.*seed.z);
  float angle=curve+side*.12*strand;
  float billow=sin(2.*angle+side*9.*u-.93*time+strand);
  float thickness=.085+.915*seed.y*seed.y*seed.y;
  float radius=1.04+.15*billow+.31*thickness+.11*strand;
  vec2 fringe=vec2(sin(angle)*345.,cos(angle)*479.)*radius;
  fringe.y+=viewport.y*viewport.z-28.;
  fringe+=vec2(54.*cos(3.*phi),111.*sin(phi*1.4+u*4.))*thickness;
  xy=mix(xy,fringe,pull);
  speed=mix(speed,vec2(cos(angle),-sin(angle))*419.,pull);
  lace+=pull*(1.-thickness)*(.57+.33*billow);
 }
 float sparkle=.7*spread*peel*(.28+.72*seed.x);
 opticsWave=vec4(.38*lace,.52*sparkle+.35*lace,distanceZ,spread*strength);
}
`
