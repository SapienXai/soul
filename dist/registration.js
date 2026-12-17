// Offsets from Lira to Nova in the two 941 × 1672 portraits. Sample once
// per vertex. Neither the speech clock nor the particle IDs are reset.
// Use broad, overlapping fields so moving a feature also moves its tissue.
const {abs,exp,tanh,min,max,sin}=Math
const bell=x=>exp(-x*x)
export function landmark(x,y){
 const dx=x-478,ax=abs(dx),side=tanh(dx/56)
 const eye=bell((ax-175)/126)*bell((y-580)/62)
 const brow=bell((ax-205)/147)*bell((y-485)/64)
 const cheek=bell((ax-228)/121)*bell((y-744)/128)
 const jaw=bell((ax-276)/127)*bell((y-993)/161)
 const chin=bell(dx/174)*bell((y-1140)/95)
 const browLine=bell(dx/273)*bell((y-252)/126)
 const nose=bell(dx/120)*bell((y-784)/90)
 const ala=bell((ax-79)/54)*bell((y-808)/56)
 const upper=bell(dx/137)*bell((y-883)/46)
 const lips=bell(dx/185)*bell((y-947)/85)
 const corner=bell((ax-132)/62)*bell((y-936)/44)
 const temple=bell((ax-345)/115)*bell((y-481)/159)
 const border=max(0,min(1,x/86,(941-x)/86,y/120,(1672-y)/180))
 // The brow, nostrils and lip borders each have distinct correspondences.
 const u=side*(11*ala+4*corner-15*jaw+6*cheek+9*temple)-5*nose-3*lips-5*chin-1.2*eye-5*brow
 const v=2.1*eye-9*brow+29*browLine-28*nose-7*ala-18*upper-11*lips-1*corner-13*chin-6*jaw
 const z=14*cheek-18*nose+8*ala+13*lips+4*upper-7*chin-8*jaw
 // Keep both lid margins and the lip seal together. Broad gradients
 // lead with the temple, then the cheeks and finally the chin.
 const orbital=bell((ax-173)/147)*bell((y-571)/99)
 const oral=bell(dx/202)*bell((y-941)/122)
 const front=dx*.00143+(y-692)*.0007+.135*sin(y*.0062+dx*.0021)
 const lag=.94*tanh(front*(1-.52*orbital-.74*oral)-.28*temple-.14*brow
                  -.22*cheek+.12*orbital+.24*oral+.3*jaw+.26*chin)
 return [u*border,v*border,z*border,lag]
}
export function registration(vertices){
 const data=new Float32Array(vertices.length/4)
 for(let k=0;k<vertices.length;k+=16)data.set(landmark(vertices[k],vertices[k+1]),k/4)
 return data
}
export function attachRegistration(gl,surface,vertices){
 gl.bindVertexArray(surface)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,registration(vertices),gl.STATIC_DRAW)
 gl.enableVertexAttribArray(4)
 gl.vertexAttribPointer(4,4,gl.FLOAT,false,0,0)
 gl.bindVertexArray(null)
}
