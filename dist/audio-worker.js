import {analyze} from './analysis.js'
self.onmessage=({data:[l,r]})=>{
 const {result,events}=analyze(l,r,progress=>self.postMessage({progress}))
 self.postMessage({result,events},[result.buffer])
}
