const duration3D=3.8
const clamp=x=>Math.max(0,Math.min(x,1))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
// The entrance, loosening of the surface and change of identity have
// separate envelopes. Sampling twice at the same age during a crossfade
// must produce the same pose on both sides.
export function timeline(reduced=false,initial=0){
 let identity=initial,phase=initial,start=initial,destination=initial,age=0,last=null
 let open=false,changing=false,loose=0,from=0,arrival=0,entry=0,wait=0,duration=1
 let shot=false,progress=0,variation=0,seed=Math.random(),returnAge=3
 const cue={turn:0,inhale:0,blink:0,focus:0,reserve:false}
 const reset=()=>{age=0;from=loose;start=identity}
 return {
  enter(){
   if(!changing&&!open){arrival=reduced?0:1;entry=0;loose=0;reset()}
  },
  disperse(){
   if(changing)return
   open=!open
   duration=reduced?.32:open?1.32:1.15
   reset()
  },
  change(portrait=false,paired=false){
   if(changing)return
   shot=!portrait&&!reduced
   if(shot){
    // One coherent phase per performance. Never sample random noise per frame.
    seed=(seed+.38196601125)%1
    variation=6.2831853*(paired?.46:seed)
   }
   progress=0;returnAge=3
   changing=true;open=false;destination=1-destination
   duration=reduced?.46:portrait?1.16:duration3D
   wait=reduced?0:(shot?.38:.44)*Math.max(loose,arrival)
   reset()
  },
  get target(){return destination},get open(){return open},get busy(){return changing},
  // Variation, elapsed fraction, motion envelope, direction.
  cinema(motion=1){
   const amplitude=shot?clamp(motion)*smooth((progress-.092)/.183)*smooth((.986-progress)/.214):0
   return [variation,progress,amplitude,destination?1:-1]
  },
  performance(motion=1){
   if(!shot||progress===1&&returnAge>1){
    cue.turn=cue.inhale=cue.blink=cue.focus=0;cue.reserve=false
    return cue
   }
   const amount=clamp(motion)
   const t=progress*duration3D+returnAge
   const closure=t-3.14-.046*Math.cos(variation)
   cue.reserve=amount>0&&t<3.88
   cue.inhale=amount*smooth(t/.68)*smooth((1.65-t)/.97)
   // Lead with the head. Counter-rotate under the wave, then hold the gaze.
   const lead=smooth(t/.76)*smooth((1.98-t)/1.22)
   const follow=smooth((t-1.35)/1.07)*smooth((3.68-t)/1.26)
   cue.turn=amount*(destination?1:-1)*(lead-.63*follow)
   cue.blink=amount*smooth(closure/.087)*smooth((.298-closure)/.182)
   cue.focus=amount*smooth((closure-.062)/.206)*smooth((4.48-t)/.62)
   return cue
  },
  waves(motion,rest=0){
   return [phase,loose,Math.max(arrival,rest),reduced?0:clamp(motion)]
  },
  sample(now){
   const dt=last===null?0:clamp((now-last)*4)/4
   last=now;age+=dt
   if(arrival>0){
    entry=clamp(entry+dt*(changing||open?2.4:1/1.85))
    arrival=1-smooth(entry)
   }
   returnAge+=dt
   if(changing){
    // Gather during the preparatory breath, before any identity motion.
    const t=clamp((age-(shot?0:wait))/duration)
    progress=t;returnAge=0
    phase=start+(destination-start)*t
    identity=start+(destination-start)*smooth(shot?(t-.11)/.78:t)
    loose=wait>0?from*(1-smooth(age/wait)):0
    if(t===1)changing=false
   }else loose=from+(Number(open)-from)*smooth(age/duration)
   return [identity,Math.max(arrival,loose)]
  }
 }
}
export function uniforms(p,count,w,h){
 const A=941*1738
 return [[2.85*Math.sqrt(A/count)*p.viewport[3],.50,count,0],p.viewport[0]*p.viewport[1]*w*h/(A*A)]
}
