// MediaPipe's short-range detector, 478-point mesh and 52 expression outputs.
// All pixel buffers, landmarks and model state stay inside the camera worker.
globalThis.createTracker=function createTracker(runtime,buffers){
 const {min,max,hypot,cos,sin,atan2,abs,exp}=Math
 const sat=x=>min(1,max(0,x))
 // Retain the models for the lifetime of this dedicated worker. Reacquire
 // tensor views on each use because WASM memory can grow during warm-up.
 function model(bytes){
  const ptr=runtime._malloc(bytes.byteLength)
  runtime.HEAPU8.set(new Uint8Array(bytes),ptr)
  const status=runtime.TFLiteWebModelRunner.CreateFromBufferAndOptions(ptr,bytes.byteLength,
    {numThreads:1,enableProfiling:false,maxProfilingBufferEntries:32})
  if(!status.ok())throw Error('Model unavailable')
  const runner=status.value()
  const tensors=vec=>{
   const list=Array.from({length:vec.size()},(_,i)=>vec.get(i))
   vec.delete()
   return list
  }
  const input=tensors(runner.GetInputs())[0],out=tensors(runner.GetOutputs())
  return {input:()=>input.data(),output:i=>out[i].data(),run(){
   if(!runner.Infer())throw Error('Inference failed')
  }}
 }
 const [detector,mesh,expression]=buffers.map(model)
 // Input order adapted from Google MediaPipe face_blendshapes_graph.cc.
 // Copyright 2023 The MediaPipe Authors. Apache-2.0, see models/LICENSE.txt.
 const subset=[
    0,   1,   4,   5,   6,   7,   8,   10,  13,  14,  17,  21,  33,  37,  39,
    40,  46,  52,  53,  54,  55,  58,  61,  63,  65,  66,  67,  70,  78,  80,
    81,  82,  84,  87,  88,  91,  93,  95,  103, 105, 107, 109, 127, 132, 133,
    136, 144, 145, 146, 148, 149, 150, 152, 153, 154, 155, 157, 158, 159, 160,
    161, 162, 163, 168, 172, 173, 176, 178, 181, 185, 191, 195, 197, 234, 246,
    249, 251, 263, 267, 269, 270, 276, 282, 283, 284, 285, 288, 291, 293, 295,
    296, 297, 300, 308, 310, 311, 312, 314, 317, 318, 321, 323, 324, 332, 334,
    336, 338, 356, 361, 362, 365, 373, 374, 375, 377, 378, 379, 380, 381, 382,
    384, 385, 386, 387, 388, 389, 390, 397, 398, 400, 402, 405, 409, 415, 454,
    466, 468, 469, 470, 471, 472, 473, 474, 475, 476, 477]
 // Scale a rotated square to a model input, without device-specific canvas
 // transforms. Source is upright and unmirrored. Black outside the viewport.
 function crop(frame,rect,net,size,scale,bias){
  const {data,width:w,height:h}=frame
  const dst=net.input(),dx=cos(rect.angle)*rect.size/size,dy=sin(rect.angle)*rect.size/size
  const d=(size-1)*.5
  let j=0
  for(let y=0;y<size;y++){
   let u=rect.x-d*dx-(y-d)*dy-.5,v=rect.y-d*dy+(y-d)*dx-.5
   for(let x=0;x<size;x++,u+=dx,v+=dy){
    if(u<0||u>=w-1||v<0||v>=h-1){
     dst[j++]=bias;dst[j++]=bias;dst[j++]=bias
     continue
    }
    const a=u|0,b=v|0,fx=u-a,fy=v-b,p=(b*w+a)*4,q=p+w*4
    for(let k=0;k<3;k++){
     const l=data[p+k]+fx*(data[p+k+4]-data[p+k])
     const r=data[q+k]+fx*(data[q+k+4]-data[q+k])
     dst[j++]=(l+fy*(r-l))*scale+bias
    }
   }
  }
  net.run()
 }
 function detect(frame){
  const {width:w,height:h}=frame,size=max(w,h)
  crop(frame,{x:w/2,y:h/2,size,angle:0},detector,128,1/127.5,-1)
  const boxes=detector.output(0),scores=detector.output(1)
  let best=.68,rect=null
  // BlazeFace SSD anchors, two per stride-8 cell and six per stride-16 cell.
  for(let i=0;i<896;i++){
   if(scores[i]<.76)continue
   const small=i<512,n=small?16:8,index=small?i>>1:((i-512)/6)|0
   const j=i*16,x=((index%n+.5)/n+boxes[j]/128-.5),y=(((index/n|0)+.5)/n+boxes[j+1]/128-.5)
   const score=1/(1+exp(-scores[i]))-.21*hypot(x,y)
   if(score<=best)continue
   best=score
   const angle=atan2(boxes[j+7]-boxes[j+5],boxes[j+6]-boxes[j+4])
   rect={x:w/2+x*size,y:h/2+y*size,size:1.55*size*max(boxes[j+2],boxes[j+3])/128,angle}
  }
  return rect
 }
 let roi=null,lastW=0,lastH=0
 return frame=>{
  const {width:w,height:h}=frame
  if(w!==lastW||h!==lastH)roi=null
  lastW=w;lastH=h
  const rect=roi||detect(frame)
  if(!rect||rect.size<24)return null
  crop(frame,rect,mesh,256,1/255,0)
  if(!(mesh.output(1)[0]>.36)){roi=null;return null}
  const xyz=mesh.output(0)
  const x=i=>xyz[i*3],y=i=>xyz[i*3+1]
  const dx=cos(rect.angle)*rect.size/256,dy=sin(rect.angle)*rect.size/256
  const X=i=>rect.x+(x(i)-128)*dx-(y(i)-128)*dy
  const Y=i=>rect.y+(x(i)-128)*dy+(y(i)-128)*dx
  const left=X(33),right=X(263),top=Y(33),end=Y(263)
  const span=hypot(right-left,end-top)
  const cx=(left+right)/2,cy=(top+end)/2
  const angle=atan2(end-top,right-left)
  if(!(span>min(w,h)*.055&&abs(angle)<1.32&&cx>0&&cx<w&&cy>0&&cy<h)){
   roi=null;return null
  }
  // Recenter the next crop on the oriented face, so the detector is only
  // invoked when a face enters or tracking breaks.
  const mx=(x(234)+x(454))*.5,my=(y(10)+y(152))*.5
  const extent=max(abs(x(454)-x(234)),abs(y(152)-y(10)))
  const side=extent*1.53*rect.size/256
  if(!(side>24&&side<max(w,h)*2.5)){roi=null;return null}
  roi={x:rect.x+(mx-128)*dx-(my-128)*dy,y:rect.y+(mx-128)*dy+(my-128)*dx,
       size:.3*rect.size+.7*side,angle}
  const input=expression.input()
  for(let i=0;i<subset.length;i++){
   input[i*2]=X(subset[i]);input[i*2+1]=Y(subset[i])
  }
  expression.run()
  const blend=expression.output(0)
  const smile=sat((blend[44]+blend[45])*.5)
  // Approximate a front-facing look. Ignore closed eyelids and large
  // turns. No attempt to infer identity or the exact point of fixation.
  const yaw=abs(x(1)-.5*(x(33)+x(263)))/max(1,abs(x(263)-x(33)))
  const away=max((blend[13]+blend[16])/2,(blend[14]+blend[15])/2,
    (blend[11]+blend[12])/2,(blend[17]+blend[18])/2)
  const facing=sat((.31-yaw)*5)*sat((.68-away)*2.6)*(1-(blend[9]+blend[10])*.5)
  const signal={x:1-cx/w,y:cy/h,tilt:-angle,span:span/max(w,h),smile,facing}
  if(Object.values(signal).every(Number.isFinite))return signal
  roi=null;return null
 }
}
