import {areas,stencil} from './restore.mjs'
import {buildBank} from './press-bank.mjs'

const eligible=(a,role)=>a&&!a.preserve&&!a.turn&&!a.art&&!['title','subtitle','masthead'].includes(role||a.role)
const hasGlyph=ch=>/^[\p{Script=Han}□？?]$/u.test(ch)
const group=(vertical,face)=>String(vertical)+'/'+(face||'auto')

// Work on raw page coordinates, even when the proof is deskewed or a clipping is open.
export function pageItems(rows,columns,plans){
 const items=[]
 rows.forEach((r,line)=>{
  const a=columns[r.regionIndex],plan=plans.get(r)
  if(!plan||r.preserve||!eligible(a,r.typeRole))return
  const chars=Array.from(r.value),original=Array.from(r.text)
  if(chars.length!==original.length)return // no scan anchor for inserted letters
  const cells=plan.cells||r.cells
  if(cells?.length!==chars.length)return
  chars.forEach((ch,j)=>{
   if(!hasGlyph(ch)||!cells[j])return
   const checked=r.checked.has(j)||a.reviewed||ch!==original[j]
   items.push({ch,line,j,region:r.regionIndex,box:cells[j],checked:!!checked,score:r.scores?.[j]??null,
    adjacent:[chars[j-1],chars[j+1]].filter(Boolean),
    group:group(plan.vertical,r.regionFont||r.face||(/-black|sans/.test(plan.face)?'sans':'serif'))})
  })
 })
 return items
}
export function pairItems(sections,jobs){
 const items=[]
 let id=0
 sections.forEach((s,i)=>{
  for(const c of s.cells){
   const key=id++
   if(!eligible(jobs[i],s.role)||c.estimated||!c.a||!c.b)continue
   const ch=c.b||c.a
   if(!hasGlyph(ch))continue
   // Only corroborated or high-confidence readings may lend their label.
   const score=c.same?Math.max(c.localScore||0,c.browserScore||0):c.b&&c.localScore>=95?c.localScore:0
   items.push({key,ch,region:i,browser:c.a,box:c.box,group:group(s.dir!=='h',jobs[i].regionFont),score,
    checked:!!(c.same&&score>=80),disputed:!c.same})
  }
 })
 return items
}
export function pairHints(items,results){
 const hints={}
 for(const e of results){
  if(!e||e.match==null)continue
  const item=items[e.id],ref=items[e.match]
  if(!item.disputed||e.similarity<.74||e.gap<.115||e.quality<43)continue
  if(!ref.checked&&e.support<2)continue
  if(ref.ch!==item.ch&&ref.ch!==item.browser)continue
  hints[item.key]={ch:ref.ch,source:ref.key,box:results[e.match].box,similarity:e.similarity}
 }
 return hints
}
export function scanPage(img,press){
 const width=img.naturalWidth||img.width,height=img.naturalHeight||img.height
 const c=document.createElement('canvas')
 c.width=width;c.height=height
 const g=c.getContext('2d',{willReadFrequently:true})
 g.drawImage(img,0,0)
 if(press){
  const mask=stencil(width,height,areas(press))
  g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0);mask.width=0
 }
 g.globalCompositeOperation='destination-over';g.fillStyle='white';g.fillRect(0,0,width,height)
 const gray=new Uint8Array(width*height)
 for(let y=0;y<height;y+=256){
  const d=g.getImageData(0,y,width,Math.min(256,height-y)).data
  for(let j=0,k=y*width;j<d.length;j+=4,k++)gray[k]=(d[j]*3+d[j+1]*6+d[j+2])/10
 }
 c.width=0
 return {gray,width,height}
}
export function analyze(scan,items){
 if(!items.length)return Promise.resolve([])
 if(items.length>18000)throw Error('字位过多，请缩小识别范围。')
 if(typeof Worker==='undefined')return Promise.resolve(buildBank({...scan,items}))
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./bank-worker.mjs',import.meta.url),{type:'module'})
  worker.onmessage=e=>{worker.terminate();resolve(e.data)}
  worker.onerror=()=>{worker.terminate();reject(Error('集字未完成，请重新打开集字。'))}
  worker.postMessage({...scan,items})
 })
}
export function stamp(scan,{box:[l,t,r,b],white}){
 const c=document.createElement('canvas')
 c.width=r-l;c.height=b-t
 const ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height)
 for(let y=t;y<b;y++)for(let x=l;x<r;x++){
  const i=4*((y-t)*c.width+x-l)
  const z=y*scan.width+x
  const a=Math.min(255,Math.max(0,255*(white-12-scan.gray[z])/(white-28)))
  if(!a)continue
  // Isolated specks are not stamps. Keep connected hairlines and all original antialiasing.
  let connected=false
  for(let j=Math.max(t,y-1);j<Math.min(y+2,b);j++)for(let k=Math.max(l,x-1);k<Math.min(x+2,r);k++)
   if((j!==y||k!==x)&&scan.gray[j*scan.width+k]<white-65)connected=true
  if(connected)im.data[i+3]=a
 }
 ctx.putImageData(im,0,0)
 return c
}
