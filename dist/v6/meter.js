// The per-transition reading remains available after the face settles.
// No telemetry leaves the page.
export function summarize(frames){
 const sorted=frames.slice().sort((a,b)=>a-b)
 const elapsed=sorted.reduce((a,b)=>a+b,0)
 return Math.round(1000*sorted.length/elapsed)+' FPS  ·  P95 '+sorted[Math.ceil(sorted.length*.95)-1].toFixed(1)+' ms'
}
export function frameMeter(container,panel,detail,button,report){
 const frames=[],take=[]
 let sum=0,visible=false,last=0,tracking=false,result=''
 function clear(){
  frames.length=take.length=0;sum=last=0;tracking=false;result=''
  panel.textContent='Measuring…';detail.textContent=report.textContent=''
 }
 function show(on){
  visible=on
  container.hidden=!on
  button.checked=on
  frames.length=0;sum=0;panel.textContent='Measuring…';detail.textContent=''
  report.textContent=tracking?'Measuring Morph…':result
 }
 show(false)
 button.onchange=()=>show(button.checked)
 return {
  clear,
  get visible(){return visible},
  sample(now,engine,morphing,compare86=false){
   const dt=now-last
   if(tracking&&dt>0)take.push(dt)
   if(morphing&&!tracking){
    take.length=0;tracking=true
    if(visible)report.textContent='Measuring Morph…'
   }else if(!morphing&&tracking){
    result=take.length?'Last Morph  ·  '+summarize(take):''
    tracking=false
    if(visible)report.textContent=result
   }
   const interval=last?dt:0
   last=now
   if(!visible)return
   if(interval>0){frames.push(interval);sum+=interval}
   if(sum<1000)return
   const count=engine.particles
   const ver=engine.modern?(compare86?'V8.6':'V8.7'):engine.morph?'V5.4':''
   const backend=engine.backend||(engine.soft?'Canvas 2D':'WebGL 2')
   const gpu=engine.gpuMs
   panel.textContent=summarize(frames)+(count?'  ·  '+count.toLocaleString('en-US')+' particles':'')
   detail.textContent=ver+'  '+backend+'  ·  '+engine.canvas.width+' × '+engine.canvas.height+(gpu?'  ·  GPU '+gpu.toFixed(1)+' ms':'')
   frames.length=0;sum=0
  }
 }
}
