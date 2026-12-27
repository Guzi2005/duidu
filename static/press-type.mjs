import {scriptOf} from './print-fonts.mjs'

const median=a=>a.sort((x,y)=>x-y)[Math.floor((a.length-1)/2)]
const middle=(box,k)=>(box[k]+box[k+2])/2
const extent=(box,k)=>box[k+2]-box[k]

// Closest sequence with a minimum advance, by pooling adjacent violations.
// Ordinary spacing and intentional gaps are unchanged. Only the display is moved.
function space(values,step,left,right){
 const blocks=[]
 for(let i=0;i<values.length;i++){
  blocks.push({v:values[i]-i*step,n:1})
  while(blocks.length>1&&blocks.at(-1).v<blocks.at(-2).v){
   const b=blocks.pop(),a=blocks.pop()
   blocks.push({v:(a.v*a.n+b.v*b.n)/(a.n+b.n),n:a.n+b.n})
  }
 }
 const result=[],limit=Math.max(left+step/2,right-step*(values.length-.5))
 for(const {v,n} of blocks){
  const base=Math.max(left+step/2,Math.min(limit,v))
  for(let i=0;i<n;i++)result.push(base+result.length*step)
 }
 return result
}

// A recognizer can merge adjacent columns into one wide box, or put a
// single token in a full-height strip. Neither dimension is a type size.
export function pressPlan(rows,columns,lang){
 const groups=new Map(),result=new Map()
 for(const r of rows){
  if(r.preserve)continue
  const region=columns[r.regionIndex]
  if(!region||region.preserve||region.turn)continue
  const key=r.typeBlock==null?r.regionIndex:r.regionIndex+'/'+r.typeBlock
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(r)
 }
 for(const group of groups.values()){
  const first=group[0],region=columns[first.regionIndex]
  const frame=first.typeBox||region.box
  const vertical=(first.typeDir||region.dir)!=='h',cross=vertical?0:1,along=1-cross
  const text=group.map(r=>r.text).join('')
  if(!/[\p{Script=Han}ぁ-ヿ]/u.test(text)&&!(vertical&&/^(chi_|jpn)/.test(lang)))continue
  const script=lang==='chi_tra'?'tc':lang==='chi_sim'?'sc':lang==='jpn'?'jp':scriptOf(text,lang)
  const face=script==='jp'?'jp':script==='tc'?'tc':'sc'
  const lines=[]
  for(const row of group){
   const box=row.orig||row.box,n=Array.from(row.text).filter(c=>c.trim()).length
   if(!n||extent(box,along)<=0||extent(box,cross)<=0)continue
   const pitch=Math.min(extent(box,along)/n,extent(box,cross))
   lines.push({row,box,n,pitch,center:middle(box,cross)})
  }
  // Rows split around a picture may occupy the same lane. Cluster only
  // fragments with disjoint text spans, keeping genuinely adjacent lines.
  const lanes=[]
  for(const line of lines.sort((a,b)=>a.center-b.center)){
   const prev=lanes.at(-1)
   if(prev&&line.center-prev.center<line.pitch*.55&&prev.lines.every(l=>l.box[along+2]<=line.box[along]||line.box[along+2]<=l.box[along])){
    prev.lines.push(line)
   }else lanes.push({center:line.center,lines:[line]})
  }
  if(!lanes.length||extent(frame,cross)<=0)continue
  const pitches=lines.filter(l=>l.n>=3).map(l=>l.pitch)
  const typical=median(pitches.length?pitches:lines.map(l=>l.pitch))
  const pitch=Math.min(typical,extent(frame,cross)/lanes.length)
  const centers=space(lanes.map(l=>l.center),pitch*.96,frame[cross],frame[cross+2])
  const title=['title','masthead','subtitle'].includes(first.typeRole||region.role)
  const ratio=title?.9:.84
  lanes.forEach((lane,i)=>{
   for(const {row,box,n} of lane.lines){
    const size=Math.min(pitch*ratio,extent(box,along)/n*.9)
    result.set(row,{face,vertical,size,offset:centers[i]-middle(box,cross)})
   }
  })
 }
 return result
}

export function proofCells(plan,row,boxes){
 const {vertical,offset}=plan,k=vertical?1:0
 const chars=Array.from(row.value)
 const order=boxes.map((box,i)=>({box,i})).filter(({i})=>chars[i]?.trim())
 // Keep transcript order when OCR boxes overlap or cross. A right-to-left
 // heading has decreasing x, but the spacing solver works left to right.
 if(!vertical&&order.length>1&&middle(order[0].box,k)>middle(order.at(-1).box,k))order.reverse()
 if(!order.length)return {boxes,size:plan.size}
 const span=extent(row.box,k)
 const size=Math.min(plan.size*(row.pageScale||1),span/order.length*.9)
 const centers=space(order.map(({box})=>middle(box,k)),size*1.04,row.box[k],row.box[k+2])
 const out=boxes.slice()
 const axis=middle(row.box,1-k)+offset*(row.pageScale||1)
 order.forEach(({box,i},j)=>{
  const cross=row.projected?middle(box,1-k)+offset*(row.pageScale||1):axis
  const x=vertical?cross:centers[j],y=vertical?centers[j]:cross,h=size/2
  out[i]=[x-h,y-h,x+h,y+h]
 })
 return {boxes:out,size}
}
