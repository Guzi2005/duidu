import {editPatch} from './crop-data.mjs'
import {crossRead} from './type-groups.mjs'
import {repairBatch} from './ink-repair.mjs'
import {cut} from './type-fusion.mjs'
import {areas,contour,stencil,surface} from './restore.mjs'
import {applyInk,choosePrint,collisions,comparePrint} from './ink-choice.mjs'

// Restrict all changed pixels (including new strokes) to the same mask as
// the eraser. A hand crop can extend into a protected picture or ruled edge.
function maskFor(model){
 const {press,scan}=model,paths=areas(press)
 for(const a of press.regions){
  if(a.kind!=='column')continue
  if(a.art||a.turn||['title','subtitle','masthead'].includes(a.role))paths.exclude.push(contour(a))
  else for(const row of a.rows||[])if(row.preserve||['title','subtitle','masthead'].includes(row.typeRole))
   paths.exclude.push(contour(row))
 }
 const mask=stencil(scan.width,scan.height,paths)
 const ctx=mask.getContext('2d',{willReadFrequently:true})
 return e=>{
  const [x,y,r,b]=e.box,w=r-x,h=b-y
  const data=ctx.getImageData(x,y,w,h).data,allowed=new Uint8Array(w*h)
  for(let i=0;i<allowed.length;i++)allowed[i]=Number(data[4*i+3]===255)
  for(const k of e.crop?.removed||[])allowed[(Math.floor(k/scan.width)-y)*w+k%scan.width-x]=0
  return allowed
 }
}
function patchWriter(model){
 let mask,ctx
 return (e,old,ink,local=false)=>{
  const [x,y,r,b]=e.box,w=r-x,h=b-y
  mask??=maskFor(model)
  ctx??=surface(192,192).getContext('2d',{willReadFrequently:true})
  ctx.clearRect(0,0,w,h)
  ctx.drawImage(model.img,x,y,w,h,0,0,w,h)
  const pixels=ctx.getImageData(0,0,w,h)
  const allowed=mask(e)
  if(ink.some((v,i)=>!allowed[i]&&(local?v!==old[i]:Math.max(v,old[i])>=96)))
   return {mode:'original',reason:'笔画触及保护区'}
  if(!applyInk(pixels.data,old,ink,allowed))return {mode:'original',reason:'纸色或墨色样本不足'}
  return {pixels}
 }
}

function sample(model,id){
 const e=model.out[id],{ch,group}=model.items[id],{scan}=model
 const gray=e.crop?.gray||editPatch({...scan,left:0,top:0},e.box,[],scan.width).gray
 return {id,ch,group,box:e.box,gray}
}
function runWorker(data){
 return new Promise((resolve,reject)=>{
  if(typeof Worker==='undefined')return resolve(data.queries?crossRead(data.samples,data.queries):repairBatch(data))
  const worker=new Worker(new URL('./repair-worker.mjs',import.meta.url),{type:'module'})
  worker.onmessage=e=>{worker.terminate();resolve(e.data)}
  worker.onerror=()=>{worker.terminate();reject(Error('字形比对未完成，请重新集字。'))}
  worker.postMessage(data)
 })
}
export async function crossHints(model,view){
 const {repairs,approved,excluded}=view.review
 if(repairs.hints)return repairs.hints
 const samples=[...approved].sort((a,b)=>a-b).map(id=>sample(view,id))
 const queries=model.all.filter(e=>!model.items[e.id].checked&&
  !model.review.excluded.has(e.id)&&!model.review.approved.has(e.id)).map(e=>sample(model,e.id))
 const results=await runWorker({samples,queries})
 // A replay has independent IDs. Do not offer to rewrite a verified crop.
 const known=[...approved,...excluded].map(id=>view.out[id].box)
 repairs.hints=results.filter(({box:[x,y,r,b]})=>!known.some(([l,t,u,v])=>
  2*Math.max(0,Math.min(r,u)-Math.max(x,l))*Math.max(0,Math.min(b,v)-Math.max(y,t))>=(r-x)*(b-y)))
 return repairs.hints
}
export async function prepareRepairs(model){
 const {repairs,approved}=model.review
 if(repairs.batch)return repairs.batch
 const samples=[...approved].sort((a,b)=>a-b).map(id=>sample(model,id))
 const job=repairs.batch=samples.length?runWorker(samples):Promise.resolve(new Map())
 try{
  const results=await job
  if(repairs.batch===job)repairs.results=results
  return results
 }catch(e){if(repairs.batch===job)repairs.batch=null;throw e}
}

export function touchesNeighbor(p,plans){
 const [l,t,r,b]=p.box
 for(const other of plans.values()){
  if(other.id===p.id)continue
  const [x,y,u,v]=other.box
  if(x>=r||y>=b||u<=l||v<=t)continue
  for(let j=Math.max(t,y);j<Math.min(b,v);j++)for(let i=Math.max(l,x);i<Math.min(r,u);i++){
   const k=(j-t)*(r-l)+i-l
   if(p.trial.old[k]!==p.patch.alpha[k])return true
  }
 }
 return false
}

export function localPlans(model){
 const {out,review}=model,{repairs}=review
 if(repairs.plans)return repairs.plans
 const plans=new Map(),active=[],write=patchWriter(model)
 for(const id of [...review.approved].sort((a,b)=>a-b)){
  const trial=repairs.results.get(id),one=review.singleOnly.has(id)
  const patch=one?trial?.single:repairs.baseline?trial?.base:trial?.patch
  const sources=one?trial?.sources?.slice(0,1):trial?.sources
  const p={id,box:out[id].box,mode:'original',reason:'无可靠同字参照',sources,trial,patch}
  plans.set(id,p)
  if(review.keep.has(id))p.reason='手动保留原印'
  else if(!patch){if(trial?.old)p.reason='缺损证据不足'}
  else active.push(p)
 }
 // Leave overlapping retained impressions untouched, even when their own
 // ink is too faint to produce a repair proposal.
 const conflict=collisions(active),shared=collisions([...plans.values()])
 for(const p of active){
  if(conflict.has(p.id)){p.reason='与另一处字框重叠';continue}
  const {patch,trial}=p
  if(shared.has(p.id)&&touchesNeighbor(p,plans)){
   p.reason='修补点落入相邻字框'
   continue
  }
  const guided=!repairs.baseline&&trial.type.guide&&!review.singleOnly.has(p.id)
  p.mode=p.sources.length>1||guided?'fused':'single'
  p.reason=(patch.add?'补墨 '+patch.add+' 像素 ':'')+(patch.erase?'减墨 '+patch.erase+' 像素':'')
  if(guided)p.reason+=' · 大字参照'
  Object.assign(p,write(out[p.id],trial.old,patch.alpha,true))
 }
 return repairs.plans=plans
}

export function inlayPlans(model,review,cache){
 const {scan,donors,out}=model
 const targets=donors.filter(e=>review.usable(e,true)).sort((a,b)=>a.id-b.id)
 const conflicts=collisions(targets),plans=new Map()
 const write=patchWriter(model)
 for(const e of targets){
  let pair=cache.get(e.id)
  if(!pair){
   const old=cut(scan,e)
   const test=comparePrint(old,cut(scan,out[e.donor]),review.merged(e))
   pair={old,test}
   cache.set(e.id,pair)
  }
  const {old,test}=pair
  const p={id:e.id,box:e.box,test,...choosePrint(test,{
   collision:conflicts.has(e.id),keep:review.keep.has(e.id),singleOnly:review.singleOnly.has(e.id)
  })}
  plans.set(e.id,p)
  if(p.mode==='original')continue
  if(pair[p.mode]){
   Object.assign(p,pair[p.mode])
   continue
  }
  const result=write(e,old.alpha,test[p.mode])
  pair[p.mode]=result
  Object.assign(p,result)
 }
 return plans
}
export function inlayCanvas(img,plans){
 const c=surface(img.naturalWidth||img.width,img.naturalHeight||img.height)
 // Use the same software raster path as scanPage. Accelerated WebP
 // decoding can change untouched channels by one level during PNG export.
 const ctx=c.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(img,0,0)
 for(const p of plans.values())if(p.pixels)ctx.putImageData(p.pixels,p.box[0],p.box[1])
 return c
}
export function describeInlay(p){
 if(!p)return
 const {id,box,mode,reason,test:t}=p
 return {id,box,mode,reason,fit:t?.fit,singleDice:t?.scores,fusedDice:t?.fusedScores,
  reverseGain:t?.reverse,singleMassRatio:t?.ratio,fusedMassRatio:t?.fusedRatio}
}
