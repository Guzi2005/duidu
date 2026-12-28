import {checkBox,editPatch} from './crop-data.mjs'
import {analyze} from './bank-source.mjs'
import {reviewBank} from './bank-review.mjs'

// A portable record is local data, never an executable model or a replacement
// transcription. Recompute features, donors, alignment and choices on this scan.
export async function pageId(image){
 const sum=await crypto.subtle.digest('SHA-256',await image.arrayBuffer())
 return Array.from(new Uint8Array(sum),n=>n.toString(16).padStart(2,'0')).join('')
}
export async function inkRecord(model,image){
 const {out,items,review,scan}=model
 const samples=items.map((item,id)=>{
  const e=out[id]
  if(!e)return null
  const {ch,box,checked,group,score,region,adjacent}=item
  const preference=review.keep.has(id)?'original':review.singleOnly.has(id)?'single':undefined
  return {ch,box,checked,group,score,region,adjacent,preference,review:review.status(id),
   sample:e.box,removed:e.crop?.removed}
 })
 return {format:'duidu-ink-1',width:scan.width,height:scan.height,page:await pageId(image),samples}
}
export function recordItems(record,raw){
 const {width,height}=raw,bounds=[0,0,width,height]
 if(record?.format!=='duidu-ink-1'||record.width!==width||record.height!==height||
   !Array.isArray(record.samples)||record.samples.length>18000)throw Error('核样记录格式或图像尺寸不符。')
 let budget=30000000
 return record.samples.map((s,id)=>{
  if(s===null)return null
  const {ch,box,group,checked,score,region,adjacent,sample,removed}=s
  if(!Array.isArray(box)||box.length!==4||!box.every(Number.isFinite)||
    !checkBox(sample,bounds)||typeof ch!=='string'||!/^([\p{Script=Han}□？?])$/u.test(ch)||
    typeof group!=='string'||group.length>100||!Number.isInteger(region)||
    !Array.isArray(adjacent)||adjacent.length>2||!adjacent.every(c=>typeof c==='string')||
    removed!=null&&(!Array.isArray(removed)||removed.length>36864))throw Error('核样记录中的字位无效。')
  const [x,y,r,b]=sample
  if((budget-=(r-x)*(b-y))<0)throw Error('取样面积过大，请缩小范围。')
  const crop=removed==null?undefined:editPatch(raw,sample,removed,width)
  return {ch,box,group,checked:checked===true,score:Number.isFinite(score)?score:null,region,adjacent,crop}
 })
}
export async function replayInk(record,model,image){
 if(record?.format!=='duidu-ink-1'||record.page!==await pageId(image))throw Error('记录与本页原图不一致，请选择同一张扫描图的核样记录。')
 const {raw,scan,img,press}=model
 const items=recordItems(record,raw)
 const out=await analyze(scan,items,true)
 const all=out.filter(Boolean),donors=all.filter(e=>e.donor!=null)
 const replay={raw,scan,img,press,items,out,all,donors,tiles:new Map()}
 const review=replay.review=reviewBank(replay,null)
 const approved=[],excluded=[]
 for(const e of all){
  const s=record.samples[e.id]
  if(!s.sample.every((v,i)=>v===e.box[i]))continue
  if(s.review==='confirmed')approved.push(e.id)
  if(s.review==='excluded')excluded.push(e.id)
 }
 review.set(approved,1);review.set(excluded,-1)
 for(const id of approved){
  const mode=record.samples[id].preference
  if(mode)review.prefer(id,mode)
 }
 if(!donors.some(e=>review.usable(e,true)))throw Error('本版面没有与记录吻合的已核供字和原位。')
 return replay
}
