import {current} from '../waves-cpu.js'
// Reduced renderer for devices without WebGL 2. Render the same moving
// surface, shade it as two layers of particles and retain touch momentum
// on a coarser grid. All working buffers live across frames.
import {anatomicalHead} from '../v7/anatomy.js'
import {softwarePortrait} from '../portrait-cpu.js'
import {director} from './face.js'
const {floor,max,min,sin,cos,sqrt,exp}=Math
export function softwareMorph(canvas,images,depth,animate,clock){
 const drive=director()
 let reactive=false
 let phase,motion
 const quiet=[0,0,0,0]
 const base=document.createElement('canvas'),pen=base.getContext('2d',{alpha:false})
 const water=current(true)
 const veil=document.createElement('canvas'),halo=veil.getContext('2d',{alpha:false})
 // Resolve the low frequencies of the live mesh separately. This keeps
 // the eyelids legible even at the lowest particle budget.
 const soft=document.createElement('canvas'),skin=soft.getContext('2d')
 let fade
 const swayX=new Float32Array(1673),swayY=new Float32Array(942)
 const stride=17
 const points=new Float32Array(68000*stride),flow=new Float32Array(32*56*4)
 const prior=new Float32Array(flow.length)
 const currents=new Float32Array(flow.length/4)
 let seed=2117,frameA,frameB,count=0
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<points.length;i+=stride){
  const j=i/stride
  const x=points[i]=(j*.75487766625+.0021*random())%1
  const y=points[i+1]=(j*.569840291+.0021*random())%1
  points[i+2]=random();points[i+3]=random();points[i+4]=random()
  // Cache fractional cell coordinates. Rounding to a cell would tear
  // a visible checkerboard into the cheek as a touch crosses the grid.
  const gx=min(30.999,max(0,x*32-.5)),gy=min(54.999,max(0,y*56-.5))
  points[i+5]=4*(floor(gy)*32+floor(gx))
  points[i+7]=gx-floor(gx);points[i+8]=gy-floor(gy)
  points[i+6]=min(1,min(x,1-x)*12,min(y,1-y)*11)
  const fx=points[i+7],fy=points[i+8]
  points[i+7]=(1-fx)*(1-fy);points[i+8]=(1-fx)*fy
  points[i+9]=fx*(1-fy);points[i+10]=fx*fy
  const rx=x*941-470.5,ry=y*1672-705
  points[i+11]=min(1,(rx*rx*.0000048+ry*ry*.0000026)**2)
  points[i+15]=floor(y*1672);points[i+16]=floor(x*941)
  points[i+14]=exp(-((rx/204)**2+((ry+296)/113)**2))
  points[i+13]=exp(-(((Math.abs(rx)-209)/163)**2+((ry-107)/142)**2))
  points[i+12]=points[i+4]>.88?points[i+4]**13*172:0
 }
 function control(v,w,h,d,g){
  reactive=!!v.compare86
  phase=clock.sample(v.age)
  motion=min(1,v.motion)
  const [id,a]=phase
  const p=drive(v,w,h,d,g,id,a,v.rest||0)
  p.eyes[0]=max(p.eyes[0],min(1,p.tone[3]*2))
  p.smile[1]+=.12*p.tone[0]
  p.look[2]+=.13*(p.browArc[0]+p.browArc[1])
  p.breath[3]=p.mandible[0]
  return p
 }
 function update(p){
  const [dt,touch,vx,vy]=p.force
  const [spin,hold,age,pulse]=p.gesture
  prior.set(flow)
  const awake=motion*(1-p.tone[3])
  const swell=awake*(.022*p.breath[2]+.042*p.emotion[3]+.01*p.expression[1])
  const lift=awake*(25*p.expression[0]-27*p.emotion[1])
  const turn=awake*(.026*p.emotion[0]+.038*p.emotion[2])
  const decay=exp(-6.8*dt),s=sin(10*dt)/10,c=cos(10*dt)
  for(let i=0;i<flow.length;i+=4){
   const px=((i/4)%32+.5)*941/32,py=(floor(i/128)+.5)*1672/56
   const x=px-p.pointer[0],y=py-p.pointer[1],rx=px-470,ry=py-705
   const arc=.009*ry+.004*Math.abs(rx)+p.flow[0]*.94+.52*p.breath[2]
   const ridge=sin(.018*Math.abs(rx)+.008*ry+1.9*sin(arc))
   const source=exp(-11*ridge*ridge)*(.48+.33*cos(arc*2.6)+.19*p.tone[1]+.17*p.vital[2])
   currents[i/4]+=(source-currents[i/4])*min(1,dt*7)
   const rim=min(1,(rx*rx*.000005+ry*ry*.0000027)**2)
   let ax=(rx*swell-ry*turn)*rim,ay=(ry*swell+rx*turn+lift)*rim
   if(touch+pulse>.001){
    const dist=sqrt(x*x+y*y)
    const eye=((Math.abs(rx-5)-175)/140)**2+((ry+126)/82)**2
    const lip=((rx-8)/190)**2+((ry-206)/98)**2
    const mask=(.14+.64*rim)*min(1,max(0,(min(eye,lip)-.16)*.7))
    const a=touch*exp(-.000026*dist*dist),angle=a*spin*(.48+hold*.65)
    currents[i/4]+=p.hand[1]*a*dt*7
    const wave=(dist-515*age)*.015,ring=pulse*exp(-wave*wave)*60/max(58,dist)
    const rad=cos(angle)*(1+.29*a)-1+ring,tan=sin(angle)*(1+.29*a)
    ax+=mask*(rad*x-tan*y+.18*vx*a);ay+=mask*(rad*y+tan*x+.18*vy*a)
   }
   const dx=prior[i]-ax,dy=prior[i+1]-ay
   const l=i%128?i-4:i,r=i%128<124?i+4:i
   const up=i<128?i:i-128,dn=i+128>=flow.length?i:i+128
   const ux=prior[i+2]+dt*55*(prior[l]+prior[r]+prior[up]+prior[dn]-4*prior[i])
   const uy=prior[i+3]+dt*55*(prior[l+1]+prior[r+1]+prior[up+1]+prior[dn+1]-4*prior[i+1])
   flow[i]=ax+decay*(dx*c+(ux+6.8*dx)*s)
   flow[i+1]=ay+decay*(dy*c+(uy+6.8*dy)*s)
   flow[i+2]=decay*(ux*c-(146*dx+6.8*ux)*s)
   flow[i+3]=decay*(uy*c-(146*dy+6.8*uy)*s)
  }
 }
 function render(ctx,frame,p,[id,amount],q){
  update(p)
  const tide=clock.waves(motion,p.tone?.[3]||0)
  const moving=water.begin(p.flow[0],tide,clock.cinema(motion))
  amount=tide[2]
  const W=canvas.width,H=canvas.height,d=min(W/855,H/1586)
  const resolution=.264*sqrt(q)
  const w=4*floor(W/d*resolution*.5),h=4*floor(H/d*resolution*.5)
  if(!frameA||base.width!==w||base.height!==h){
   base.width=w;base.height=h;frameA=pen.createImageData(w,h)
   veil.width=w/2;veil.height=h/2;frameB=halo.createImageData(w/2,h/2)
  }
  const out=frameA.data,mist=frameB.data,pixels=frame.data
  const t=p.flow[0],rest=p.tone[3]
  count=floor(points.length*q/stride)
  amount=max(amount,rest)
  out.fill(0);mist.fill(0)
  for(let i=0;i<1673;i++)swayX[i]=sin(t+(i-705)*.008)
  for(let i=0;i<942;i++)swayY[i]=cos(t+(i-470.5)*.012)
  const veilStrength=(1-min(1,amount*3))*(1-.16*p.pointer[2])
  const unit=w*d/W,a=cos(p.pose[2]),b=sin(p.pose[2])
  const warmth=.19*p.emotion[1]+.13*p.expression[1]-.17*p.expression[0]
  const cool=.19*p.expression[0]+.11*p.emotion[2]+.09*p.emotion[0]
  const greenShift=.13*p.emotion[0]+.13*p.emotion[3]
  const tint=p.light[1],warm=p.tone[0],hueA=min(1,.25*warm+.94*id)
  const wide=min(2.5,max(0,W/d-835)/450)
  const [joy,drive,thought,phase]=reactive?p.radiant:quiet
  const [tiltX,tiltY,key]=reactive?p.sceneLight:quiet
  const beat=sin(phase),sway=1.6+2.4*drive+2.8*p.mind[3]*p.tone[1]+2.2*p.mind[1]
  for(let i=0;i<count*stride;i+=stride){
   const u=points[i],v=points[i+1],z=points[i+2],r=points[i+3],j=points[i+4],cell=points[i+5]
   const k=4*(floor(v*frame.height)*frame.width+floor(u*frame.width))
   const lum=.33*pixels[k]+.52*pixels[k+1]+.15*pixels[k+2]
   const x=u*941-470.5,y=v*1672-705
   // The middle sheet stays anchored. Only the spray and displaced
   // band require exact crest transport on slow software renderers.
   const anchored=q<.5&&tide[1]===0&&z<=.937&&j<(reactive&&q<.34?.61:.48)
   const delta=moving&&!anchored?water.move(x,y,z,r,j):null
   let mix=0,sx=0,sy=0
   if(amount>.01){
    const band=floor(r*7)-3
    const alpha=.00364*y+.86*band+.74*t
    const lane=alpha+.49*sin(1.4*alpha-t*.36)
    const free=min(1,max(0,amount*1.84-.42+.22*sin(y*.0023+x*.0044+t*.32)+.097*(z-.5)+y*.00018))
    mix=free*free*(3-2*free)
    sx=286*sin(lane)+band*33+.43*x*j*j+(z-.5)*78
    sy=y+68*cos(lane)+band*34+.24*x*j*j
    if(rest>0){
     sx+=(x*1.6+(z-.5)*230-sx)*rest
     sy+=(y*1.6+(j-.5)*240-sy)*rest
    }
   }
   const edge=points[i+11],swish=edge*sway
   const drift=1+wide*edge*(.15+.85*z)
   const q00=points[i+7],q01=points[i+8],q10=points[i+9],q11=points[i+10]
   const dx=q00*flow[cell]+q01*flow[cell+128]+q10*flow[cell+4]+q11*flow[cell+132]
   const dy=q00*flow[cell+1]+q01*flow[cell+129]+q10*flow[cell+5]+q11*flow[cell+133]
   const j0=cell/4
   const tintWave=(q00*currents[j0]+q01*currents[j0+32]+q10*currents[j0+1]+q11*currents[j0+33])*motion*edge
   const air=j>.947?points[i+13]*p.vital[1]*(.26+.72*z)*(1-amount):0
   const lift=j>.966?max(0,swayX[points[i+15]]*.48+swayY[points[i+16]]*.52)**2*edge*motion*(1-amount):0
   const depth=reactive?edge*(z-.5):0
   const stream=thought*points[i+14]*(.5+.5*swayX[points[i+15]])
   const glow=joy*points[i+13]*(.83+.17*beat)
   const X=w*.5+unit*(depth*30*tiltX+stream*12*(r-.5)+glow*.01*x)+air*unit*x*.38+lift*unit*(x*.24-y*.16)+(delta?unit*delta.x:0)+unit*drift*((a*x-b*y)*(1-mix)+mix*sx+dx*(.8+.39*j)+swayX[points[i+15]]*swish)
   const Y=h*.422+unit*(depth*26*tiltY-stream*11*j-3*glow)-air*unit*68+lift*unit*(y*.24+x*.16)+(delta?unit*delta.y:0)+unit*((a*y+b*x)*(1-mix)+mix*sy+dy*(.8+.39*j)+swayY[points[i+16]]*swish)
   if(X<1||X>w-3||Y<1||Y>h-3)continue
   const index=4*(floor(Y)*w+floor(X)),fx=X-floor(X),fy=Y-floor(Y)
   const hue=tint===1?1-u:tint===2?.08:.12+.65*u
   const rr=(1-hueA)*hue+hueA*(1.16-u),gg=.88-.39*hue+id*(.36*u-.14),bb=(1-id)+id*(.18+.86*u)
   const power=(1-(.42+.39*(1-q))*veilStrength*(1-edge))*(.92+.14*j)*(.90+.11*id)*(1-.47*mix)*(1-rest*.97)*(points[i+6]*(1-mix)+mix)
   const blur=max(.52*depth*depth,lift*.61,air*.52,delta?delta.blur:0)
   const pearl=glow*29+stream*34+key*(u-.5)*16*edge+(delta?delta.light*66:0)+tintWave*22+16*lift+49*air
   const gleam=(mix*20+pearl+(j>.88?max(0,sin(t*1.21+z*6.28))**12*points[i+12]:0))*power+(j>.97?rest*300:0)
   const red=glow*19*power+(.48*pixels[k]+(rr*.8+warmth)*lum)*power+rr*gleam
   const green=(.51*pixels[k+1]+(gg*.86+greenShift)*lum)*power+gg*gleam
   const blue=(.44*pixels[k+2]+(bb*.83+cool)*lum)*power+bb*gleam
   // Defocused light falls primarily into the half-resolution layer.
   const haze=1.68+blur*.94,crisp=(.87+.19*q)*(1-blur)
   const lx=floor(X*.5),ly=floor(Y*.5)
   const low=4*(ly*w*.5+lx),ox=X*.5-lx,oy=Y*.5-ly
   for(let n=0;n<4;n++){
    const li=low+4*((n&1)+(n>>1)*w*.5)
    const m=(n&1?ox:1-ox)*(n&2?oy:1-oy)*haze
    mist[li]+=red*m;mist[li+1]+=green*m;mist[li+2]+=blue*m;mist[li+3]=255
    const at=index+4*((n&1)+(n>>1)*w)
    const f=(n&1?fx:1-fx)*(n&2?fy:1-fy)*crisp
    out[at]+=red*f;out[at+1]+=green*f;out[at+2]+=blue*f;out[at+3]=255
   }
  }
  pen.putImageData(frameA,0,0);halo.putImageData(frameB,0,0)
  ctx.fillStyle='#020516';ctx.fillRect(0,0,W,H)
  ctx.globalCompositeOperation='lighter'
  ctx.drawImage(veil,0,0,W,H);ctx.drawImage(base,0,0,W,H)
  if(veilStrength>.001){
   if(!fade||soft.width!==frame.width||soft.height!==frame.height){
    soft.width=frame.width;soft.height=frame.height
    fade=skin.createRadialGradient(0,0,.22,0,0,1)
    fade.addColorStop(0,'#fff');fade.addColorStop(.48,'#ffffffed');fade.addColorStop(1,'#fff0')
   }
   skin.putImageData(frame,0,0)
   skin.save()
   skin.translate(soft.width*.5,soft.height*.428)
   skin.scale(soft.width*.49,soft.height*.353)
   skin.globalCompositeOperation='destination-in'
   skin.fillStyle=fade
   skin.fillRect(-2,-2,4,4)
   skin.restore()
   ctx.save()
   ctx.translate(W*.5,H*.422);ctx.rotate(p.pose[2])
   ctx.globalAlpha=(.43+.46*(1-q))*veilStrength
   ctx.drawImage(soft,-470.5*d,-705*d,941*d,1672*d)
   ctx.restore()
  }
  // A low-density layer of optical filaments prevents a rectangular
  // outline when a wide landscape display extends beyond the portrait.
  if(rest<.93){
   ctx.save()
   ctx.translate(W*.5,H*.422);ctx.scale(d,d)
   // Sparse light on the same cell field as the particles.
   if(motion>0){
    ctx.strokeStyle='#aadcff'
    ctx.globalAlpha=(.22+.09*p.vital[2])*(1-amount)*motion
    ctx.lineWidth=1.45
    ctx.beginPath()
    for(let i=0;i<flow.length;i+=4){
     const x=((i/4)%32+.5)*941/32-470.5,y=(floor(i/128)+.5)*1672/56-705
     if(Math.abs(x)<260||i%12)continue
     const u=x+flow[i],v=y+flow[i+1],len=currents[i/4]*25
     ctx.moveTo(u,v);ctx.lineTo(u-len*sin(.005*y+.45*t),v+len)
    }
    ctx.stroke()
   }
   for(let i=0;i<58;i++){
    const side=i%2?1:-1
    const guide=(i%7)*.48+.53*t,trail=17*sin(t*.61+i*1.75)
    const offset=(i%9)*15+24*sin(guide)
    const radius=360+offset+amount*92*sin(t+i)+motion*16*sin(guide*.7+.9*p.breath[2])
    const x=side*radius,y=60+70*cos(i*1.2+.4*t)
    ctx.globalAlpha=(.14+.09*sin(t+i))*(1-rest)*(1-.63*amount)
    ctx.strokeStyle=side<0
     ?'rgb('+Math.round(70+185*id)+','+Math.round(218-42*id)+','+Math.round(250-161*id)+')'
     :'rgb('+Math.round(173-106*id)+','+Math.round(134+86*id)+',255)'
    ctx.lineWidth=i%6===0?2.7:1.24
    ctx.beginPath()
    ctx.moveTo(x*.57,-695+offset)
    ctx.bezierCurveTo(x*1.24,-552+trail,x*.78,-272+offset,x,y)
    ctx.bezierCurveTo(x*1.17,470+trail,side*(175+offset),520+trail,side*(-123+offset),906)
    ctx.stroke()
   }
   ctx.restore()
  }
  ctx.globalCompositeOperation='source-over'
 }
 return {...softwarePortrait(canvas,images[0],anatomicalHead(false),depth,control,animate,{other:images[1],clock:{sample:()=>phase},render}),get particles(){return count},backend:'Canvas 2D',morph:true,modern:true}
}
