// World units are 1/1024 of the visible height. Each current consists of a
// flexible spine, a rotating cross-section and a plume of entrained particles.
// Knots: x, y, radius, radiance, depth. No bitmap or facial surface is sampled.
const bands=[
 // Upper veil
 [1.25, .037,.28,[-680,-390,128,.2,-80],[-276,-510,93,.32,-50],[-102,-429,58,.73,45],[71,-407,116,.47,2],[215,-501,52,1,63],[431,-598,132,.35,-36],[800,-495,163,.45,70]],
 [1.45,-.026,.52,[-810,-305,118,.43,67],[-365,-236,94,.36,-65],[-198,-272,59,.98,22],[18,-312,63,.91,78],[187,-407,119,.83,30],[292,-597,123,.37,5]],
 [1.15,.028,.81,[-615,-568,90,.4,0],[-307,-332,84,.52,51],[-146,-258,98,.64,-27],[21,-272,105,.59,-32],[168,-225,69,.51,-4],[358,-194,98,.52,28],[718,-360,96,.31,-64]],
 // Light peeling off the brow
 [1.2,.029,.04,[-542,-293,91,.4,-22],[-294,-261,77,.39,-23],[-145,-194,42,.98,43],[-37,-168,60,.59,12],[59,-256,52,.76,31],[192,-371,48,.94,35],[376,-441,101,.2,-35]],
 [1,-.036,.39,[0,-316,53,.02,-55],[67,-210,72,.28,-9],[151,-196,44,.66,27],[265,-249,89,.67,25],[495,-214,128,.45,-56]],
 // Two quiet recesses, with unbounded currents crossing the lids
 [1,.051,.08,[-448,-192,79,.2,-35],[-263,-160,71,.42,-21],[-184,-122,32,.77,24],[-124,-108,23,.9,25],[-68,-113,30,.58,7],[-19,-141,64,.042,-40],[43,-193,55,.012,-25]],
 [1,-.046,.29,[12,-169,41,.011,-38],[48,-114,39,.28,9],[112,-106,26,.86,29],[167,-120,31,.86,31],[235,-155,66,.53,-13],[450,-87,92,.24,-32]],
 // The bridge breaks apart in the space between the two cheeks
 [1.05,.047,.18,[159,-351,54,.27,-42],[64,-233,43,.54,22],[7,-141,40,.4,44],[-10,-59,34,.41,53],[-19,9,28,.68,89],[-46,36,44,.12,59],[-134,37,85,.016,-13]],
 [.72,-.058,.03,[-135,93,78,.02,2],[-70,44,48,.2,44],[-14,19,23,.62,80],[24,12,31,.48,84],[58,-66,66,.09,-32],[78,-166,38,.01,-7]],
 // Cheekbone eddies
 [1.38,-.033,.45,[-720,169,112,.32,-22],[-355,34,112,.39,-53],[-231,-42,94,.66,-3],[-144,-16,66,.71,26],[-54,31,55,.14,28],[58,79,46,.016,-32]],
 [1.44,.035,.16,[-71,92,60,.021,17],[60,53,55,.15,24],[135,7,57,.6,25],[239,-54,80,.97,31],[368,-48,119,.54,-8],[679,115,157,.34,-35]],
 // The two banks separate and curl during speech
 [1.3,.044,.15,[-464,-16,104,.36,-34],[-246,28,86,.58,21],[-160,64,60,.54,40],[-85,100,36,.55,54],[-26,97,24,.84,60],[7,100,23,.69,57],[49,98,27,.71,54],[122,94,52,.24,31],[250,5,91,.38,-12],[479,-9,114,.31,-8]],
 [1.23,-.041,.42,[-424,148,133,.36,1],[-233,114,88,.57,-4],[-117,94,46,.32,21],[-44,121,27,.75,49],[23,123,24,.81,60],[98,96,45,.5,35],[206,46,70,.79,14],[392,118,84,.33,-41]],
 // Bass folds
 [1.53,.033,.61,[-659,109,95,.46,11],[-307,86,109,.49,-19],[-164,172,57,.84,28],[17,245,92,.47,31],[186,215,96,.69,23],[332,95,71,.78,43],[611,37,160,.25,-18]],
 [1.54,-.036,.11,[-479,306,144,.22,-24],[-255,314,79,.49,-6],[-94,282,89,.46,32],[41,206,62,.66,30],[188,150,67,.88,54],[364,181,95,.46,-47],[775,298,148,.32,5]],
 [1.8,.024,.34,[-800,482,152,.43,30],[-375,416,130,.59,-17],[-251,318,75,.61,-34],[-92,323,60,.8,28],[54,389,82,.65,22],[199,370,101,.71,0],[418,261,108,.36,-40],[744,357,198,.32,-2]],
 [1.52,-.029,.66,[-516,617,105,.45,31],[-286,501,103,.61,4],[-129,454,57,.67,50],[75,437,65,.69,21],[263,533,147,.62,-32],[579,479,91,.6,28]],
 // Broad deep water and out-of-focus plankton at the front
 [1.8,.017,.38,[-590,-618,306,.28,-143],[-162,-332,347,.24,-124],[62,-123,321,.18,-110],[29,119,330,.22,-132],[-124,341,395,.23,-122],[-347,682,298,.27,-111]],
 [1.2,-.022,.21,[390,-650,260,.22,144],[106,-334,300,.27,140],[-118,-40,268,.18,149],[60,216,339,.28,141],[195,625,417,.18,167]]
]
export const count=bands.length,N=112
const {sin,cos,exp,abs,sqrt,min,max,PI}=Math, clamp=x=>max(0,min(x,1))
function base(path,u,k){
 const p=u*(path.length-4), j=min(path.length-5,p|0),f=p-j
 const a=path[max(3,j+2)][k],b=path[j+3][k],c=path[j+4][k],d=path[min(j+5,path.length-1)][k]
 return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
}
export function particles(n){
 let seed=8541237
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const sum=bands.reduce((s,b)=>s+b[0],0), P=new Float32Array(n*8)
 for(let i=0;i<n;i++){
  let row=0,x=rand()*sum
  while(x>bands[row][0])x-=bands[row++][0]
  const u=rand(),g=rand()+rand()+rand()-1.5,group=rand(),loose=group<.32
  // Mixed sheets, flyaways and soft defocused grains.
  const tight=group>.77
  const v=loose?g*2.38:tight?Math.floor(rand()*8)/4-.88+.023*g:rand()*2-1
  const dz=(rand()+rand()-1)*(loose?1.4:tight?.048:.22)
  const size=.48+.31*rand()+.57*rand()**8+(loose?rand()**19*1.7:0)
  const light=(loose?.21:tight?.82:.6)*(.22+rand()**3*2.9)
  const speed=bands[row][1]*(.96+.16*v+.14*dz+.035*(rand()-.5))
  const k=i*8
  P[k]=row;P[k+1]=u;P[k+2]=v;P[k+3]=dz
  P[k+4]=size;P[k+5]=light;P[k+6]=speed;P[k+7]=rand()*6.283
 }
 return P
}
export function ocean(){
 const atlas=new Float32Array(count*N*12), path=new Float32Array(count*N*5)
 for(let j=0;j<count;j++)for(let i=0;i<N;i++)for(let k=0;k<5;k++)
  path[(j*N+i)*5+k]=base(bands[j],i/(N-1),k)
 // The third atlas strip carries both the surface normal and a radial
 // sound field. Radius increases by 8 world units per texel. All passes
 // read the same advancing crests, including points leaving the face.
 const hist=new Float32Array(180),crests=new Float32Array(180)
 const kicks=new Float32Array(180),surge=new Float32Array(180)
 const baseEcho=count*N*8
 let slow=0,fast=0
 let tick=-1
 function step(s){
  const {time:t,age,amp,high,talk,listen,think,jaw,round,wide,focus,press,tx,ty,motion,aspect}=s
  const {kick=0,chorus=0,shimmer=0,wavefront=0}=s
  const next=Math.floor(age*60)
  for(let k=max(tick+1,next-179);k<=next;k++){
   hist[k%180]=amp
   kicks[k%180]=kick
   surge[k%180]=wavefront
   fast+=(amp-fast)*.39;slow+=(fast-slow)*.072
   crests[k%180]=min(1,max(0,fast-slow)*2.35+.14*fast)*talk
  }
  for(let i=0;i<N;i++){
   const radius=8*i,lag=radius*.109
   const key=(next+180-(lag|0))%180
   const wave=crests[key]+(crests[(key+179)%180]-crests[key])*(lag%1)
   const wake=crests[(key+174)%180]
   const fade=min(1,motion)*clamp(1-radius/889)*(1-s.dissolve)
   const low=kicks[key],ring=surge[key]
   atlas[baseEcho+4*i+2]=fade*(wave+.42*low+1.06*ring)
   atlas[baseEcho+4*i+3]=fade*(wave-.64*wake+.98*(low-kicks[(key+174)%180])+.96*ring)
  }
  tick=next
  const breath=s.breath
  const drift=motion*(.7*sin(t*.72)+.4*sin(t*.31))
  const lean=motion*(.6*cos(t*.54)+.4*sin(t*.88))
  const blink=s.blink
  const pitch=.047*lean+.09*press*ty/420
  const yaw=.073*drift+.11*press*tx/230
  const f=focus*(1-s.dissolve), vague=1-f
  const ax=min(1.34,max(.79,aspect*2.03))
  for(let j=0;j<count;j++){
   const row=j*N
   for(let i=0;i<N;i++){
    const u=i/(N-1),a=row+i,h=a*5,o=a*4
    const x=path[h],y=path[h+1],w=path[h+2],e=max(0,path[h+3]),z=path[h+4]
    const dx=x-1,dy=y-111,r=sqrt(dx*dx+dy*dy)
    const delay=min(172,r*.104),k=(tick+180-(delay|0))%180
    const beat=hist[k]+(hist[(k+179)%180]-hist[k])*(delay%1)
    const pulse=beat*exp(-.0017*r)
    const map=x*.007+y*.004,tide=t*.58+map,phase=2*PI*u+j*.93
    const a1=sin(tide+.91*sin(y*.012-t*.5)),a2=cos(y*.012-.72*t+1.6*sin(map+.42*t))
    const b1=sin(x*.023+y*.007-t*.92+2.2*a1),b2=cos(y*.022-t*.64+x*.007+1.7*a2)
    const near=clamp((abs(y)-80)/168+abs(x)*.002)
    const delicate=j===5||j===6||j===11||j===12
    const freedom=(delicate?.155+.15*near+.23*vague:j===7||j===8?.25+.28*vague:.26+.69*near+.52*vague)*motion
    let X=x+(24*a2+15*a1+5*b2+9*sin(phase*2+t*.76))*freedom
    let Y=y+(24*a1+12*a2+6*b1+8*cos(phase*2.4-.71*t))*freedom
    // Two advected stream functions. Each nearby strand samples the
    // same curl, so filaments stay together as the eddies travel.
    const psi=X*.014+Y*.005-.59*t+.83*a2
    const phi=Y*.014-X*.005+.39*t+.58*a1
    const da=cos(psi)*sin(phi),db=sin(psi)*cos(phi)
    const eddy=freedom*(13+5*sin(.44*t+map))
    X+=eddy*(db+.357*da)
    Y+=eddy*(.357*db-da)
    let Z=z+freedom*(22*b1+21*a2)+15*pulse
    Y+=s.cant*x*.022-breath*4.4+lean*5+pitch*Z+3*s.nod
    X+=10*drift+yaw*Z
    const eye=j===5||j===6
    if(eye){
     const side=j===5?-1:1
     const lid=exp(-(((x-131*side)/74)**2))
     Y+=lid*(5*blink-6*listen-6*s.curiosity*(1+.45*side)-4*high+2*side*drift+4*sin(.58*t+side*.4)*motion)
     Z+=9*lid*listen
    }
    if(j===11||j===12){
     const lip=exp(-((x/83)**2)),upper=j===11
     Y+=lip*((upper?-8:31)*jaw+(upper?4:-5)*round+1.9*breath)
     X+=lip*x*(wide*.32-round*.45)
     Z+=lip*(19*round+jaw*7+3*s.warmth)
    }
    X=(X+(x*.047*pulse-.045*listen*x)+think*y*.12)*ax
    Y+=dy*.045*pulse-.026*listen*y-think*x*.18
    // As recognition ebbs, the inner filaments escape into the surrounding flow.
    const release=vague*vague*vague
    if(j>=5&&j<=12){
     X+=release*(38*sin(t*.59+phase*.45)+24*a1)
     Y+=release*(56*cos(t*.65+phase*.55)+17*b1)
    }
    // Displacements travel out through the existing three-dimensional
    // field. Keep brow and mouth banks anchored to the moving relief.
    const outer=near*(delicate?.16:1)
    const drive=outer*(.63*kicks[k]+1.24*surge[k]+.41*chorus)
    X+=drive*(.045*x+16*a1-9*b2)
    Y+=drive*(.042*y+15*a2+9*b1)
    Z+=drive*(32+22*a1)
    const px=X-tx,py=Y-ty
    const force=press*exp(-.000031*(px*px+py*py))
    X+=force*(.48*px-.53*py)
    Y+=force*(.48*py+.53*px)
    const plane=1+Z*.00055+breath*.012+s.lean*.57
    atlas[o]=X*plane;atlas[o+1]=Y*plane;atlas[o+2]=Z
    const glint=sin(phase*2.7-t*.86+.55*a1)+.42*s.ease*cos(phase+.55*t)
    const face=j>=5&&j<=12
    const fade=clamp(min(u,1-u)*9)
    const bright=(face?.21+.72*f:1.24)*(eye?.96+.25*listen:j===7||j===8?.62:1)
    const voice=1+.072*s.accent+pulse*(.8+1.05*exp(-r*.005))+high*.23
    atlas[o+3]=e*bright*fade*voice*(1.02+.33*glint+.18*b2+.13*a1+.55*force+.26*think)
    atlas[o+3]*=1+outer*(.31*chorus+.45*shimmer+.52*surge[k]+.19*kicks[k])
    const angle=phase*2.15+sin(phase*2.9+t*.7)*.66+t*.53+.62*a2+1.08*pulse
    const R=w*(delicate?.98+.47*vague+.16*a1+.16*pulse:.91+.24*b1+.23*a1+.47*vague+.22*think+.26*pulse)
    const m=o+count*N*4
    atlas[m]=R*(1+drive*.147);atlas[m+1]=delicate?1.14+.42*sin(t*.92+phase*1.6)+.2*b1:angle;atlas[m+2]=bands[j][2]+.18*a1+.12*b1+.09*sin(phase*3+t*.59)+.12*pulse;atlas[m+3]=(delicate?phase*1.7:phase*2.36)+1.3*b1+t*1.01
   }
   for(let i=0;i<N;i++){
    const o=(row+i)*4,m=o+count*N*8,l=i?o-4:o,r=i<N-1?o+4:o
    const ll=max(row*4,o-16),rr=min((row+N-1)*4,o+16)
    const vx=atlas[rr]-atlas[ll]+atlas[r]-atlas[l],vy=atlas[rr+1]-atlas[ll+1]+atlas[r+1]-atlas[l+1],len=sqrt(vx*vx+vy*vy)+.3
    atlas[m]=-vy/len;atlas[m+1]=vx/len
    if(j!==0){atlas[m+2]=len;atlas[m+3]=0}
   }
  }
  return atlas
 }
 return {step}
}


// The echo is sampled at a point’s current projected position, not the
// spine knot. This lets the light travel across the width of each ribbon.
export const soundField=`
vec2 echoAt(sampler2D water, vec2 delta) {
 float cell=clamp(length(delta)*.125,0.,${N-1}.);
 return texture(water,vec2((cell+.5)/${N}.,(${2*count}.+.5)/${3*count}.)).zw;
}`
export function echoAt(grid,x,y,slot){
 const cell=min(N-1.001,Math.sqrt(x*x+y*y)*.125)
 const index=N*count*8+(cell|0)*4+2+slot
 return grid[index]+(grid[index+4]-grid[index])*(cell%1)
}
