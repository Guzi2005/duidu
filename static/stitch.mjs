import {inside} from './regions.mjs'

export function tiles(layout){
 const ids=new Set()
 const items=layout.regions.filter(r=>r.kind==='column').map((r,i)=>{
  if(!r.uid||ids.has(r.uid))r.uid=crypto.randomUUID()
  ids.add(r.uid)
  return {id:r.uid,label:r.label||'栏目 '+(i+1),box:r.box,dir:r.dir}
 })
 for(const j of layout.joins||[]){
  const a=items.find(t=>t.id===j.target),b=items.find(t=>t.id===j.source)
  if(!a||!b||a===b)continue
  items[items.indexOf(a)]={id:j.id,label:j.label,a,b,dir:j.dir}
  items.splice(items.indexOf(b),1)
 }
 return items
}
export function plan(t){
 if(t.box)return {w:t.box[2]-t.box[0],h:t.box[3]-t.box[1],parts:[{...t,x:0,y:0}]}
 const horizontal=['left','right'].includes(t.dir)
 const [first,last]=['left','up'].includes(t.dir)?[t.b,t.a]:[t.a,t.b]
 const a=plan(first),b=plan(last)
 return {w:horizontal?a.w+b.w:Math.max(a.w,b.w),h:horizontal?Math.max(a.h,b.h):a.h+b.h,
  parts:[...a.parts,...b.parts.map(p=>({...p,x:p.x+(horizontal?a.w:0),y:p.y+(horizontal?0:a.h)}))]}
}
export function compose(img,t,limit=Infinity){
 const {w,h,parts}=plan(t),z=Math.min(1,limit/Math.max(w,h))
 if(w*z>16384||h*z>16384||w*h*z*z>48000000)throw Error('拼接图过大，请减少栏目或换个方向。')
 const c=document.createElement('canvas')
 c.width=Math.max(1,Math.round(w*z));c.height=Math.max(1,Math.round(h*z))
 const g=c.getContext('2d')
 g.fillStyle='white';g.fillRect(0,0,c.width,c.height)
 for(const {box:[l,u,r,b],x,y} of parts){
  g.drawImage(img,l,u,r-l,b-u,Math.round(x*z),Math.round(y*z),Math.round((x+r-l)*z)-Math.round(x*z),Math.round((y+b-u)*z)-Math.round(y*z))
 }
 return c
}
export function stitchRows(rows,t){
 const seen=new Set(),result=[]
 for(const {box,x,y} of plan(t).parts){
  const shift=b=>b.map((v,i)=>v+(i%2?y-box[1]:x-box[0]))
  for(const original of rows){
   const rect=original.orig||original.box
   if(seen.has(original)||!inside(rect,box))continue
   seen.add(original)
   const r={...original,orig:shift(rect),box:shift(rect),cells:original.cells?.map(shift),projected:undefined}
   Object.defineProperty(r,'sourceRow',{value:original})
   for(const key of ['value','checked'])Object.defineProperty(r,key,{get:()=>original[key],set:v=>original[key]=v})
   result.push(r)
  }
 }
 return result
}
