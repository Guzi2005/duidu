import {measureType,pressWeight} from './press-metrics.mjs'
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
export function pressPlan(rows,columns,lang,read){
 const groups=new Map(),result=new Map(),styles=[]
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
  const title=['title','masthead','subtitle'].includes(first.typeRole||region.role)
  const samples=[]
  for(const line of lines){
   line.measure=measureType(read,line.row,vertical,pitch)
   if(line.measure)samples.push(line.measure)
  }
  const measured=samples.length>0
  const lengths=samples.filter(s=>s.length).map(s=>s.length)
  const full=measured?Math.min(median(samples.map(s=>s.width)),pitch*1.03,extent(frame,cross)/lanes.length*.99):pitch*(title?.9:.84)
  const advance=lengths.length?Math.min(full*1.15,median(lengths)):full
  const width=Math.min(full,advance*1.06)
  // Subdividing a paragraph into OCR jobs must not change its typeface.
  let style=styles.find(s=>s.parent===first.regionIndex&&s.face===face&&s.title===title&&s.vertical===vertical&&Math.abs(s.pitch-pitch)<pitch*.22)
  if(!style){
   style={parent:first.regionIndex,face,title,vertical,pitch,samples:[],items:[]}
   styles.push(style)
  }
  style.samples.push(...samples)
  const axes=lanes.map(l=>median(l.lines.map(s=>s.measure?.axis??s.center)))
  const centers=space(axes,measured?width:pitch*.96,frame[cross],frame[cross+2])
  lanes.forEach((lane,i)=>{
   for(const {row,box,n,measure} of lane.lines){
    const size=Math.min(advance,extent(box,along)/n*(measured?.99:.9))
    const type={face,vertical,size,offset:centers[i]-middle(box,cross)}
    style.items.push(type)
    if(measured)Object.assign(type,{width,cells:measure?.cells,mask:measure?.mask,holes:measure?.holes})
    result.set(row,type)
   }
  })
 }
 for(const {samples,items,face} of styles){
  if(!samples.length)continue
  const density=median(samples.map(s=>s.density))
  const ratios=samples.map(s=>s.strokeRatio).filter(Number.isFinite)
  const weight=pressWeight(face,density,ratios.length>=3?median(ratios):null)
  const cap=Math.max(.006,Math.min(.019,(median(items.map(t=>t.size))-14)*.0007))
  const spread=weight.endsWith('heavy')?.004:Math.min(cap,Math.max(0,(density-.245)*.18))
  for(const item of items){
   item.face=weight
   item.spread=spread
  }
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
 const scale=row.pageScale||1
 const size=Math.min(plan.size*scale,span/order.length*(plan.width?.99:.9))
 const width=plan.width?plan.width*scale:size
 const targets=order.map(({box})=>middle(box,k))
 // Close an isolated OCR hole over a short run on the proof only. A real
 // gap in the ink profile is left alone. Replacing a letter must not
 // change the geometry of the rest of its line.
 if(plan.holes?.length&&!row.projected&&order.length===plan.mask.length){
  for(const j of plan.holes){
   let l=j-1,r=j
   while(l>0&&l>j-4&&targets[l]-targets[l-1]<size*1.65)l--
   while(r<targets.length-1&&r<j+3&&targets[r+1]-targets[r]<size*1.65)r++
   for(let i=l+1;i<r;i++)targets[i]=targets[l]+(targets[r]-targets[l])*(i-l)/(r-l)
  }
 }
 const centers=space(targets,plan.width?size:size*1.04,row.box[k],row.box[k+2])
 const out=boxes.slice()
 const axis=middle(row.box,1-k)+offset*(row.pageScale||1)
 order.forEach(({box,i},j)=>{
  const cross=row.projected?middle(box,1-k)+offset*(row.pageScale||1):axis
  const x=vertical?cross:centers[j],y=vertical?centers[j]:cross
  const dx=(vertical?width:size)/2,dy=(vertical?size:width)/2
  out[i]=[x-dx,y-dy,x+dx,y+dy]
 })
 return {boxes:out,size:vertical?size:width}
}
