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
export function inlayPlans(model,review,cache){
 const {scan,donors,out,img}=model
 const targets=donors.filter(e=>review.usable(e,true)).sort((a,b)=>a.id-b.id)
 const conflicts=collisions(targets),plans=new Map()
 let mask,ctx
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
  const [x,y,r,b]=e.box,w=r-x,h=b-y
  mask??=maskFor(model)
  ctx??=surface(192,192).getContext('2d',{willReadFrequently:true})
  ctx.clearRect(0,0,w,h)
  ctx.drawImage(img,x,y,w,h,0,0,w,h)
  const pixels=ctx.getImageData(0,0,w,h)
  const allowed=mask(e),ink=test[p.mode]
  let result
  if(ink.some((v,i)=>!allowed[i]&&Math.max(v,old.alpha[i])>=96)){
   result={mode:'original',reason:'笔画触及保护区'}
  }else if(!applyInk(pixels.data,old.alpha,ink,allowed)){
   result={mode:'original',reason:'纸色或墨色样本不足'}
  }else result={pixels}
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
