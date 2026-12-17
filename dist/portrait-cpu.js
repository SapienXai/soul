import {landmark} from './registration.js'
// Reduced mesh for browsers without a WebGL 2 context. Project the same
// 3D surface column by column, then interpolate the texture along each
// scanline. Keep the eyelids and separate lip margins at full resolution.
const {cos,sin,exp,abs,min,max,floor,ceil,sqrt}=Math
const unit=x=>min(1,max(0,x))
const bell=x=>exp(-x*x)
const smooth=x=>unit(x)**2*(3-2*unit(x))
export function softwarePortrait(canvas,image,mesh,depth,control,animate,pair){
 const particles=pair?.render?pair:null
 const ctx=canvas.getContext('2d',{alpha:false})
 const plate=document.createElement('canvas')
 const surface=plate.getContext('2d',{alpha:false,willReadFrequently:true})
 const iw=plate.width=image.naturalWidth,ih=plate.height=image.naturalHeight
 surface.drawImage(image,0,0)
 const first=surface.getImageData(0,0,iw,ih).data
 let second
 if(pair){
  surface.drawImage(pair.other,0,0,iw,ih)
  second=surface.getImageData(0,0,iw,ih).data
 }
 const {vertices:data,rows,weights}=mesh
 const columns=[]
 const end=data.length/16-rows
 // Reserve the finer horizontal grid for the orbit and lip contours.
 const spacing=x=>x<150||x>788?(particles?3:2):particles?4:3
 for(let i=0;;i=min(end,i+rows*spacing(data[i*16]))){
  const points=[]
  for(let j=0;j<rows;j++){
   const k=16*(i+j),x=data[k],y=data[k+1]
   const side=x<476?-1:1,ax=abs(x-478),r=(x-479)/144
   const eye=data[k+6],mouth=data[k+12]
   // Little of the dense rig survives at the software particle resolution.
   // Keep the eyelid and lip loops intact. Thin the smooth areas only.
   if(particles&&j!==rows-1&&(eye<0||eye>1)&&abs(mouth)>.001&&mouth!==1){
    const stride=y<406||y>1110?4:2
    if(j%stride)continue
   }
   const inner=bell((ax-114)/72)*bell((y-499)/45)
   const edge=.91*smooth((max(abs(x-470.5)/470,abs(y-836)/836)-.81)/.19)
   const oval=exp(-7.9*r**4)*(1+.81*r*r)*(1-.95*smooth((abs(r)-.58)/.27))
   const [dx,dy,dz,lag]=pair?landmark(x,y):[0,0,0,0]
   points.push({k,x,y,side,inner,r,edge,eye,mouth,oval,dx,dy,dz,lag,blend:0,
    edgeLip:mouth>1?smooth((mouth-1)/.14)*(1-smooth((mouth-1.14)/.41)):0,
    thorax:smooth((y-1040)/370)*(1-edge)*11,
    lipShape:(1+.22*r*r)*(1-.42*smooth((abs(r)-.65)/.35)),
    neck:bell((y-1278)/164)*bell((x-478)/183),
    lipWeight:data[k+13]*unit(mouth)*bell((x-479)/89)*
     (.74*(951-y+.00038*(x-479)**2)*bell((y-951)/19)*bell((mouth-1)*4)+2*bell(r*2.9)),
    nostril:bell((ax-44)/26)*bell((y-808)/24),
    turn:bell((abs(x-482)-165)/86)*bell((y-939)/81),
    iris:(1-smooth((abs(x-(side<0?297:645))-37)/35))*smooth((data[k+5]-data[k+4]-9)/33),
    bridge:mouth===1,px:0,py:0,u:x,v:y})
  }
  columns.push({points,row:1,lip:points.findIndex(pt=>pt.bridge)})
  if(i===end)break
 }
 // At the lowest tier these outer columns project less than two pixels
 // apart. Keep the denser cuts through both eyes and the entire lip seam.
 const compact=columns.filter(({points},i)=>{
  const x=points[0].x
  return !i||i===columns.length-1||i%2===0||x>180&&x<770&&i%3===1
 })
 let grid=columns
 let quality=1,frame,w,h,scale,feather
 function resize(q=quality){
  quality=q
  grid=q<.42?compact:columns
  const width=canvas.clientWidth,height=canvas.clientHeight
  if(!width||!height)return
  const factor=min(devicePixelRatio*1.1,2,sqrt(1450000/(width*height)))*sqrt(particles?max(.38,q):q)
  canvas.width=Math.round(width*factor);canvas.height=Math.round(height*factor)
  scale=min(canvas.width/855,canvas.height/1586,particles?.282*sqrt(q):.93)
  w=plate.width=ceil(941*scale);h=plate.height=ceil(1672*scale)
  frame=surface.createImageData(w,h)
  if(particles)return
  feather=document.createElement('canvas')
  feather.width=w;feather.height=h
  const mask=feather.getContext('2d')
  const grad=mask.createLinearGradient(0,0,w,0)
  grad.addColorStop(0,'#020514');grad.addColorStop(.19,'transparent')
  grad.addColorStop(.81,'transparent');grad.addColorStop(1,'#020514')
  mask.fillStyle=grad;mask.fillRect(0,0,w,h)
  const ends=mask.createLinearGradient(0,0,0,h)
  ends.addColorStop(0,'#020514');ends.addColorStop(.12,'transparent')
  ends.addColorStop(.82,'transparent');ends.addColorStop(1,'#020514')
  mask.fillStyle=ends;mask.fillRect(0,0,w,h)
 }
 function project(p,id=0){
  const {pose,eyes,smile,look,lips,breath,muscle,emotion,expression,flow,focusRig,sceneLight,elastic}=p
  const [yaw,pitch,,lean]=pose,[open,round,wide]=lips
  const [curious,joy,thought,shock]=emotion,[grief,pride]=expression
  const cy=cos(yaw),sy=sin(yaw),cx=cos(pitch),sx=sin(pitch)
  const height=open*(particles?73+16*round-7*wide:85+24*round-9*wide)
  const width=(particles?17*wide-32*round:22*wide-46*round)+10*smile[1]-4*open
  const shift=350*p.speech[3]+smile[2]*(3+5*open)
  const weight=(1-.6*round)*(1-.31*open)
  const purse=round*(1.59-.59*round),lipEase=smooth((open-.1)/.47)
  const volume=p.vital?.[0]||0,exo=p.vital?.[1]||0
  for(const col of grid){
   col.row=1
   for(const pt of col.points){
    const {x,y,k,r,edge,side,inner,eye,oval}=pt
    const cheek=side<0?muscle[0]:muscle[1]
    const top=data[k+4],bottom=data[k+5],blink=unit(eyes[0]+side*eyes[1])
    const shut=min(1,blink+(1-blink)*(eyes[2]+.038*cheek+side*(.041*thought-.051*curious+.033*pride)))
    const meet=.841-.037*cheek+.016*side*smile[2]-.096*joy-.061*pride
    const track=(2.42-1.59*unit(eye))*focusRig[1]-2.05*unit(eye)*focusRig[2]
    const lid=((meet-unit(eye))*shut*(bottom-top)+(track+.18*look[1])*(1-blink)*smooth((bottom-top)/28))*data[k+7]
    if(eye>=0&&eye<=1&&bottom-top>1){
     const follow=pt.iris*(1-smooth((shut-.32)/.62))
     const center=side<0?297:645,cy=side<0?574:575
     const x0=x-center,y0=y+lid-cy
     const z0=sqrt(max(1,10404-x0*x0-y0*y0))
     const az=(look[0]-(.48+2.28*focusRig[0])*side)/102,el=look[1]/102
     const rotX=sqrt(1-az*az),rotY=sqrt(1-el*el)
     const rx=rotX*x0-az*z0,ry=rotY*y0-el*(az*x0+rotX*z0)
     const pupil=1-eyes[3]*(1-smooth((rx*rx+ry*ry-100)/576))
     pt.u=x+follow*(pupil*rx-x0)
     pt.v=max(top+.5,min(bottom-.5,y+lid+follow*(pupil*ry-y0)))
    }
    const brow=data[k+8]*(1-.38*shut),lift=data[k+9],corner=data[k+11],jaw=data[k+14]
    const shape=pt.lipShape*(1-purse)+oval*purse
    const gap=data[k+13]*height*shape
    const stretch=smile[1]*.75+cheek*.34+wide*.23
    let u=x-470.5+data[k+10]*(width*r+shift)
    u+=corner*(side*(7*wide-11*round+6*smile[1]+5*joy-4*grief)+4.5*smile[2])
    u+=side*(lift*cheek*6+brow*3*look[2]-inner*(6*thought+3*grief))
    let v=y-705+lid-brow*(18*look[2]+side*12*look[3])
    v+=inner*(7*thought-25*grief-5*shock-4*look[2])-lift*(11*cheek+4*smile[1])
    v+=weight*(pt.turn*20*grief+corner*(-10.8*joy+3.8*thought-7.2*side*pride))
    v+=corner*(7*open-15*stretch+7*round+12*side*smile[2])
    v+=gap*(unit(pt.mouth)-.192-.067*p.speech[0]-.163*round)-data[k+13]*(5.8*wide-3.2*round)
    v+=lipEase*pt.lipWeight
    v+=jaw*breath[3]*60.3-data[k+15]*(5*grief+3*thought)
    const neck=pt.neck
    v+=breath[2]*pt.thorax-neck*(4.8*p.respiration[1]+3.4*breath[3])
    const nova=id-id*(1-id)*pt.lag
    pt.blend=.32*nova+.68*smooth((nova-.035)/.93)
    u+=nova*pt.dx
    v+=nova*pt.dy
    let z=data[k+2]+nova*pt.dz-93-jaw*breath[3]*18+22*round*data[k+10]
    u+=side*(1.8*pt.nostril*breath[2]+2.6*volume*lift)
    v+=data[k+10]*(.91*exo-.86*volume)*(1-open)-1.4*volume*lift
    z+=volume*(5.7*lift+2.4*pt.nostril)
    if(weights){
     const j=k/4,lift=weights[j+1]*(cheek+.24*smile[1]+.11*wide)
     const bone=weights[j],angle=.168*breath[3]
     u+=5.7*side*lift-3.1*side*weights[j+3]*breath[3]
     v+=bone*(angle*(z+167)-60.3*breath[3])-8.8*lift
     z+=bone*(41*breath[3]-angle*(y-732))+5*lift+weights[j+2]*(2.8*cheek+2.9*blink)
    }
    const tissue=elastic[side<0?0:1]
    u+=side*((1.65*lift+2.8*corner)*tissue-2.4*elastic[2]*jaw)
    v-=tissue*(3.7*lift+4.2*corner)
    const edgeLip=pt.edgeLip
    v+=elastic[3]*edgeLip*6.7+elastic[2]*(jaw*6.5+data[k+15]*2.2)
    z+=tissue*lift*5.1+elastic[3]*edgeLip*8.3-elastic[2]*jaw*4.5
    const z1=z*cy-u*sy,z2=z1*cx-v*sx
    const lens=(1+lean)/(1-.00048*(z2-z))
    const air=data[k+3]*(1-edge)
    pt.px=((u*cy+z*sy)*lens+breath[0]+air*(6*sin(y*.007+flow[0]*.73)+15*p.trail[2]))*(1-edge)+(x-470.5)*edge
    pt.py=((v*cx+z1*sx)*lens+breath[1]+air*(6*cos(x*.008+flow[0]*.56)+12*p.trail[3]))*(1-edge)+(y-705)*edge
    const plane=max(-1.3,min(1.2,(z2-78)/195))*(1-edge)
    pt.px+=sceneLight[0]*29*plane;pt.py+=sceneLight[1]*21*plane
    pt.px=(pt.px+470.5)*scale
    pt.py=(pt.py+705)*scale
   }
  }
 }
 function raster(p){
  const dst=frame.data,key=p.light[0]*(1+.064*p.emotion[3]-.052*p.expression[0])
  const grade=[1+.087*p.emotion[1]-.06*p.expression[0]+.054*p.expression[1],
   1+.047*p.emotion[0]+.037*p.emotion[1],1+.089*p.expression[0]+.067*p.emotion[2]-.038*p.emotion[1]]
  const dental=p.speech[2],round=p.lips[1],wide=p.lips[2]
  const highlightX=6.4-.57*p.look[0]+19*p.pose[0]+6.9*(p.sceneLight[2]+p.sceneLight[0])
  const highlightY=-6.6-.57*p.look[1]+14*p.pose[1]+5.3*p.sceneLight[1]
  const shine=(1-smooth((p.eyes[0]-.16)/.67))*(.78+.37*p.focusRig[3])
  const line=2.1+6.1*dental+1.55*wide-9.4*round-1.9*p.emotion[3]-p.pose[1]*17
  for(let y=0;y<h;y++){
   let x0=0,u0=0,v0=0,depth0=0,gap0=0,du0=0,dv0=0,w0=0
   for(const col of grid){
    const points=col.points
    while(col.row<points.length-1&&points[col.row].py<y+.5)col.row++
    const a=points[col.row-1],b=points[col.row]
    const t=unit((y+.5-a.py)/max(.00001,b.py-a.py))
    const x1=a.px+(b.px-a.px)*t,u1=a.u+(b.u-a.u)*t,v1=a.v+(b.v-a.v)*t
    const du1=a.dx+(b.dx-a.dx)*t,dv1=a.dy+(b.dy-a.dy)*t,w1=a.blend+(b.blend-a.blend)*t
    const top=points[col.lip-1].py
    const gap1=(points[col.lip].py-top)/scale,depth1=(y+.5-top)/scale
    const keyAt=key*(1+.127*p.sceneLight[2]*(u1-470)/470)
    const endX=min(w,ceil(x1-.5))
    const inv=1/max(.001,x1-x0)
    for(let x=max(0,ceil(x0-.5));x<endX;x++){
     const s=(x+.5-x0)*inv
     let u=max(0,min(iw-1.001,u0+s*(u1-u0)-.5))
     const vy=v0+s*(v1-v0)-.5
     let v=max(0,min(ih-1.001,vy))
     let amount=w0===w1?w0:w0+s*(w1-w0)
     const uB=amount>0?max(0,min(iw-1.001,u+du0+s*(du1-du0))):0
     const vB=amount>0?max(0,min(ih-1.001,v+dv0+s*(dv1-dv0))):0
     // Fully transformed regions only need one bilinear texture sample.
     let plateData=first
     if(amount>=1){plateData=second;u=uB;v=vB;amount=0}
     const offset=4*(y*w+x)
     const gap=gap0+(gap1-gap0)*s
     const z=depth0+(depth1-depth0)*s,bottom=gap-z
     if(gap>.15&&z>-.7&&bottom>-.7){
      const ax=abs(u-479+1.35+17*p.pose[0])
      const shade=(.52+.48*smooth(z/9))*(.59+.41*smooth(bottom/7))*(1-.33*smooth((ax-42)/86))
      const tooth=ax<35?abs(ax-17.5)/17.5:ax<63?abs(ax-49)/14:ax<86?abs(ax-74.5)/11.5:min(1,abs(ax-96)/10)
      const incisor=ax<35?.52:ax<63?-1.65:-.46
      const edge=line+incisor+gap*(.19+.16*round)-.00062*ax*ax-2.9*tooth**4-z
      const upper=(1-.34*smooth((tooth-.87)/.13))*smooth((edge+1.5)/3)*smooth((gap-.75)/6.25)*(1-smooth((ax-75)/34))*(1-smooth((round-.48)/.44))
      const tone=205-31*tooth**3-59*smooth(edge/17)-.006*ax*ax
      const tongue=smooth((gap*(.38+.34*p.speech[1])-bottom+5-.002*ax*ax)/15)
      const wall=shade*(1-upper),enamel=shade*upper*tone
      const mix=smooth((min(z,bottom)+.7)*.41)*smooth(gap*.53)
      const idx=4*((v|0)*iw+(u|0))
      const idB=4*((vB|0)*iw+(uB|0))
      for(let c=0;c<3;c++){
       const a=plateData[idx+c],skin=amount>0?a+(second[idB+c]-a)*amount:a
       const oral=c===0?wall*(38+78*tongue)+enamel+6:c===1?wall*(9+35*tongue)+.94*enamel+2:wall*(18+34*tongue)+.89*enamel+3
       dst[offset+c]=(1-mix)*skin+mix*oral
      }
     }else{
      const i=u|0,j=v|0,du=u-i,dv=v-j
      const idx=4*(j*iw+i),next=idx+4*iw
      const A=(1-du)*(1-dv)*keyAt,B=du*(1-dv)*keyAt,C=(1-du)*dv*keyAt,D=du*dv*keyAt
      if(amount===0){
       dst[offset]=(plateData[idx]*A+plateData[idx+4]*B+plateData[next]*C+plateData[next+4]*D)*grade[0]
       dst[offset+1]=(plateData[idx+1]*A+plateData[idx+5]*B+plateData[next+1]*C+plateData[next+5]*D)*grade[1]
       dst[offset+2]=(plateData[idx+2]*A+plateData[idx+6]*B+plateData[next+2]*C+plateData[next+6]*D)*grade[2]
      }else{
       const iB=uB|0,jB=vB|0,fx=uB-iB,fy=vB-jB
       const other=4*(jB*iw+iB)
       for(let c=0;c<3;c++){
        const k=idx+c,l=next+c
        let color=plateData[k]*A+plateData[k+4]*B+plateData[l]*C+plateData[l+4]*D
        const m=other+c,n=m+4*iw
        const target=((second[m]*(1-fx)+second[m+4]*fx)*(1-fy)+(second[n]*(1-fx)+second[n+4]*fx)*fy)*keyAt
        const diff=target-color
        color+=amount*diff+(.57/255)*amount*(1-amount)*diff*diff
        dst[offset+c]=color*grade[c]
       }
      }
     }
     if(shine>0&&vy>543&&vy<606){
      const center=(u0+s*(u1-u0))<476?297:645
      const xx=u0+s*(u1-u0)-center-highlightX,yy=vy-574-highlightY
      const d=xx*xx+yy*yy
      if(d<94){
       const glint=shine*exp(-d*.064)
       dst[offset]+=126*glint;dst[offset+1]+=161*glint;dst[offset+2]+=176*glint
      }
     }
     dst[offset+3]=255
    }
    du0=du1;dv0=dv1;w0=w1
    x0=x1;u0=u1;v0=v1;depth0=depth1;gap0=gap1
   }
  }
  if(!particles)surface.putImageData(frame,0,0)
 }
 const colors=[['#41dffc','#9068fc'],['#ffaf75','#ed78ff'],['#49ffc5','#2b89ff']]
 const dust=Array.from({length:540},(_,i)=>[cos(i*90.33),sin(i*172.16),sin(i*97.34)])
 function paint(v){
  if(!frame)return
  const W=canvas.width,H=canvas.height
  const p=control(v,W,H,depth(),animate(v))
  const phase=pair?.clock?.sample(v.age)
  project(p,phase?.[0]);raster(p)
  if(particles)return particles.render(ctx,frame,p,phase,quality)
  ctx.fillStyle='#020514';ctx.fillRect(0,0,W,H)
  ctx.save();ctx.translate(W*.5,H*.422);ctx.rotate(p.pose[2])
  ctx.drawImage(plate,-w*.5,-705*scale)
  ctx.drawImage(feather,-w*.5,-705*scale)
  ctx.restore()
  ctx.globalCompositeOperation='lighter'
  const weight=v.theme===0?phase?.[0]||0:0
  const lights=weight>0?['rgb('+Math.round(65+190*weight)+','+Math.round(223-60*weight)+','+Math.round(252-179*weight)+')','rgb('+Math.round(144-91*weight)+','+Math.round(104+132*weight)+',252)']:colors[v.theme]
  for(let i=0;i<2;i++){
   const x=W/2+(i?1:-1)*w*.47,y=H*(.35+i*.28)+.04*h*sin(p.flow[0]+i)
   const size=w*.49,light=ctx.createRadialGradient(x,y,0,x,y,size)
   light.addColorStop(0,lights[i]);light.addColorStop(1,'transparent')
   ctx.globalAlpha=min(.85,.13+.07*p.respiration[2]+.16*v.amp+.13*(v.theme!==0));ctx.fillStyle=light
   ctx.fillRect(x-size,y-size,size*2,size*2)
   ctx.fillStyle=lights[i]
   for(let j=i;j<dust.length;j+=2){
    const [a,b,c]=dust[j],r=(1.3+.8*c)*scale
    ctx.globalAlpha=.17+.35*(.5+.5*sin(p.flow[0]*1.6+j))
    ctx.fillRect(x+w*(.146*a+.038*cos(p.flow[1]*.6+j)),H*((.5+.49*b+p.flow[1]*.009*(c+2))%1),r,r)
   }
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
 }
 resize()
 return {canvas,resize,paint,soft:true}
}
