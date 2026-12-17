// A single interleaved WASM runtime for the three local TFLite models.
// No network access is needed after "ready". No video is sent to a server.
let track,canvas,ctx
async function boot(){
 const simd=WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))
 const file='models/tflite_web_api_cc'+(simd?'_simd':'')
 importScripts('tracker.js','light-sample.js',file+'.js')
 async function local(path){
  const response=await fetch(path,{mode:'same-origin'})
  if(!response.ok)throw Error('Camera resources unavailable')
  return response.arrayBuffer()
 }
 const [runtime,...models]=await Promise.all([
  local(file+'.wasm').then(wasmBinary=>tflite_web_api_ModuleFactory({wasmBinary})),
  ...['face_detector','face_landmarks_detector','face_blendshapes'].map(name=>local('models/'+name+'.tflite'))
 ])
 track=createTracker(runtime,models)
 let bitmap=false
 try{
  canvas=new OffscreenCanvas(2,2)
  ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
  bitmap=!!ctx
 }catch{}
 postMessage({type:'ready',bitmap})
}
onmessage=({data})=>{
 const {bitmap,frame,width,height}=data
 try{
  if(bitmap){
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
   ctx.drawImage(bitmap,0,0,width,height)
  }
  const pixels=frame||ctx.getImageData(0,0,width,height)
  const face=track(pixels)
  const light=data.adjust?sampleLight(pixels):null
  postMessage({type:'result',face,light})
 }catch{
  postMessage({type:'error'})
 }finally{bitmap?.close()}
}
boot().catch(()=>postMessage({type:'error'}))
