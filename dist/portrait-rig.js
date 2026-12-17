// The surface is authored in the reference portrait's 941 x 1672 space.
// Independent loops for upper/lower lids and for each lip keep eyelids
// in front of the eyeball and allow complete /m/, /p/ and /b/ contact.
const {sin,cos,min,max,abs,exp,pow,hypot}=Math
const clamp=x=>min(1,max(0,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const bell=x=>exp(-x*x)
const curve=(x,points)=>{
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i]
  if(x<=b[0])return a.slice(1).map((v,j)=>v+(b[j+1]-v)*clamp((x-a[0])/(b[0]-a[0])))
 }
 return points.at(-1).slice(1)
}
// The canthi, lash margins and the mouth seam are digitized on the
// neutral V5.4 plate. Values are in portrait space, independent of DPI.
const eyes=[
 [[211,585,585],[224,579,590],[236,574,596],[251,568,600],[269,564,603],[283,562,604],[300,561,604],[315,562,603],[331,564,601],[344,569,600],[360,578,598],[375,591,600],[387,603,603]],
 [[560,604,604],[575,590,600],[590,579,599],[605,571,601],[620,566,602],[636,563,603],[650,563,604],[665,564,604],[680,568,603],[695,573,601],[706,577,597],[718,582,593],[733,588,588]]
]
const line=[[330,933],[340,936],[355,940],[370,944],[385,947],[410,949],[430,949],[450,951],[468,953],[482,954],[495,952],[511,949],[530,948],[550,947],[565,946],[580,943],[595,940],[610,935],[623,931],[635,930]]
export function head(fine=false){
 const vertices=[],indices=[]
 let row=0,cols=0
 for(let x=0;x<=941;x=min(x+((x>=156&&x<788)?(fine?3:4):(fine?8:10)),941)){
  const isLeft=x<476,dx=x-478,ax=abs(dx),dEye=x-(isLeft?297:645)
  const [top,bottom]=curve(x,eyes[isLeft?0:1]),[seam]=curve(x,line)
  const gap=bottom-top
  const norm=(x-479)/144,lip=pow(max(0,1-norm*norm),.98)
  const start=vertices.length/16
  function point(y,ocular,mouth){
   // Ellipsoidal cranium with localized nasal, orbital, malar and mental relief.
   const cranium=bell(dx/364)*bell((y-648)/498)
   const socket=bell(dEye/99)*bell((y-575)/75)
   const cheek=bell((ax-196)/119)*bell((y-740)/115)
   const chin=bell(dx/144)*bell((y-1108)/96)
   const muzzle=bell(dx/150)*bell((y-938)/84)
   const nose=bell(dx/53)*bell((y-695)/147)*74+bell(dx/71)*bell((y-786)/55)*70
   const orbitalRim=bell(dEye/124)*bell((y-494)/58)
   const lipPad=bell(dx/122)*(bell((y-seam+21)/23)*11+bell((y-seam-23)/26)*14)
   const eyeY=y-(isLeft?574:575)
   const cap=Math.sqrt(max(0,103**2-dEye*dEye-eyeY*eyeY))
   const orbit=cap*bell(dEye/81)*bell(eyeY/56)
   const z=.21*orbit+cranium*234+cheek*53+chin*61+muzzle*36+82*bell(dx/297)*bell((y-923)/250)
     +nose-27*socket+orbitalRim*15+lipPad
   const hair=smooth((hypot(dx/370,(y-651)/513)-.895)/.24)
   const eyelid=ocular<0?1-smooth((top-y-5)/55):ocular>1?bell((y-bottom)/44):1
   const brow=bell(dEye/134)*bell((y-(485+dEye*(isLeft?.12:-.12)))/52)*smooth(ax/80)
   const j=smooth((y-855)/220)*(1-smooth((y-1120)/245))*bell(dx/280)
   const u=abs(y-seam),low=mouth>=1
   const stretch=bell((x-482)/167)*bell(u/96)
   const corner=bell((abs(x-479)-125)/75)*bell(u/70)*smooth(ax/65)
   const open=lip*bell(u/(low?104:61))
   const hinge=low?j*smooth(u/93):0
   vertices.push(x,y,z,hair,top,bottom,ocular,eyelid,brow,cheek,stretch,corner,mouth,open,hinge,chin)
  }
  // Keep topology identical across columns, including zero-area seams.
  for(let k=0;k<34;k++)point((top-114)*k/34,-1,-1)
  for(let k=0;k<22;k++)point(top-114*(1-k/22),-1+k/22,-1)
  for(let k=0;k<=8;k++)point(top+gap*k/8,k/8,-1)
  for(let k=1;k<=16;k++)point(bottom+92*k/16,1+k/16,-1)
  for(let k=1;k<=23;k++)point(bottom+92+(seam-bottom-202)*k/23,2,-1)
  for(let k=1;k<=22;k++)point(seam-110+5*k,2,-1+k/22)
  point(seam,2,1)
  for(let k=1;k<=28;k++)point(seam+5*k,2,1+k/28)
  for(let k=1;k<=42;k++)point(seam+140+(1672-seam-140)*k/42,2,2)
  row=vertices.length/16-start
  if(cols++)for(let i=start;i<start+row-1;i++)indices.push(i-row,i,i+1,i-row,i+1,i-row+1)
  if(x===941)break
 }
 return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices),rows:row}
}

// Hair currents are cubic splines in the portrait's resting coordinates.
// Each small strand has independent depth, width, phase and drift.
const ribbons=[
 [332,243,164,38,87,134,-76,-100],
 [426,204,196,81,176,47,209,-84],
 [454,179,629,7,895,149,967,228],
 [601,121,802,-4,910,166,1142,117],
 [176,262,143,438,-57,415,5,721],
 [247,323,180,414,25,503,-35,472],
 [106,465,51,711,173,696,148,879],
 [70,479,-97,880,325,922,151,1274],
 [-56,680,-1,945,377,1093,98,1330],
 [755,250,747,425,861,448,1036,435],
 [802,443,962,587,926,403,1084,483],
 [809,548,857,683,1004,494,983,814],
 [861,635,773,813,1030,873,982,1064],
 [928,850,900,1104,462,1119,443,1365],
 [980,911,794,1225,633,1077,557,1360],
 [214,1001,483,1428,-78,1237,-42,1490],
 [305,1124,435,1288,326,1394,10,1373],
 [910,1101,708,1339,772,1515,-33,1588],
 [1065,1050,696,1183,716,1513,70,1504],
 [1071,1280,645,1350,921,1620,316,1739]]
export function strands(n=13200){
 let seed=15051
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const data=new Float32Array(n*16)
 for(let i=0;i<n;i++){
  const id=Math.floor(rnd()*ribbons.length),strand=Math.floor(rnd()*7)
  const w=rnd()**3,z=rnd(),o=(strand-3)*7
  data.set([...ribbons[id],rnd(),(rnd()-.5)*(13+192*w)+o,(rnd()-.5)*(13+192*w)-o,
   (.023+.036*rnd())*(id%3===0?-1:1),z,rnd()**4,rnd()*6.283,strand+.37*id],i*16)
 }
 return data
}

// Pairs of vertices form a tapered translucent strip. Adjacent fibers
// share a root but their ends have different drag, depth and curl.
export function filaments(){
 let seed=73291
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const vertices=[],indices=[]
 const sections=58
 for(let id=0;id<ribbons.length;id++){
  const path=ribbons[id]
  for(let i=0;i<9;i++){
   const w=i<2?2.1+rand()*3.8:.76+.81*rand(),phase=rand()*6.283
   const offset=(rand()-.5)*84,depth=rand(),sweep=(rand()-.5)*47
   for(let step=0;step<=sections;step++){
    let index=vertices.length/16
    for(let sign of [-1,1]){
     vertices.push(...path,step/sections,offset,sweep,sign*w,-1-depth,phase,.55+randSeed(i,id)*.35,id*.415)
    }
    if(step)indices.push(index-2,index-1,index,index,index-1,index+1)
   }
  }
 }
 return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}
}
function randSeed(i,id){return .5+.5*sin(i*51.3+id*37.9)}
