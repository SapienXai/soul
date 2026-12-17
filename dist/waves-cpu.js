// The software backend samples the same two wavefronts in material
// coordinates. Reuse one result and skip stationary points.
const {sin,cos,max,min,abs,exp}=Math
const smooth=x=>{x=max(0,min(1,x));return x*x*(3-2*x)}
export function current(grid=false){
 // The Canvas path shares the expensive wave functions between points.
 // Material-space samples never move between cells. Interpolate spatially
 // so a cell boundary cannot split a sheet or expose a sharp edge.
 const cache=grid?new Float32Array(60*106*5):null
 const local=new Float64Array(5)
 const result={x:0,y:0,light:0,blur:0}
 let time,u,spread,pull,variation,arc,sign,phase,curve,arcShift,front,returning
 function begin(t,tide,cinema){
  variation=cinema?.[0]||0
  curve=.57*sin(variation)
  phase=cinema?.[1]||0
  arc=cinema?.[2]||0
  arcShift=.48*cos(variation)
  front=1-.55*smooth((phase-.45)/.39)
  returning=phase*4.8
  sign=cinema?.[3]||1
  time=t
  u=tide[0]
  spread=tide[1]*(.42+.58*tide[3])
  pull=.86*spread
  if(cache&&arc>0){
   for(let j=0;j<106;j++)for(let i=0;i<60;i++)sample(i*941/59-470.5,j*1672/105-705,cache,5*(j*60+i))
  }
  return arc+spread>.00001
 }
 function sample(x,y,out,i){
   const forward=sign*(x*.9165+y*.4),cross=sign*(y*.9165-x*.4)
   const bend=sin(.0068*cross+.0019*forward+curve-1.84*phase)
   const path=forward+78*bend+37*sin(.013*cross+1.84*bend+arcShift)
   const at=phase-front*max(-.14,min(.14,.000312*path))
   const lift=smooth((at-.124)/.279)*smooth((.902-at)/.306)
   const crest=(at-.396)*13.8,echo=(at-.642)*14.6
   const near=exp(-.235*crest*crest),far=exp(-.264*echo*echo)
   const eddy=sin(.011*path+.007*cross+1.55*bend-5.2*phase+variation)
   const depth=.59*near*cos(crest)-.42*far*cos(echo)+lift*(.48+.16*eddy)
   const twist=near*sin(crest)-.77*far*sin(echo)+.31*lift*eddy
   const band=sin(cross*.015+curve+twist*1.25-phase*4)

   out[i]=lift;out[i+1]=depth;out[i+2]=twist;out[i+3]=band
   out[i+4]=.23*(near+far)+.17*(near*near+.59*far*far)
 }
 function move(x,y,a,b,c){
  const edge=min(1,(x*x*.000005+y*y*.0000027)**2)
  result.blur=0
  const along=x*.827+y*.562,across=y*.827-x*.562

  let dx=0,dy=0,light=0
  if(arc>0){
   // Same crest timing and perspective as the GPU, sampled analytically.
   const protect=1-.983*max(
    smooth((129-abs(abs(x-5)-175))/50)*smooth((82-abs(y+126))/25),
    smooth((193-abs(x-8))/47)*smooth((126-abs(y-244))/37))
   const guard=protect*(.27+.73*smooth(((x-6)**2/12996+(y-63)**2/19881-.02)/.98))
   if(cache){
    const fx=(x+470.5)*(59/941),fy=(y+705)*(105/1672)
    const ix=min(58,fx|0),iy=min(104,fy|0),j=(iy*60+ix)*5
    const u=fx-ix,v=fy-iy
    for(let k=0;k<5;k++){
     const i=j+k
     local[k]=(1-v)*((1-u)*cache[i]+u*cache[i+5])+v*((1-u)*cache[i+300]+u*cache[i+305])
    }
   }else sample(x,y,local,0)
   const lift=local[0],depth=local[1],twist=local[2],band=local[3]
   const cross=sign*(y*.9165-x*.4)
   const shell=smooth((x*x/138384+y*y/248004-.084)/1.14)
   const free=a>.937?1:smooth((c+.116*band-.816+.22*shell)/.093)
   const sheet=smooth((b-.42)/.2),lane=2*sheet-1
   const spray=smooth((b-.954)/.045)*free
   const w=arc*guard*((.18+.82*shell)*(.009+free*(.54+.44*sheet))+.44*spray*(1-.68*shell))
   const strand=cross*.018+.98*band+1.56*twist+returning+lane*.74
   const wave=sin(sign*(.9165*x+.4*y)*.008+strand*.73-5.1*phase)
   const crest=local[4]*1.25*(1+wave)
   const push=w*sign*(134*twist+lift*(49*band+54*lane+38*wave)+39*crest)
   const roll=w*sign*(66*depth+lift*(37*lane+72*sin(strand)+18*sin(2*strand))-36*crest*band)
   const z=max(-.315,min(.705,w*(depth*594+lift*(162*lane+32*(a-.5)+487*spray)+145*crest)/1360))
   const zoom=1/(1-z)
   const distance=z*(1-.95*spray)
   const drift=zoom*(1-1.34*spray*z)
   dx=x*distance*zoom+(.9165*push-.4*roll)*drift
   dy=y*distance*zoom+(.4*push+.9165*roll)*drift
   light=local[4]*(.63*w+.37*arc*guard*(.08+.92*shell))
   result.blur=smooth((abs(zoom-1)-.117)/1.133)*(.38+.62*b)
  }
  if(spread>0){
   const curl=.0077*y+.003*x+time*1.26+sin(along*.005-.003*across+time)
   const sway=sin(curl),bob=cos(curl)
   const ridge=smooth((sin(.033*across+.009*along+2.46*sway+time*.81)+.31)/1.19)
   const eye=smooth((129-abs(abs(x-5)-175))/50)*smooth((82-abs(y+126))/25)
   const lip=smooth((193-abs(x-8))/47)*smooth((126-abs(y-272))/37)
   const nose=((x-4)/114)**2+((y-68)/143)**2
   const anchor=(1-.86*(eye+lip))*(.61+.39*smooth((nose-.07)/.93))
   const peel=smooth((c+.33*edge-.74+spread*anchor*(.065+.29*ridge))*3.6)
   const sweep=spread*(.29+.71*edge)*(.05+.95*peel*b)
   const detach=spread*anchor*peel*(.34+.66*b)*(.32+.68*ridge)
   dx+=detach*(.19*x-.14*y+78*sway)
   dy+=detach*(.14*x+.12*y+54*bob)
   dx+=sweep*(110*sway-.14*y+.24*x*bob)
   dy+=sweep*(79*bob+.14*x+.24*y*bob)
   light+=sweep*.23
  }
  if(spread>0&&a>.937){
   const phi=(b<.5?-1:1)*(c*3.46-1.73)+u*3.6+.27*time
   const r=1.06+.15*sin(2*phi+9*u-time)+.28*(a-.937)*16
   dx+=pull*(345*r*sin(phi)-x-dx)
   dy+=pull*(479*r*cos(phi)-28-y-dy)
   light+=pull*.42
  }
  result.x=dx;result.y=dy;result.light=light
  return result
 }
 return {move,begin}
}
