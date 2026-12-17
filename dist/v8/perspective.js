// Project gravity into screen coordinates. This also works close to vertical,
// where raw gamma can flip by 180 degrees during a small movement.
const {cos,sin,PI,tanh,exp,abs,sign}=Math
const rad=PI/180
export function gravity(beta,gamma,angle){
 const pitch=beta*rad,roll=gamma*rad,s=angle*rad
 const x=sin(roll)*cos(pitch),y=sin(pitch)
 return [x*cos(s)+y*sin(s),y*cos(s)-x*sin(s),cos(roll)*cos(pitch)]
}
export function offset(base,point){
 const soften=x=>tanh(sign(x)*Math.max(0,abs(x)-.009)*3.9)
 const dx=point[0]-base[0],dy=point[1]-base[1],dz=point[2]-base[2]
 return [soften(dx),soften(dy*base[2]-dz*base[1])]
}
export function perspective(toggle,status){
 let base=null,angle=0,target=[0,0],timer,attempt=0,count=0
 const result=[0,0]
 function note(msg){status.hidden=!msg;status.textContent=msg}
 function detach(){
  clearTimeout(timer);removeEventListener('deviceorientation',receive)
  base=null;count=0;target=[0,0]
 }
 function stop(msg=''){
  attempt++;detach();toggle.checked=false;toggle.disabled=false;note(msg)
 }
 function receive(e){
  if(!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return
  const a=screen.orientation?.angle??window.orientation??0
  const point=gravity(e.beta,e.gamma,a)
  if(!base||angle!==a){
   clearTimeout(timer);angle=a;base=point;count=0;target=[0,0]
   note('Hold still briefly, then gently tilt your phone.')
  }
  if(count<5){
   count++
   for(let i=0;i<3;i++)base[i]+=(point[i]-base[i])/count
   return
  }
  target=offset(base,point)
 }
 function listen(){
  addEventListener('deviceorientation',receive,{passive:true})
  timer=setTimeout(()=>stop('No motion data. Check motion access in your phone’s browser.'),3600)
 }
 toggle.onchange=async()=>{
  if(!toggle.checked){stop();return}
  const token=++attempt
  if(!window.DeviceOrientationEvent){stop('Tilt needs a phone with motion sensors.');return}
  try{
   const request=DeviceOrientationEvent.requestPermission
   if(typeof request==='function'){
    toggle.disabled=true
    const permission=await request.call(DeviceOrientationEvent)
    if(token!==attempt)return
    if(permission!=='granted'){stop('Motion permission is off. You can still use eye contact.');return}
   }
   toggle.disabled=false
   note('Waiting for motion data…')
   if(!document.hidden)listen()
  }catch{if(token===attempt)stop('Motion access is unavailable in this browser.')}
 }
 document.addEventListener('visibilitychange',()=>{
  detach()
  if(!document.hidden&&toggle.checked&&!toggle.disabled)listen()
 })
 addEventListener('pagehide',()=>stop())
 return dt=>{
  const a=1-exp(-dt*8.7)
  result[0]+=a*(target[0]-result[0]);result[1]+=a*(target[1]-result[1])
  return result
 }
}
