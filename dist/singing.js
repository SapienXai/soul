import {choreograph} from './articulation.js'
import {envelopes} from './envelopes.js'

// Manually corrected end positions (10 ms, original audio clock).
// One symbol per visual target. Diphthongs change shape on the sung
// transition, not at the midpoint of a note. _ means a break.
const timing=`
9531_ 9544u 9559f 9594ɔ 9600r 9613i 9620k 9631m 9663ɛ 9675l 9698ɑ 9731ɯ 9738d 9762i 9771z
9780u 9791i 9806ʃ 9823e 9836i 9854s
9885_ 9894l 9904ɔ 9909s 9916t 9927i 9932n 9941t 9960a 9968i 9985m 9997æ 10003n 10009d
10023ɛ 10031n 10041d 10050l 10067ɛ 10090s 10100p 10119e 10130i 10153s
10254_ 10266i 10274n 10283t 10294ɯ 10300t 10307u 10322a 10334i 10345n 10356i 10370n 10378d 10390i
10410s 10428ɛ 10442m 10454b 10462r 10491e 10504i 10525s
10556_ 10583f 10612i 10620l 10627d 10636ɯ 10647r 10668i 10678d 10705ɯ 10730m 10753ɑ 10775ɯ 10789v
10818g 10830r 10890e 10904i 10925s
10934_ 10944t 10964u 10987s 11012o 11020l 11031z 11042i 11054n 11063d 11072i 11086ɯ 11102r 11117n 11128t 11155ɯ 11171r 11181n 11191l 11213a 11232i 11245t
11292_ 11303b 11322a 11333u 11340n 11349t 11360ɯ 11372g 11400ɛ 11412d 11441ɯ 11458h 11483a 11492r 11498t 11511s
11520i 11530n 11548f 11555l 11592a 11608i 11624t
11648_ 11662f 11670l 11693o 11704u 11713t 11724i 11734n 11743d 11751r 11768u 11776d 11789ɯ
11807ɛ 11814n 11822d 11832l 11882ɛ 11906s 11915n 11949a 11969i 11989t
12010_ 12023k 12052ɔ 12066z 12076m 12091i 12101k 12108l 12134ɑ 12146v 12162a 12172ɯ 12184r
12193g 12221a 12232i 12239d 12255i 12264n 12286s 12370a 12400i 12417t 12488_
`.trim().split(/\s+/).map(k=>[(Number(k.slice(0,-1))-9488)*10,k.at(-1)])
const sing=choreograph(timing)
const {min,max,exp,sin,cos,PI}=Math
const clamp=x=>max(0,min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const windowAt=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)))
const lerp=(a,b,w)=>a+(b-a)*w
const bell=x=>exp(-x*x)
const beat=60/132
// The large gestures are cued to phrases. Small head, cheek and brow
// deviations are retained from Lira's captured performance.
const eyes=[
 [-.77,-.39,.29,.98],[3.56,3.65,3.71,3.91],
 [5.95,6.26,6.94,7.46],[10.33,10.44,10.5,10.76],
 [12.59,13.18,13.96,14.53],[17.60,17.7,17.76,17.99],
 [20.47,20.78,21.18,21.67],[24.88,24.98,25.04,25.28],
 [27.13,27.72,28.9,29.77]
]
export function singing(){
 let t=0,kick=0,treble=0,transient=0,note=0,pitch=0,air=0,weight=0,expression=0
 const m={voice:0,sparkle:0,score,stage}
 function score(clock){
  t=clock
  const pos=clamp(t/30)*1500
  const i=min(1499,Math.floor(pos)),j=min(1499,i+1)
  const get=k=>lerp(envelopes[i*6+k],envelopes[j*6+k],pos-i)/255
  m.voice=get(0);pitch=get(1);note=get(2);kick=get(3);treble=get(4);transient=get(5)
  m.sparkle=.56*treble+.44*transient
  air=windowAt(t,-.63,-.04,.07,.39)+.78*windowAt(t,6.7,7.19,7.38,7.66)+
   .44*bell((t-10.53)/.16)+.53*bell((t-17.84)/.19)+.44*bell((t-21.49)/.14)
  const p=sing(t)
  const voiced=clamp(.68*m.voice+.32*note)
  // Open singing vowels with pitch and effort. Keep stops, teeth and
  // labiodentals independent of the backing track and percussion.
  const vowel=ease((p[0]-.17)/.15)
  p[0]=min(.995,p[0]*(.63+.43*voiced+.18*pitch)+(.07*note+.083*pitch)*vowel+.19*air)
  p[1]*=.86+.12*note
  p[2]*=.87+.12*voiced
  p[6]=clamp(p[6]+.15*note*vowel)
  return p
 }
 function stage(v,dt,active,enabled){
  weight=lerp(weight,+active,1-exp(-dt*(active?8:6)))
  expression=lerp(expression,+(active&&enabled),1-exp(-dt*10))
  const move=min(1,v.motion)
  const w=weight*move
  const g=expression*move*(1-v.dissolve)
  const swell=windowAt(t,12.88,14.63,28.82,29.97)
  const high=windowAt(t,26.49,28.1,28.82,29.76)
  const rise=windowAt(t,11.62,14.19,14.38,15.4)
  const hold=windowAt(t,-.94,-.26,28.98,29.98)
  v.kick=w*kick
  v.chorus=w*(swell*(.69+.22*note+.09*treble)+.21*high)
  v.shimmer=w*(.56*treble+.72*transient)
  v.wavefront=w*(bell((t-14.46)/.19)+.8*bell((t-27.97)/.25))
  v.light*=1+w*(.046*note+.093*swell-.106*(1-swell)*hold+.067*high)
  if(g<.0001)return
  const bar=(t-14.45)/beat
  const sway=sin(PI*bar*.25-.6)
  const bounce=.49*sin(PI*bar-.5)+.51*sin(PI*bar*.5-.34)
  const bow=windowAt(t,-.83,-.3,.07,.88)+.54*bell((t-7)/.6)
  const open=windowAt(t,13.93,14.57,15.71,16.7)
  let shut=0
  for(const e of eyes)shut=max(shut,windowAt(t,...e))
  const effort=.56*note+.44*pitch
  const still=1-.7*shut
  v.capture=lerp(v.capture,1,g)
  v.blink=lerp(v.blink,shut,g)
  v.lid=lerp(v.lid,.037+.114*effort-.102*open-.078*rise,g)
  v.offset=lerp(v.offset,.074*shut*(1-shut)*sway,g)
  v.gazeX=lerp(v.gazeX,.004*sway+.018*bell((t-4.96)/.45)-.013*bell((t-9.03)/.36)+.012*bell((t-22.67)/.34),.81*g)
  v.gazeY=lerp(v.gazeY,.009*rise-.015*bow+.004*pitch,.83*g)
  v.trackX*=1-.82*g
  v.cant*=1-.77*g
  v.nod=lerp(v.nod,.42*bow+.25*bounce*(.35+.65*swell),g)
  v.breath=lerp(v.breath,1.28*air+.62*rise+.49*high-.54*note,g)
  v.lean+=g*(.012*air+.025*open-.021*high-.012*rise)
  v.turnX=lerp(v.turnX,.081*sin(.65*t-.55)+.046*sway-.051*open,.68*g)
  v.turnY=lerp(v.turnY,.071*bow-.079*rise-.111*high-.044*pitch+.026*bounce*(.5+.5*swell),.82*g)
  v.bank=lerp(v.bank,.089*sin(.93*t+.6)+.056*sway+.038*bow-.043*high,.72*g)
  v.brow=lerp(v.brow,.08+.40*pitch+.16*air+.32*rise+.18*open+.09*sway,.74*g)
  v.browSide+=.29*g*sin(.88*t+.8)
  v.cheek=lerp(v.cheek,.12+.38*note+.21*pitch+.12*shut+.09*v.wide,.63*g)
  v.warmth=lerp(v.warmth,.14+.22*swell+.22*note+.13*still+.28*(1-hold),.76*g)
  v.skew=lerp(v.skew,.13*sin(t*1.85)+.08*sway,.81*g)
  v.shear=.009*g*v.jaw*sin(t*1.55-.6)
  v.upper=g*(.2*note+.32*pitch-.24*v.round)
  v.lower=g*(.21*note+.16*air+.095*cos(2.17*t))
  v.pressure=g*(.76*v.seal+.18*v.tuck)
 }
 return m
}
