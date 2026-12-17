import {current} from './waves-cpu.js'
// CPU fallback. Sample the software renderer's own pixel buffer before
// presentation. No readback of a display canvas, no worker transfers.
import {head} from './portrait-rig.js'
import {control} from './portrait.js'
import {softwarePortrait} from './portrait-cpu.js'
const {floor,max,min,sin,cos,sqrt,exp}=Math
export function softwareMorph(canvas,images,depth,animate,clock){
 let motion=1
 const pose=(v,...args)=>{motion=v.motion;return control(v,...args)}
 const buffer=document.createElement('canvas'),pen=buffer.getContext('2d',{alpha:false})
 const water=current()
 const veil=document.createElement('canvas'),haze=veil.getContext('2d',{alpha:false})
 let target,glow,seed=2117,activeCount=0
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const dots=Array.from({length:47000},(_,i)=>[(i*.75487766625)%1,(i*.569840291)%1,random(),random(),random()])
 function render(ctx,frame,p,[id,amount],q){
  const tide=clock.waves(motion,p.tone?.[3]||0)
  const moving=water.begin(p.flow[0],tide,clock.cinema(motion))
  amount=tide[2]
  const W=canvas.width,H=canvas.height,d=min(W/855,H/1586)
  const resolution=.258*sqrt(q)
  const w=4*floor(W/d*resolution*.5),h=4*floor(H/d*resolution*.5)
  if(!target||buffer.width!==w||buffer.height!==h){
   buffer.width=w;buffer.height=h;target=pen.createImageData(w,h)
   veil.width=w/2;veil.height=h/2;glow=haze.createImageData(w/2,h/2)
  }
  const out=target.data,pixels=frame.data
  const t=p.flow[0],count=floor(dots.length*q)
  activeCount=count
  out.fill(0);glow.data.fill(0)
  const unit=w*d/W
  const a=cos(p.pose[2]),b=sin(p.pose[2])
  for(let i=0;i<count;i++){
   const [u,v,z,r,j]=dots[i]
   const k=4*(floor(v*frame.height)*frame.width+floor(u*frame.width))
   const lum=.33*pixels[k]+.52*pixels[k+1]+.15*pixels[k+2]
   const x=u*941-470.5,y=v*1672-705
   const delta=moving?water.move(x,y,z,r,j):null
   const dx=x-p.pointer[0]+470.5,dy=y-p.pointer[1]+705
   const push=p.pointer[2]>.0001?p.pointer[2]*exp(-.000015*(dx*dx+dy*dy)):0
   let mix=0,sx=0,sy=0
   if(amount>.01){
    const band=floor(r*5)-2
    const alpha=.0037*y+.91*band+.68*t+.00046*x*j
    const lane=alpha+.47*sin(1.42*alpha-t*.17)
    const free=min(1,max(0,amount*1.47-.23+.16*sin(y*.006+x*.004)+.27*(z-.5)))
    mix=free*free*(3-2*free)
    sx=315*sin(lane)+band*48+.43*x*j*j+(z-.5)*112
    sy=y*1.05+67*cos(lane*1.69)+band*82+.27*x*j*j
   }
   const X=w*.5+(delta?unit*delta.x:0)+unit*((a*x-b*y)*(1-mix)+mix*sx+push*(1.5*dy+dx+65*(r-.5))+sin(t+y*.008)*3)
   const Y=h*.422+(delta?unit*delta.y:0)+unit*((a*y+b*x)*(1-mix)+mix*sy+push*(1.5*dx-dy+61*(j-.5))+cos(t+x*.012)*3)
   if(X<1||X>w-3||Y<1||Y>h-3)continue
   const index=4*(floor(Y)*w+floor(X)),fx=X-floor(X),fy=Y-floor(Y)
   const tone=p.light[1]
   const hue=tone===1?1-u:tone===2?.08:.18+.63*u
   const rr=(1-id)*hue+id*(1.13-u),gg=.87-.36*hue+id*(.38*u-.12),bb=(1-id)+id*(.22+.83*u)
   const power=(.76+.52*j)*(1.06+.17*id)*(1-.31*mix)
   const gleam=(delta?delta.light*94:0)+mix*19+(j>.60?max(0,sin(t*1.21+z*6.28))**12*j**13*165:0)
   const red=(.41*pixels[k]+rr*(.82*lum+gleam))*power
   const green=(.46*pixels[k+1]+gg*(.98*lum+gleam))*power
   const blue=(.41*pixels[k+2]+bb*(.82*lum+gleam))*power
   const low=4*(floor(Y*.5)*w*.5+floor(X*.5))
   const ox=X*.5-floor(X*.5),oy=Y*.5-floor(Y*.5)
   for(let n=0;n<4;n++){
    const li=low+4*((n&1)+(n>>1)*w*.5)
    const m=(n&1?ox:1-ox)*(n&2?oy:1-oy)*1.73
    glow.data[li]+=red*m;glow.data[li+1]+=green*m;glow.data[li+2]+=blue*m;glow.data[li+3]=255
    const at=index+4*((n&1)+(n>>1)*w)
    const f=(n&1?fx:1-fx)*(n&2?fy:1-fy)*2.06
    out[at]+=red*f;out[at+1]+=green*f;out[at+2]+=blue*f;out[at+3]=255
   }
  }
  pen.putImageData(target,0,0);haze.putImageData(glow,0,0)
  ctx.fillStyle='#020516';ctx.fillRect(0,0,W,H)
  ctx.globalCompositeOperation='lighter'
  ctx.drawImage(veil,0,0,W,H)
  ctx.drawImage(buffer,0,0,W,H)
  ctx.globalCompositeOperation='source-over'
 }
 return {...softwarePortrait(canvas,images[0],head(),depth,pose,animate,{other:images[1],clock,render}),morph:true,get particles(){return activeCount}}
}
