// Use the same UV seams as the V5.4 portrait so a sealed mouth stays
// watertight. Structural edits fail loudly if the source rig changes.
import {atlasVS as baseVS,atlasFS as baseFS} from '../morph-gl.js'
import {muscles} from './face.js'
function adapt(source,edits){
 for(const [from,to] of edits){
  if(!source.includes(from))throw Error('Incompatible face geometry')
  source=source.replace(from,to)
 }
 return source
}
const controls='uniform vec4 '+Object.keys(muscles).join(',')+',mind,tone;'
export const atlasVS=adapt(baseVS,[
 // Keep high-energy expressions within the surface's range of motion.
 ['22.*lips.z-46.*lips.y','17.*lips.z-32.*lips.y'],
 ['-15.*stretch','-11.4*stretch'],
 ['+7.*lips.y+12.*side*smile.z','+5.*lips.y+8.*side*smile.z'],
 ['turn*20.*grief','turn*14.*grief'],
 ['85.+24.*lips.y-9.*lips.z','73.+16.*lips.y-7.*lips.z'],
 ['d.y*lower*soften*core','d.y*lower*soften*core*.55'],
 ['compression=inertia.w*6.3+muscle.w*8.8','compression=inertia.w*4.2+muscle.w*6.2'],
 ['float side=p.x<476.?-1.:1.;','float side=smoothstep(440.,516.,p.x)*2.-1.;'],
 ['float aim=look.y*.18','float aim=look.y*.14'],
 ['(cap-baseCap)*smoothstep(0.,24.,h)','clamp(cap-baseCap,-14.,14.)*smoothstep(0.,29.,h)'],
 ['brow*(18.*look.z+side*12.*look.w)','brow*(13.*look.z+side*9.*look.w)'],
 ['float lateral=dx','float lightSlope=dx'],
 ['contour=vec4((lateral*pose.x','contour=vec4((lightSlope*pose.x'],
 ['out vec3 anchor;',controls+'layout(location=5) in vec4 tissue;out vec3 anchor;out vec3 model;'],
 ['float blink=sat(eyes.x+eyes.y*side);',`
 float hemi=smoothstep(-53.,53.,dx);
 float blink=mix(lids.x,lids.y,hemi);
 float extra=mix(lids.z,lids.w,hemi);
 float pull=mix(lidsLow.x,lidsLow.y,hemi);
 float irisLift=mix(lidsLow.z,lidsLow.w,hemi);`],
 ['squint=eyes.z+.038*cheek','squint=pull-.135*extra+.02*cheek'],
 ['p.y+=aim;',`p.y+=aim;
 p.y-=irisLift*(1.-blink)*layer*b.w*min(4.,h*.099);
 p.z+=b.w*(1.-layer)*2.7*blink*smoothstep(5.,35.,h);`],
 ['float tail=bell',`float archControl=mix(mix(browArc.x,browArc.y,hemi),mix(browArc.z,browArc.w,hemi),smoothstep(100.,242.,ax));
 p.y-=brow*4.1*archControl;
 p.z+=brow*(archControl*3.1+2.4*pull);
 float tail=bell`],
 ['float lower=sat(d.x)',`
 float nasal=mix(nose.x,nose.y,hemi),curl=mix(nose.z,nose.w,hemi);
 float liftCheek=mix(malar.x,malar.y,hemi),puff=mix(malar.z,malar.w,hemi);
 p.y-=c.y*3.6*liftCheek+fold*4.8*curl+nostril*1.55*nasal;
 p.x+=side*(flare*3.9*nasal+nostril*2.7*nasal+c.y*6.*puff);
 p.z+=c.y*(6.2*liftCheek+14.*puff)+flare*3.8*curl;
 float lower=sat(d.x)`],
 ['float height=lips.x*','float height=oralPose.y*'],
 ['p.z-=arc*(8.+.033*max(0.,y-980.));',`
 // The condylar axis sits behind the lip plane. Rotate the lower jaw
 // about that axis, then translate it slightly forward as it opens.
 float angle=mandible.x*.168;
 // Allow a little travel of the joint before the chin swings down.
 float slide=mandible.x*mandible.x;
 vec2 pivot=vec2(732.-7.*slide,-74.+17.*slide);
 vec2 rotated=pivot+rotation(-angle)*(p.yz-pivot);
 float bone=mix(d.z,tissue.x,.35)*(1.-.12*c.w);
 // One jaw drives the masseter, while the jawline gradually decouples
 // from the neck. The nasolabial bands lift toward each cheek bone.
 float arcLift=liftCheek+.24*smile.y+.11*lips.z;
 p.xy+=tissue.y*arcLift*vec2(side*5.7,-8.8);
 p.z+=tissue.y*(5.*arcLift+3.1*puff);
 p.z+=tissue.z*(2.8*liftCheek+2.9*blink);
 p.xy+=tissue.w*vec2(-side*3.1*mandible.x,3.8*mandible.x);
 p.z-=tissue.w*2.9*mandible.x;
 p.yz=mix(p.yz,rotated,bone);
 p.z+=bone*(23.*mandible.x+12.*mandible.y+7.*slide);
 p.x+=bone*13.*(mandible.w-mandible.z);
 p.y-=d.w*(3.*chin.x-4.5*chin.w);`],
 ['p.y+=d.z*breath.w*56.-d.w*2.*smile.x;','p.y-=d.w*2.*smile.x;'],
 ['-d.z*breath.w*18.',''],
 ['vec2 lag=mix',`
 float turnUp=mix(commissure.x,commissure.y,hemi)-mix(commissure.z,commissure.w,hemi);
 float dimple=mix(lateral.x,lateral.y,hemi);
 float widen=mix(lateral.z,lateral.w,hemi);
 float seal=mix(labial.z,labial.w,hemi);
 float parted=smoothstep(.001,.09,oralPose.y)*(1.-oralPose.x);
 p.y-=cornerWeight*c.w*(6.*turnUp+2.8*dimple);
 p.x+=side*c.w*(4.6*widen+4.*turnUp-3.*labial.x);
 p.z-=c.w*8.*dimple;
 p.z+=core*(upperBand+lowerBand)*(8.*labial.y+5.*labial.x-5.*seal);
 p.y+=core*(upperBand*2.2*chin.y-lowerBand*2.2*chin.z);
 p.y+=parted*core*(lowerBand*4.*mix(vermilion.z,vermilion.w,hemi)-upperBand*3.*mix(vermilion.x,vermilion.y,hemi));
 vec2 lag=mix`],
 // A blink closes on one curved surface, including at oblique angles.
 ['float squeeze=bell',`float lidZ=clamp((b.x+meet*h-a.y)*.26,-8.,8.);
 p.z+=lidZ*b.w*blink;
 float squeeze=bell`],
 ['anchor=vec3(project',`model=p;
 anchor=vec3(project`],
 ['edge,0.),p.z);','edge,0.),p.z-(p.x-470.5)*sin(pose.x)-(p.y-705.)*sin(pose.y));']
])
export const atlasFS=adapt(baseFS,[
 ['in vec3 anchor;',controls+'in vec3 anchor;in vec3 model;'],
 ['vec2 axis=look.xy+vec2(-side*(.48+2.28*focusRig.x),0.);','vec2 axis=(side<0.?gaze.xz:gaze.yw)+vec2(-side*(.48+2.28*focusRig.x),0.);'],
 ['2.1+speech.z*6.1','2.1+oralPose.w*6.1'],
 ['.37+.39*speech.y','.37+.39*oralPose.z'],
 ['float area=abs',`
 vec3 normal=normalize(cross(dFdx(model),dFdy(model))+vec3(0.,0.,.001));
 float front=abs(normal.z);
 float ear=smoothstep(.34,.91,glow.x);
 vec3 keyDir=normalize(vec3(-.42+pose.x+.38*sceneLight.z,-.51+pose.y-.12*sceneLight.y,1.));
 float relief=dot(normal,keyDir)-.79;
 float sheen=pow(max(0.,dot(normal,normalize(keyDir+vec3(0.,0.,1.)))),18.);
 float ridge=pow(max(0.,1.-front),1.38);
 float damp=(1.-ear)*(1.-smoothstep(.42,1.,morph.y));
 float mouthMask=bell((model.x-478.)/162.)*bell((model.y-952.)/68.);
 float eyeMask=bell((abs(model.x-470.)-174.)/96.)*bell((model.y-577.)/56.);
 float skin=damp*(1.-.81*eyeMask)*(1.-.82*mouthMask);
 // Opposed key and rim lights track the sculpted surface during rotation.
 float rimLight=pow(max(0.,dot(normal,normalize(vec3(.78,-.22,.48)))),3.);
 vec3 bounce=mix(vec3(.17,.57,1.),vec3(1.,.47,.11),mixFace);
 float tissueGlow=.5+.5*sin(.013*model.y+.004*model.x-flow.x*1.19+2.4*tone.z);
 float cheekPad=bell((abs(model.x-478.)-212.)/134.)*bell((model.y-727.)/133.);
 col*=1.+skin*(.25*relief+.046*sheen+.053*rimLight);
 col+=skin*bounce*(.042*rimLight+.044*tissueGlow*cheekPad*(.52+tone.z+mind.z));
 col+=vec3(.08,.14,.2)*skin*ridge;
 float glancing=bell((model.x-478.-220.*sin(flow.x*.68+model.y*.004))/146.);
 col+=skin*cheekPad*bounce*(.026*vital.z+.046*glancing*(.62+.38*vital.x));
 if(ball){
  float radius=length(iris);
  vec2 glintAxis=cornealReflection(iris,side);
  float shine=bell(length(glintAxis)*.22)+.31*bell(length(glintAxis+vec2(10.,2.))*.42);
  shine*=(.91+.44*focusRig.w+.14*sceneLight.w)*smoothstep(.02,.16,uv.z)*(1.-smoothstep(.84,.99,uv.z));
  vec3 irisColor=mix(vec3(.08,.78,1.),vec3(1.,.62,.24),mixFace);
  col+=irisColor*(.14*bell((radius-23.)*.22)+.21*bell((radius-18.)*.16))*(1.-shut);
  col+=vec3(.83,.97,1.)*shine*(1.-smoothstep(.12,.85,shut))*.85;
 }
 float area=abs`],
 ['coords=vec4(floor(packedXY)/255.,fract(packedXY));',
  'coords=morph.z>1.5?vec4(anchor.xy,0.,1.):vec4(floor(packedXY)/255.,fract(packedXY));'],
 ['col*min(1.24,pow(area,.85))','col*min(1.36,pow(area,.94))']
])
