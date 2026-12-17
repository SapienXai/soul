// Reduced mesh for browsers without a WebGL 2 context. Project the same
// 3D surface column by column, then interpolate the texture along each
// scanline. Keep the eyelids and separate lip margins at full resolution.
const {cos,sin,exp,abs,min,max,floor,ceil,sqrt}=Math
const unit=x=>min(1,max(0,x))
const bell=x=>exp(-x*x)
const smooth=x=>unit(x)**2*(3-2*unit(x))
export function softwarePortrait(canvas,image,mesh,depth,control,animate){
 const ctx=canvas.getContext('2d',{alpha:false})
 const plate=document.createElement('canvas')
 const surface=plate.getContext('2d',{alpha:false,willReadFrequently:true})
 const iw=plate.width=image.naturalWidth,ih=plate.height=image.naturalHeight
 surface.drawImage(image,0,0)
 const base=surface.getImageData(0,0,iw,ih).data
 const {vertices:data,rows}=mesh
 const columns=[]
 const end=data.length/16-rows
 for(let i=0;;i=min(end,i+rows*(data[i*16]<150||data[i*16]>788?2:3))){
  const points=[]
  for(let j=0;j<rows;j++){
   const k=16*(i+j),x=data[k],y=data[k+1]
   const side=x<476?-1:1,ax=abs(x-478),r=(x-482)/148
   const eye=data[k+6],mouth=data[k+12]
   const inner=bell((ax-114)/72)*bell((y-499)/45)
   const edge=.91*smooth((max(abs(x-470.5)/470,abs(y-836)/836)-.81)/.19)
   const oval=exp(-7.9*r**4)*(1+.81*r*r)*(1-.95*smooth((abs(r)-.58)/.27))
   points.push({k,x,y,side,inner,r,edge,eye,mouth,oval,
    turn:bell((abs(x-482)-165)/86)*bell((y-939)/81),
    iris:(1-smooth((abs(x-(side<0?298:651))-37)/35))*smooth((data[k+5]-data[k+4]-9)/33),
    bridge:mouth===1,px:0,py:0,u:x,v:y})
  }
  columns.push({points,row:1,lip:points.findIndex(pt=>pt.bridge)})
  if(i===end)break
 }
 let quality=1,frame,w,h,scale,feather
 function resize(q=quality){
  quality=q
  const width=canvas.clientWidth,height=canvas.clientHeight
  if(!width||!height)return
  const factor=min(devicePixelRatio*1.1,2,sqrt(1450000/(width*height)))*sqrt(q)
  canvas.width=Math.round(width*factor);canvas.height=Math.round(height*factor)
  scale=min(canvas.width/855,canvas.height/1586,.93)
  w=plate.width=ceil(941*scale);h=plate.height=ceil(1672*scale)
  frame=surface.createImageData(w,h)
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
 function project(p){
  const {pose,eyes,smile,look,lips,breath,muscle,emotion,expression,flow}=p
  const [yaw,pitch,,lean]=pose,[open,round,wide]=lips
  const [curious,joy,thought,shock]=emotion,[grief,pride]=expression
  const cy=cos(yaw),sy=sin(yaw),cx=cos(pitch),sx=sin(pitch)
  const height=open*(93+21*round-11*wide)
  const width=22*wide-46*round+10*smile[1]-4*open
  const shift=350*p.speech[3]+smile[2]*(3+5*open)
  const weight=(1-.6*round)*(1-.31*open)
  const purse=round*(1.59-.59*round)
  for(const col of columns){
   col.row=1
   for(const pt of col.points){
    const {x,y,k,r,edge,side,inner,eye,oval}=pt
    const cheek=side<0?muscle[0]:muscle[1]
    const top=data[k+4],bottom=data[k+5],blink=unit(eyes[0]+side*eyes[1])
    const shut=min(1,blink+(1-blink)*(eyes[2]+.038*cheek+side*(.041*thought-.051*curious+.033*pride)))
    const meet=.818-.046*cheek+.017*side*smile[2]-.19*joy-.092*pride
    const lid=(meet-unit(eye))*shut*(bottom-top)*data[k+7]
    if(eye>=0&&eye<=1&&bottom-top>1){
     const follow=pt.iris*(1-smooth((shut-.32)/.62))
     pt.u=x-follow*look[0]
     pt.v=max(top+.5,min(bottom-.5,y+lid-follow*look[1]))
    }
    const brow=data[k+8]*(1-.38*shut),lift=data[k+9],corner=data[k+11],jaw=data[k+14]
    const shape=(1+.22*r*r)*(1-.42*smooth((abs(r)-.65)/.35))*(1-purse)+oval*purse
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
    v+=jaw*breath[3]*56-data[k+15]*(5*grief+3*thought)
    const neck=bell((y-1278)/164)*bell((x-478)/183)
    v+=breath[2]*smooth((y-1040)/370)*(1-edge)*11-neck*(4.8*p.respiration[1]+3.4*breath[3])
    const z=data[k+2]-93-jaw*breath[3]*18+22*round*data[k+10]
    const z1=z*cy-u*sy,z2=z1*cx-v*sx
    const lens=(1+lean)/(1-.00048*(z2-z))
    const air=data[k+3]*(1-edge)
    pt.px=((u*cy+z*sy)*lens+breath[0]+air*(6*sin(y*.007+flow[0]*.73)+15*p.trail[2]))*(1-edge)+(x-470.5)*edge
    pt.py=((v*cx+z1*sx)*lens+breath[1]+air*(6*cos(x*.008+flow[0]*.56)+12*p.trail[3]))*(1-edge)+(y-705)*edge
    pt.px=(pt.px+470.5)*scale
    pt.py=(pt.py+705)*scale
   }
  }
 }
 function raster(p){
  const dst=frame.data,key=p.light[0]
  const dental=p.speech[2],round=p.lips[1],wide=p.lips[2]
  const line=2.5+7.4*dental+1.3*wide-9.8*round-1.8*p.emotion[3]
  for(let y=0;y<h;y++){
   let x0=0,u0=0,v0=0,depth0=0,gap0=0
   for(const col of columns){
    const points=col.points
    while(col.row<rows-1&&points[col.row].py<y+.5)col.row++
    const a=points[col.row-1],b=points[col.row]
    const t=unit((y+.5-a.py)/max(.00001,b.py-a.py))
    const x1=a.px+(b.px-a.px)*t,u1=a.u+(b.u-a.u)*t,v1=a.v+(b.v-a.v)*t
    const top=points[col.lip-1].py
    const gap1=(points[col.lip].py-top)/scale,depth1=(y+.5-top)/scale
    const endX=min(w,ceil(x1-.5))
    const inv=1/max(.001,x1-x0)
    for(let x=max(0,ceil(x0-.5));x<endX;x++){
     const s=(x+.5-x0)*inv
     const u=max(0,min(iw-1.001,u0+s*(u1-u0)-.5))
     const v=max(0,min(ih-1.001,v0+s*(v1-v0)-.5))
     const offset=4*(y*w+x)
     const gap=gap0+(gap1-gap0)*s
     const z=depth0+(depth1-depth0)*s,bottom=gap-z
     if(gap>.15&&z>-.7&&bottom>-.7){
      const ax=abs(u-482)
      const shade=(.52+.48*smooth(z/9))*(.59+.41*smooth(bottom/7))*(1-.33*smooth((ax-42)/86))
      const tooth=abs(((ax+1)/29)%1-.5)*2
      const edge=line+gap*(.19+.16*round)-.001*ax*ax-1.7*tooth**5-z
      const upper=smooth((edge+1)/2)*(1-smooth((ax-75)/34))*(1-smooth((round-.48)/.44))
      const tone=222-42*tooth**3-58*smooth(edge/16)-.005*ax*ax
      const tongue=smooth((gap*(.38+.34*p.speech[1])-bottom+5-.002*ax*ax)/15)
      const wall=shade*(1-upper),enamel=shade*upper*tone
      const mix=smooth((min(z,bottom)+.7)*.41)*smooth(gap*.53)
      const idx=4*((v|0)*iw+(u|0))
      dst[offset]=(1-mix)*base[idx]+mix*(wall*(38+78*tongue)+enamel+6)
      dst[offset+1]=(1-mix)*base[idx+1]+mix*(wall*(9+35*tongue)+.94*enamel+2)
      dst[offset+2]=(1-mix)*base[idx+2]+mix*(wall*(18+34*tongue)+.89*enamel+3)
     }else{
      const i=u|0,j=v|0,du=u-i,dv=v-j
      const idx=4*(j*iw+i),next=idx+4*iw
      const A=(1-du)*(1-dv)*key,B=du*(1-dv)*key,C=(1-du)*dv*key,D=du*dv*key
      for(let c=0;c<3;c++){
       const k=idx+c,l=next+c
       dst[offset+c]=base[k]*A+base[k+4]*B+base[l]*C+base[l+4]*D
      }
     }
     dst[offset+3]=255
    }
    x0=x1;u0=u1;v0=v1;depth0=depth1;gap0=gap1
   }
  }
  surface.putImageData(frame,0,0)
 }
 const colors=[['#41dffc','#9068fc'],['#ffaf75','#ed78ff'],['#49ffc5','#2b89ff']]
 const dust=Array.from({length:540},(_,i)=>[cos(i*90.33),sin(i*172.16),sin(i*97.34)])
 function paint(v){
  if(!frame)return
  const W=canvas.width,H=canvas.height
  const p=control(v,W,H,depth(),animate(v))
  project(p);raster(p)
  ctx.fillStyle='#020514';ctx.fillRect(0,0,W,H)
  ctx.save();ctx.translate(W*.5,H*.422);ctx.rotate(p.pose[2])
  ctx.drawImage(plate,-w*.5,-705*scale)
  ctx.drawImage(feather,-w*.5,-705*scale)
  ctx.restore()
  ctx.globalCompositeOperation='lighter'
  for(let i=0;i<2;i++){
   const x=W/2+(i?1:-1)*w*.47,y=H*(.35+i*.28)+.04*h*sin(p.flow[0]+i)
   const size=w*.49,light=ctx.createRadialGradient(x,y,0,x,y,size)
   light.addColorStop(0,colors[v.theme][i]);light.addColorStop(1,'transparent')
   ctx.globalAlpha=min(.85,.13+.07*p.respiration[2]+.16*v.amp+.13*(v.theme!==0));ctx.fillStyle=light
   ctx.fillRect(x-size,y-size,size*2,size*2)
   ctx.fillStyle=colors[v.theme][i]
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
