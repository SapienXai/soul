// Match the cadence to the current activity. Idle time never counts as
// graphics headroom and the first input immediately resets the deadline.
export function pacing(){
 let quiet=0,step=0,deadline=0
 function reset(){quiet=step=deadline=0}
 function due(now,soft,busy,asleep){
  if(busy||!quiet)quiet=now
  const hz=asleep?20:soft||now-quiet>22000?30:60
  const period=1000/hz
  if(step!==period){deadline=now;step=period}
  if(now<deadline-.8)return 0
  deadline=Math.max(deadline+period,now+period*.30)
  return hz
 }
 return {due,reset}
}
// A time-based budget, with separate thresholds for loss and recovery.
// Hold a recovered tier for several windows before attempting another.
export function adapt(){
 let n=0,age=0,worst=0,late=0,fast=0,over=0,prior=0,hold=0
 function clear(){age=worst=late=n=0}
 function reset(){clear();prior=fast=over=hold=0}
 function update(q,elapsed,hz,soft,locked,gpuMs=0){
  if(hz!==prior){reset();prior=hz;return q}
  if(elapsed<=0||elapsed>1)return q
  const budget=1/hz
  n++;age+=elapsed;worst=Math.max(worst,elapsed)
  hold=Math.max(0,hold-elapsed)
  if(elapsed>budget*1.32)late++
  // Ignore the single longest frame, e.g. a decoder or shader startup.
  const mean=(age-worst)/(Math.max(1,n-1)*budget)
  const critical=n>=8&&mean>1.68
  if(!critical&&(age<1.14||n<10))return q
  const fraction=late/n
  clear()
  const load=soft?0:gpuMs*hz*.001
  const overloaded=load>.94||mean>1.19||fraction>.26&&mean>1.09
  over=overloaded?over+1:0
  fast=mean<1.05&&load<.73?fast+1:0
  if(critical||mean>1.32||over>=2){
   fast=over=0;hold=6
   // Let a persistently slow CPU shed another layer of samples.
   // Avoid oscillating at the boundary when the time recovers.
   const floor=soft?(mean>2.05?.26:Math.min(.38,q)):.42
   return Math.max(floor,q*(critical?.76:mean>1.3?.86:.94))
  }
  if(fast>=4&&!locked&&!hold&&(hz===60||soft)){
   fast=0
   return Math.min(1,q+.05)
  }
  return q
 }
 return {reset,update}
}

// Sample sparingly, increasing the rate for diagnostics. Never synchronize the CPU with an unfinished GPU frame.
export function gpuTimer(gl){
 const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
 if(!ext?.TIME_ELAPSED_EXT)return null
 let pending=null,recording=false,last=0,counter=0,avg=0,n=0,age=0
 return {
  start(enabled){
   if(++age>64){n=avg=last=0}
   if(pending){
    if(!gl.getQueryParameter(pending,gl.QUERY_RESULT_AVAILABLE))return
    const lost=gl.getParameter(ext.GPU_DISJOINT_EXT)
    last=lost?0:gl.getQueryParameter(pending,gl.QUERY_RESULT)/1e6
    gl.deleteQuery(pending);pending=null
    if(last>0&&last<500){
     // Reject isolated spikes when switching programs or waking the tab.
     avg=n?.6*avg+.4*Math.min(last,2*avg):last
     n++;age=0
    }else n=avg=last=0
   }
   if(counter++%(enabled?12:24))return
   gl.getParameter(ext.GPU_DISJOINT_EXT)
   pending=gl.createQuery()
   if(!pending)return
   gl.beginQuery(ext.TIME_ELAPSED_EXT,pending);recording=true
  },
  finish(){if(recording){gl.endQuery(ext.TIME_ELAPSED_EXT);recording=false}},
  get ms(){return last},
  get load(){return n>=3?avg:0}
 }
}
