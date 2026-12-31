// NDLOCR-Lite PARSeq rec_weights50. No layout network or remote inference.
import {printSession} from './japanese.mjs'
const model=printSession()
model.catch(()=>{}) // The first request handles a failed download.
self.onmessage=async({data:{id,pixels}})=>{
 try{
  const {ort,session,labels}=await model
  const input=new Float32Array(3*pixels.length)
  for(let i=0;i<pixels.length;i++)input[i]=pixels[i]/127.5-1
  input.copyWithin(pixels.length,0,pixels.length)
  input.copyWithin(2*pixels.length,0,pixels.length)
  const tensor=new ort.Tensor('float32',input,[1,3,24,384])
  const out=await session.run({[session.inputNames[0]]:tensor})
  const logits=out[session.outputNames[0]].data
  const width=labels.length+1,chars=[],scores=[]
  for(let i=0;i<logits.length;i+=width){
   let best=i
   for(let j=i+1;j<i+width;j++)if(logits[j]>logits[best])best=j
   if(best===i)break
   const c=labels[best-i-1]
   if(!c.trim())continue
   let sum=0
   for(let j=i;j<i+width;j++)sum+=Math.exp(logits[j]-logits[best])
   chars.push(c);scores.push(100/sum)
  }
  self.postMessage({id,text:chars.join(''),scores})
 }catch(e){self.postMessage({id,error:e.message||'无法识别日文印刷行'})}
}
