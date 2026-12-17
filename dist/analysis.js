// Local, language-independent estimates. No file or sample leaves the device.
// Two real FFTs packed into one complex transform: stereo center and sides.
import {live} from './articulation.js'
const {sin,cos,PI,abs,max,min,log2,floor,hypot,sqrt}=Math,N=1024,rate=16000,F=rate/N
export const fps=40,stride=14
const unit=x=>max(0,min(x,1)),smooth=x=>unit(x)**2*(3-2*unit(x))
const rev=new Uint16Array(N),C=new Float32Array(N),S=C.slice(),win=C.slice()
for(let i=0;i<N;i++){
 rev[i]=(rev[i>>1]>>1)|((i&1)<<9)
 C[i]=cos(2*PI*i/N);S[i]=-sin(2*PI*i/N);win[i]=(.5-.5*C[i])/N
}
function fft(a,b){
 for(let w=1;w<N;w*=2)for(let k=0;k<N;k+=2*w){
  const jump=N/(2*w)
  for(let i=k,p=0;i<k+w;i++,p+=jump){
   const j=i+w,x=a[j]*C[p]-b[j]*S[p],y=a[j]*S[p]+b[j]*C[p]
   a[j]=a[i]-x;b[j]=b[i]-y;a[i]+=x;b[i]+=y
  }
 }
}
const quant=(v,p)=>v.slice().sort()[floor(p*(v.length-1))]
function blur(q,r){
 const a=new Float32Array(q.length)
 let sum=0
 for(let i=-r;i<q.length;i++){
  if(i+r<q.length)sum+=q[i+r]
  if(i>r)sum-=q[i-r-1]
  if(i>=0)a[i]=sum/(min(i+r+1,q.length)-max(0,i-r))
 }
 return a
}
function rhythm(onset){
 const center=blur(onset,16),d=onset.map((x,i)=>max(0,x-center[i]))
 let best=0,period=20
 for(let lag=14;lag<=33;lag++){
  let e=0
  for(let i=lag;i<d.length;i++)e+=d[i]*(d[i-lag]+(i>=lag*2?.5*d[i-lag*2]:0))
  if(e>best){best=e;period=lag}
 }
 // Lock to local beats repeatedly. Fractional tempos never drift across the song.
 const phase=new Float32Array(d.length)
 let p=0
 for(let j=0;j<d.length;j++){
  p+=1/period
  if(j&&d[j]>d[j-1]&&d[j]>d[j+1]&&d[j]>.08)p+=(Math.round(p)-p)*min(.31,d[j]*.55)
  phase[j]=p
 }
 return phase
}
export function analyze(L,R,onProgress=()=>{}){
 const n=max(1,Math.ceil(L.length/400)),fresh=()=>new Float32Array(n)
 const raw=fresh(),key=fresh(),conf=fresh(),low=fresh(),top=fresh(),power=fresh(),attack=fresh(),shape=new Float32Array(n*7)
 const A=C.slice(),B=A.slice(),mag=A.slice(),center=A.slice(),peaks=A.slice(),prev=A.slice(),mask=new Float32Array(512)
 for(let j=0;j<n;j++){
  if(!(j%256))onProgress(j/n)
  for(let i=0;i<N;i++){
   const k=400*j+i-N/2,x=L[k]||0,y=R?R[k]||0:x
   A[rev[i]]=(x+y)*win[i];B[rev[i]]=(x-y)*win[i]
  }
  fft(A,B)
  let bass=0,treble=0,mid=0,flux=0
  for(let i=1;i<512;i++){
   const m=hypot(A[i]+A[N-i],B[i]-B[N-i]),side=hypot(A[i]-A[N-i],B[i]+B[N-i])
   const all=m*m+side*side
   center[i]=m*(.16+.84*unit(1-.89*side/(m+.000001)))
   mag[i]=m+side
   if(i<10)bass+=all
   else if(i>255)treble+=all
   else mid+=all
   flux+=max(0,mag[i]-prev[i]);prev[i]=mag[i]
  }
  attack[j]=flux;top[j]=sqrt(treble);low[j]=sqrt(bass);power[j]=sqrt(mid+treble+.36*bass)
  // Penalize broad percussion and measure energy at locally prominent overtones.
  let total=0
  for(let k=5;k<285;k++){
   peaks[k]=max(0,center[k]-.42*(center[k-3]+center[k+3]))
   if(k>14)total+=center[k]**2
  }
  let strongest=0,base=0,harmonics=0
  for(let k=5;k<=47;k++){
   if(peaks[k]<peaks[k-1]||peaks[k]<peaks[k+1])continue
   const f=k+.5*(center[k+1]-center[k-1])/max(.00001,2*center[k]-center[k-1]-center[k+1])
   let support=0,count=0
   for(let h=2;h<=min(15,275/f);h++){
    const i=Math.round(f*h),val=max(peaks[i],peaks[i-1],peaks[i+1])
    if(val>.044*sqrt(total))count++
    support+=val*(i<17?.29:1)/sqrt(h)
   }
   const merit=(support+.36*min(support,peaks[k]))*min(1,count*.33)*min(1,k/9)
   if(merit>strongest){strongest=merit;base=f;harmonics=count}
  }
  let voice=0,lower=0,upper=0
  for(let k=0;k<512;k++){
   const d=base?abs(k-Math.round(k/base)*base):10
   const near=unit(1-d/(1.85+.005*k))
   const band=center[k]*(.18+.82*near)*(k<10?.15:1)
   mask[k]=20*Math.log10(band+.0000001)
   if(k>=14&&k<240){
    voice+=band*band
    if(k<57)lower+=band*band
    else upper+=band*band
   }
  }
  const env=sqrt(voice)
  raw[j]=env
  conf[j]=unit((strongest/(sqrt(total)+.00001)-.095)*3.35)*unit((harmonics-1)*.48)*unit(env/(power[j]+.0001)*4.7)
  key[j]=base*F
  const round=unit((lower/(upper+lower+.000001)-.54)*1.52)
  const pred=live(mask,rate,1,round,unit(top[j]/(power[j]+.0001)*3.4))
  shape.set(pred,j*7)
 }
 onProgress(.91)
 const level=blur(raw,1),scale=max(.001,quant(level,.92)),confidence=blur(conf,2)
 const sound=max(.001,quant(power,.92)),lo=max(.002,quant(low,.94)),hi=max(.001,quant(top,.95))
 const floorLevel=min(.31,quant(level,.12)/scale*.89)
 const vocal=level.map((x,i)=>smooth((x/scale-floorLevel-.016)/.47)*smooth((confidence[i]-.06)/.58)*unit(x/scale*1.4)**.48)
 const voice=blur(vocal,1),note=blur(voice,5),localBass=blur(low,6),localTop=blur(top,6)
 const kicks=low.map((x,i)=>unit((x-.76*localBass[i])/lo*2.4))
 const phase=rhythm(kicks.map((x,i)=>.72*x+.28*unit(attack[i]/(sound*4))))
 const energy=blur(power.map((p,i)=>.52*p/sound+.24*top[i]/hi+.24*note[i]),45)
 const quiet=quant(energy,.2),loud=quant(energy,.88)
 const section=blur(energy.map(e=>smooth((e-quiet)/max(.13,loud-quiet))*unit((e-.16)*2.5)),20)
 const pivot=quant(key.filter((f,i)=>f>0&&voice[i]>.42),.49)||240
 const pitch=blur(key.map((f,i)=>unit(.36+log2((f||pivot)/pivot)*.78)*note[i]),4)
 const result=new Float32Array(n*stride),events=[]
 let peak=-1,peakScore=0
 for(let i=0;i<n;i++){
  const open=shape[i*7],env=voice[i],drop=unit((note[i]-env)*2.3)
  const hiss=unit((top[i]-localTop[i])/(hi*.68))*(.16+.84*note[i])
  const next=note[min(n-1,i+7)]
  const breath=unit((next-note[i])*.93)*unit(1-env*2)
  const gate=unit(env*4+.27*hiss)
  const a=i*stride
  result[a]=env;result[a+1]=pitch[i];result[a+2]=note[i]
  result[a+3]=kicks[i];result[a+4]=unit(top[i]/hi);result[a+5]=unit((top[i]-.85*localTop[i])/hi*2)
  result[a+6]=section[i];result[a+7]=phase[i];result[a+8]=breath
  result[a+9]=min(.95,.035+.12*breath+(.23+.53*open+.17*pitch[i])*(.2+.8*env)*gate*(1-.48*hiss))
  result[a+10]=shape[i*7+1]*gate*.88;result[a+11]=shape[i*7+2]*gate
  result[a+12]=unit(.8*drop+.85*shape[i*7+3]*gate)*unit(note[i]*4)
  result[a+13]=unit(.85*hiss+shape[i*7+5]*gate)
  const slope=section[i]-section[max(0,i-75)]
  const score=section[i]*(.6*slope+.27*pitch[i]+.13*note[i])
  if(score>peakScore){peakScore=score;peak=i}
  if(i>fps*3&&i<n-55&&slope>.49&&section[i]>.67&&i-(events.at(-1)??-1000)>fps*12)events.push(i)
 }
 if(!events.length&&peak>fps*2&&peak<n-48&&peakScore>.15)events.push(peak)
 return {result,events:events.map(x=>x/fps)}
}
