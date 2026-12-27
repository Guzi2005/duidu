import {recognize,maskedColumn} from './press-ocr.js'
import {upright} from './deskew.mjs'
import {protectedRects} from './ocr-mask.mjs'
import {readLocal} from './ovis.js'

export function localCrop(img,a,all=[]){
 const raw=maskedColumn(img,a,a.preserve?[]:protectedRects(all)).c
 const c=upright(raw,a.turn,a)
 const z=Math.min(3,Math.max(1,Math.sqrt(370000/(c.width*c.height))))
 const out=document.createElement('canvas')
 out.width=Math.round(c.width*z)+32;out.height=Math.round(c.height*z)+32
 const g=out.getContext('2d');g.fillStyle='white';g.fillRect(0,0,out.width,out.height)
 g.drawImage(c,16,16,out.width-32,out.height-32)
 return out
}
export async function browserRead(img,regions,language,notify,all=[]){
 const answer=regions.map(()=>[])
 const groups=new Map()
 regions.forEach((a,index)=>{
  const key=a.language||language
  if(!groups.has(key))groups.set(key,[])
  const group=groups.get(key)
  if(!a.cuts){group.push({...a,index,single:a.single||a.language==='eng'});return}
  const [x,y,r,b]=a.box,xs=[x,...a.cuts,r]
  for(let j=xs.length-1;j>0;j--){
   const t=a.outline?Math.min(b,Math.round(y+(b-y)*(.47+.53*(xs[j]-x)/(r-x)))):b
   group.push({...a,index,single:true,outline:null,box:[xs[j-1],y,xs[j],t]})
  }
 })
 for(const [lang,jobs] of groups){
  const result=await recognize(img,all,lang,notify,jobs)
  result.forEach(({rows},i)=>{
   const job=jobs[i]
   if(!rows.length&&job.cuts)rows=[{box:job.box,text:'',missing:true}]
   answer[job.index].push(...rows)
  })
 }
 return answer
}
export async function modelRead(img,regions,notify,all=[]){
 const results=[]
 for(const a of regions){
  notify(results.length+1)
  const parts=[]
  if(a.separateLines&&a.cuts){
   const [x,y,r,b]=a.box,xs=[x,...a.cuts,r]
   for(let j=xs.length-1;j>0;j--){
    const bottom=a.outline?Math.round(y+(b-y)*(.47+.53*(xs[j]-x)/(r-x))):b
    parts.push({...a,outline:null,box:[xs[j-1],y,xs[j],bottom]})
   }
  }else parts.push(a)
  const lines=[]
  for(const part of parts){
   const c=localCrop(img,part,all)
   try{
    const text=await readLocal(c,true)
    if(parts.length>1)lines.push({text:text.map(l=>l.text).join(''),scores:text.flatMap(l=>l.scores)})
    else lines.push(...text)
   }catch(e){if(!e.message.includes('没有读出'))throw e;lines.push('')}
   finally{c.width=0}
  }
  results.push(lines.map(line=>/(.)\1{20,}/u.test(line.text||'')?'':line))
 }
 return results
}

// Re-read fragmented columns on a padded, enlarged copy. Do not use the
// second engine's text to pick the browser reading.
export async function retryStrips(img,regions,rows,language,notify){
 const pieces=[]
 rows.forEach((lines,i)=>{
  const a=regions[i]
  if(!a.cuts||a.dir==='h')return
  lines.forEach((line,j)=>{
   const [x,y,r,b]=line.box
   if(Array.from(line.text).length<.63*(b-y)/(r-x)||!line.text){
    const z=Math.min(3,Math.max(.6,58/(r-x)))
    pieces.push({i,j,x,y,r,b,z,w:Math.round((r-x)*z),h:Math.round((b-y)*z)})
   }
  })
 })
 for(let pos=0;pos<pieces.length;pos+=12){
  const group=pieces.slice(pos,pos+12)
  const sheet=document.createElement('canvas')
  sheet.height=Math.max(...group.map(p=>p.h))+32
  sheet.width=group.reduce((a,p)=>a+p.w+32,0)
  const g=sheet.getContext('2d');g.fillStyle='white';g.fillRect(0,0,sheet.width,sheet.height)
  let left=0
  const jobs=group.map(p=>{
   const {x,y,r,b,w,h}=p;p.l=left
   g.drawImage(img,x,y,r-x,b-y,left+16,16,w,h)
   left+=w+32
   return {kind:'column',dir:'v',single:true,box:[p.l,0,left,h+32]}
  })
  const result=await recognize(sheet,[],language,notify,jobs)
  result.forEach(({rows:again},k)=>{
   const {i,j,x,y,r,b,w,h,l}=group[k],old=rows[i][j],a=again[0]
   if(!a||a.text.length<=old.text.length||a.text.length>(b-y)/(r-x)*2.3+2)return
   const map=box=>box.map((v,m)=>m%2?y+Math.min(h,Math.max(0,v-16))*(b-y)/h:x+Math.min(w,Math.max(0,v-l-16))*(r-x)/w)
   rows[i][j]={...a,box:map(a.box),cells:a.cells?.map(map)}
  })
  sheet.width=0
 }
 return rows
}
