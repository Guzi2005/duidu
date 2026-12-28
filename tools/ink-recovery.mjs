// Run one known-code crop at a time. All coordinates and references stay
// fixed across methods. Scores include rejected cases, unchanged.
import {simulateWear,wearKinds} from './ink-wear.mjs'
import {repairTrial} from '../static/ink-repair.mjs'
import {applyInk,choosePrint,comparePrint,overlapScores} from '../static/ink-choice.mjs'
import {cut,alignBank,combine} from '../static/type-fusion.mjs'
import {buildBank} from '../static/press-bank.mjs'
import {intersects} from '../static/ocr-mask.mjs'

function proof(gray,old,patch){
 if(!patch)return gray
 const rgba=new Uint8ClampedArray(4*gray.length)
 gray.forEach((v,i)=>{rgba.fill(v,4*i,4*i+3);rgba[4*i+3]=255})
 applyInk(rgba,old,patch,new Uint8Array(gray.length).fill(1))
 return gray.map((_,i)=>rgba[4*i])
}
const dice=(a,b)=>overlapScores(a.map(v=>255-v),b.map(v=>255-v))[1]
function predict(samples){
 const items=samples.map(({ch,group,box,gray})=>({ch,group,region:0,box,crop:{box,gray},checked:true,score:100}))
 // All crops in this isolated experiment are approved and have known codes.
 const scan={},out=buildBank({items}),target=out[0],gray=samples[0].gray
 if(!target)return {old:gray,newer:gray,refs:[]}
 const trial=repairTrial(samples)
 let prior=gray
 if(target.donor!=null){
  alignBank(scan,items,out)
  const source=cut(scan,target)
  const mix=combine(scan,items,out,target,new Set(items.keys()))
  const test=comparePrint(source,cut(scan,out[target.donor]),mix)
  const p=choosePrint(test)
  if(p.mode!=='original')prior=proof(gray,source.alpha,test[p.mode])
 }
 return {old:prior,newer:proof(gray,trial?.old,trial?.patch?.alpha),refs:trial?.sources.map(f=>f.id)||[]}
}
export function assess(pool,targets,seed=7041){
 const rows=[]
 for(const target of targets){
  const {id,ch,box,gray}=target,w=box[2]-box[0]
  const refs=pool.filter(e=>e.ch===ch&&e.group===target.group&&e.id!==id&&!intersects(box,e.box))
  for(let kind=0;kind<wearKinds.length;kind++)for(const level of kind?[1,2]:[0]){
   const input=simulateWear(gray,w,kind,level,seed+id*997+kind*17+level*101)
   const result=predict([{id,ch,box,gray:input,group:target.group},...refs])
   const before=dice(input,gray),prior=dice(result.old,gray),after=dice(result.newer,gray)
   let damaged=0,restored=0,harmed=0
   gray.forEach((v,i)=>{
    const bad=(v<128)!==(input[i]<128),good=(v<128)===(result.newer[i]<128)
    if(bad){damaged++;if(good)restored++}else if(!good)harmed++
   })
   rows.push({id,ch,w,h:gray.length/w,kind:wearKinds[kind],level,before,prior,after,damaged,restored,harmed,
    sources:result.refs,clean:gray,input,old:result.old,result:result.newer})
  }
 }
 return rows
}
