// Match the wave, not camera frame times. Ease out before the first crest
// and reacquire the live target as the face settles after the blink.
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
export function cameraWeight(progress){
 return 1-.94*smooth(progress/.18)*smooth((1-progress)/.17)
}

// Keep face tracking alive while yielding CPU time to the display.
// A short settling window lets the worker drain before the renderer
// makes a second, more expensive decision about particle density.
const cpu=[84,125,167],gpu=[50,90,150]
export function cameraBudget(){
 let level=0,elapsed=0,late=0,total=0,good=0,settle=0,priorHz=0
 function clear(){elapsed=late=total=0}
 function reset(){level=good=settle=priorHz=0;clear()}
 function sample(dt,hz,soft,shot,gpuMs=0){
  if(hz!==priorHz||dt>.6){clear();good=0;priorHz=hz}
  if(dt>0&&dt<=.6){
   elapsed+=dt;total++
   if(dt*hz>1.32)late++
   settle=Math.max(0,settle-dt)
  }
  if(elapsed>=.32&&total>=4){
   // Time divided by frame count handles e.g. a 90 Hz display
   // alternating 11 and 22 ms intervals for a 60 Hz target.
   const load=elapsed*hz/total
   const hot=load>1.17||(late/total>.28&&load>1.09)||gpuMs*hz>940
   if(hot&&level<2){
    level++;settle=.68
   }
   if(!hot&&!shot&&load<1.055&&gpuMs*hz<740){
    good+=elapsed
    if(level&&good>=4.5){level--;good=0}
   }else good=0
   clear()
  }
  const base=soft?cpu:gpu
  return Math.max(base[level],shot?143:0)
 }
 return {sample,reset,get protecting(){return settle>0},get constrained(){return level>0}}
}
