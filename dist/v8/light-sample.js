// Sparse, trimmed luma on the same video frame as the face. This estimates
// visible light in the picture, not physical lux. Camera exposure can vary.
globalThis.sampleLight=({data,width:w,height:h})=>{
 let left=0,right=0
 for(let y=0;y<12;y++){
  const row=Math.floor((y+.5)*h/12)*w
  for(let x=0;x<16;x++){
   const index=4*(row+Math.floor((x+.5)*w/16))
   const value=(data[index]*54+data[index+1]*183+data[index+2]*19)/65280
   const luma=Math.max(.055,Math.min(.945,value))
   if(x<8)right+=luma
   else left+=luma
  }
 }
 return [Math.tanh(((left+right)/192-.46)*3.15),Math.tanh((right-left)*.042)]
}
