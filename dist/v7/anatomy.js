import {head} from '../portrait-rig.js'
const {abs,exp,max,min,sqrt}=Math
const bell=x=>exp(-x*x)
const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x)}
// Cross sections in the portrait's rest coordinates. Each ring stores
// elevation, half width, anterior depth and the depth at the side plane.
// Hermite interpolation keeps the tangent continuous along the jaw.
const rings=[
 [0,350,48,25],[178,396,138,22],[329,408,204,21],
 [477,393,228,18],[571,377,216,13],[694,388,224,14],
 [804,365,207,18],[919,337,197,14],[1006,306,181,12],
 [1100,242,166,22],[1164,159,143,36],[1217,119,93,44],
 [1350,162,62,24],[1672,245,31,16]
]
function section(y,i){
 let k=0
 while(k<rings.length-2&&y>rings[k+1][0])k++
 const b=rings[k],c=rings[k+1],a=rings[max(0,k-1)],d=rings[min(rings.length-1,k+2)]
 const h=c[0]-b[0],t=(y-b[0])/h
 return b[i]+smooth(t)*(c[i]-b[i])+h*t*(1-t)*
  ((1-t)*(c[i]-a[i])/(c[0]-a[0])-t*(d[i]-b[i])/(d[0]-b[0]))
}
export function sculpt(x,y,base){
 const dx=x-478,ax=abs(dx),side=dx<0?-1:1
 const width=section(y,1),depth=section(y,2),rim=section(y,3)
 const u=ax/width,q=u*u
 // Soft transition past the ear instead of a singular derivative at the rim.
 const dome=sqrt(.5*(1-q+sqrt((1-q)**2+.046)))
 const skull=rim+(depth-rim)*dome
 const eye=x-(side<0?297:645),ey=y-(side<0?574:575)
 const pad=(a,b,c,d)=>bell((ax-a)/c)*bell((y-b)/d)
 const orbit=bell(eye/127)*bell(ey/79)
 const lid=bell(eye/89)*bell(ey/49)
 const globe=sqrt(max(0,108**2-eye*eye-ey*ey))
 const sockets=-36*orbit+lid*(.31*globe-6)+18*pad(173,495,138,45)
 const nasal=66*pad(0,703,52,138)+87*pad(0,778,65,56)
             +27*pad(61,798,34,33)-12*pad(47,818,20,13)+12*pad(0,541,91,92)
 const cheek=pad(220,714,117,103),jaw=pad(262,930,109,163)
 const mouth=pad(0,932,180,121),mentum=pad(0,1104,128,75)
 const lips=14*pad(47,927,87,20)+18*pad(0,973,105,24)-6*pad(0,951,106,11)
 const fold=bell((ax-103-.48*(y-856))/33)*bell((y-879)/83)
 const surface=skull+sockets+nasal+39*cheek+21*jaw+47*mouth+52*mentum+lips-10*fold-6*pad(0,868,12,42)
 const cover=(1-smooth((u-.77)/.46))*smooth((y-86)/220)*(1-smooth((y-1134)/215))
 return base+(surface-base)*cover
}
// Preserve distinct lid and lip loops. The two sides of a closed mouth
// must occupy exactly the same rest point, even under perspective.
export function anatomicalHead(fine=true){
 const mesh=head(fine),v=mesh.vertices
 const weights=new Float32Array(v.length/4)
 for(let k=0;k<v.length;k+=16){
  const x=v[k],y=v[k+1],dx=x-478,a=abs(dx),index=k/4
  v[k+2]=sculpt(x,y,v[k+2])
  const lower=smooth((y-800)/244)*(1-smooth((y-1140)/152))
  const hinge=lower*bell(a/320)*(1-bell(dx/173)*bell((y-947)/76))
  const smile=bell((a-173-.53*(927-y))/62)*bell((y-855)/145)
  const orbit=bell((a-178)/119)*bell((y-622)/62)
  const temple=bell((a-320)/83)*bell((y-672)/210)
  weights[index]=hinge;weights[index+1]=smile
  weights[index+2]=orbit;weights[index+3]=temple
 }
 mesh.weights=weights
 return mesh
}
export function attachSkin(gl,vao,weights){
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,weights,gl.STATIC_DRAW)
 gl.enableVertexAttribArray(5)
 gl.vertexAttribPointer(5,4,gl.FLOAT,false,0,0)
 gl.bindVertexArray(null)
}
