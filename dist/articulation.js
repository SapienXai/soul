import {script} from './speech.js'
import {bands,layers} from './visemes.js'
const {min,max,exp}=Math
const unit=x=>min(1,max(0,x))
const smooth=x=>unit(x)**2*(3-2*unit(x))
// Opening, protrusion, horizontal stretch, lip seal, lower-lip tuck,
// tongue elevation, upper incisors. A seal is not a closed jaw.
const rest=[.028,0,.026,0,0,0,0]
function pose(ch){
 if('mbp'.includes(ch))return [.12,0,.014,1,0,0,0]
 if('fv'.includes(ch))return [.16,.038,.24,0,1,0,.93]
 if('aɑ'.includes(ch))return [.87,.025,.17,0,0,.07,.48]
 if('æɛe'.includes(ch))return [.49,0,.78,0,0,.32,.74]
 if('iɪj'.includes(ch))return [.23,0,.98,0,0,.38,.85]
 if(ch==='ʌ')return [.57,.048,.2,0,0,.09,.44]
 if(ch==='ə')return [.29,.046,.23,0,0,.14,.43]
 if(ch==='ɝ')return [.29,.41,.14,0,0,.34,.27]
 if('ðθ'.includes(ch))return [.18,.02,.39,0,0,.98,.8]
 if(ch==='y')return [.216,.84,.04,0,0,.27,.11]
 if('uʊw'.includes(ch))return [.237,.97,0,0,0,.11,.05]
 if('øœ'.includes(ch))return [.41,.72,.075,0,0,.29,.27]
 if('ɔo'.includes(ch))return [.555,.83,0,0,0,.08,.12]
 if('sz'.includes(ch))return [.126,.018,.55,0,0,.52,1]
 if('ʃʒ'.includes(ch))return [.18,.67,0,0,0,.44,.62]
 if('ɾrl'.includes(ch))return [.32,.08,.25,0,0,.95,.64]
 if('ntd'.includes(ch))return [.165,.018,.27,0,0,.84,.72]
 if('ɯ'.includes(ch))return [.275,.16,.18,0,0,.23,.62]
 if('ɟkghŋ'.includes(ch))return [.30,.055,.19,0,0,.32,.41]
 return rest
}
// The synthesis timeline gives END times. Integrate overlapping phone
// intervals against smooth kernels of different durations for each muscle.
// A round vowel starts shaping the lips while the previous sound is audible.
const toCues=script=>script.map(([end,ch],i)=>({start:script[i-1]?.[0]||0,end,shape:pose(ch)}))
const width=[63,74,70,31,34,49,48],lead=[20,35,26,15,14,13,21]
export const speech=choreograph(script)
export function choreograph(timing){
 const cues=toCues(timing)
 return seconds=>{
 const ms=seconds*1000,shape=rest.slice()
 let contact=0,tuck=0
 for(const {start,end,shape:p} of cues){
  if(start>ms+150)break
  if(end<ms-95||p===rest)continue
  for(let j=0;j<7;j++){
   const t=ms+lead[j],span=width[j]
   const w=smooth(.5+(t-start)/(2*span))-smooth(.5+(t-end)/(2*span))
   shape[j]+=(p[j]-rest[j])*w
  }
  // Even very short stops need a visible hold before the release.
  if(p[3]||p[4]){
   const center=(start+end)/2-9
   const left=min(center-18,start),right=max(center+16,end-26)
   const pressure=smooth((ms-left+59)/59)*(1-smooth((ms-right)/68))
   if(p[3])contact=max(contact,pressure)
   if(p[4])tuck=max(tuck,pressure)
  }
 }
 // A glide between two rounded vowels carries the protrusion across.
 const purse=shape[1]=min(.98,shape[1]*(1.58-.58*shape[1]))
 shape[2]*=1-.91*purse
 shape[3]=max(contact,shape[3])
 shape[4]=max(tuck,shape[4])
 return shape
 }
}
// Jaw, cheeks and corners have inertia. The lips themselves track the
// presentation clock and never wait for an extra low-pass filter on playback.
export function articulate(s,dt,mode,p){
 const scripted=mode==='demo'||mode==='song',file=mode==='track',speaking=scripted||file
 const [gap,curl,stretch,seal=0,tuck=0,tongue=0,teeth=0]=speaking?p:rest
 const follow=(key,value,rate)=>{
  const v=s[key]||0
  s[key]=v+(value-v)*(1-exp(-dt*rate))
 }
 const emphasis=scripted?.86+.18*s.amp:1
 // The lower lip prepares a rounded vowel just ahead of the jaw.
 // Preserve lip contact during the shortening of a stressed syllable.
 const opening=gap*emphasis*(1-.085*curl)
 const previous=s.seal||0
 follow('hinge',speaking?opening*(1-.45*seal):0,opening>(s.hinge||0)?22:15)
 follow('seal',speaking?seal:0,scripted?140:40)
 follow('tuck',speaking?tuck:0,scripted?92:29)
 follow('tongue',speaking?tongue:0,52)
 follow('teeth',speaking?teeth:0,52)
 const releaseShape=max(0,previous-s.seal)
 follow('round',speaking?curl*(1-.71*s.seal):0,scripted?(curl>s.round?54:34):25)
 follow('wide',speaking?stretch*(1-.81*s.seal):0,scripted?50:22)
 follow('aperture',speaking?opening:0,scripted?88:26)
 const gapTarget=(.85*s.aperture+.15*s.hinge)*(1-s.seal)*(1-.62*s.tuck)
 // Limit release velocity independently of attack to avoid a one-frame
 // snap into a stressed vowel. Contact always wins on the closing stroke.
 const release=(s.jaw||0)+dt*(11.8-2.4*releaseShape)
 s.jaw=min(release,gapTarget)
 follow('cheek',.41*s.wide+.37*s.round+.22*s.hinge,10)
}
// Low-confidence live estimates are weighted toward the envelope and spectral balance.
export function live(spectrum,sr,level,roundness,treble){
 if(level<.035)return rest;
 let f=[],peak=-120;
 for(let i=1;i<bands.length;i++){
  let db=-120;
  for(let k=Math.ceil(bands[i-1]*1024/sr);k<bands[i]*1024/sr&&k<spectrum.length;k++)db=Math.max(db,spectrum[k]);
  peak=Math.max(peak,db);f.push(db);
 }
 f=f.map(x=>Math.max(peak-48,x));
 const mean=f.reduce((v,a)=>v+a,0)/f.length;
 const sd=Math.sqrt(f.reduce((s,x)=>s+(x-mean)**2,0)/f.length);
 f=f.map(x=>(x-mean)/Math.max(2.6,sd));
 for(let i=0;i<layers.length;i++){
  const [weights,b]=layers[i];
  f=weights.map((w,j)=>{
    let v=b[j];for(let k=0;k<w.length;k++)v+=w[k]*f[k];
    return i===layers.length-1?Math.exp(v):Math.tanh(v);
  });
 }
 const sum=f.reduce((a,b)=>a+b,0),[closed,open,wide,round,hiss]=f.map(v=>v/sum);
 const presence=Math.min(1,level*2);
 const curl=min(.95,.64*roundness+.69*round*presence)
 const spread=presence*(.74*wide+.29*hiss+.12*treble)
 const seal=smooth((closed-.26)/.53)
 return [(.05+level*.69+open*.26)*(1-.35*hiss-.23*round),curl,spread,seal,
  .42*hiss*treble,.28*wide+.19*hiss,min(1,.43*level+.52*wide+.64*hiss)]
}
