// Coordinates are original image edges, including the exclusive right/bottom.
export function imagePoint(rect,w,h,{clientX,clientY}){
 const edge=(x,n)=>Math.max(0,Math.min(n,Math.round(x*n)))
 return [edge((clientX-rect.left)/rect.width,w),edge((clientY-rect.top)/rect.height,h)]
}

// Find separate groups of upright CJK type. Skip sizable blank runs instead
// of dividing a column's full height by the number of recognized glyphs.
// Used in the editor and serialized into offline reviews.
export function inkSlots(profile,em,n,continuous=false){
 if(n<2||em<6||profile.length<em*1.4)return
 const groups=[]
 const gap=Math.max(3,Math.round(em*.58))
 let start=-1,last=-1
 for(let i=0;i<=profile.length;i++){
  if(i<profile.length&&profile[i]>=Math.max(2,em*.09)){
   if(start<0)start=i
   last=i
  }else if(start>=0&&(i===profile.length||i-last>gap)){
   if(last-start+1>=em*.29)groups.push([start,last+1])
   start=-1
  }
 }
 if(!groups.length||groups.length>n+2)return
 const length=([a,b])=>b-a
 const total=groups.reduce((v,g)=>v+length(g),0)
 if(!continuous&&profile.length-total<em*.58)return
 // A second, remote fragment can belong to a neighbouring advertisement.
 // Only isolate the dominant block if it alone supports the glyph count.
 let runs=groups
 if(total/n>em*1.15&&groups.length>1){
  const blocks=[]
  for(const g of groups){
   const prev=blocks.at(-1)
   if(!prev||g[0]-prev.at(-1)[1]>em*3)blocks.push([])
   blocks.at(-1).push(g)
  }
  const plausible=blocks.filter(block=>{
   const pitch=block.reduce((v,g)=>v+length(g),0)/n
   return pitch>=em*.88&&pitch<=em*1.15
  })
  if(plausible.length===1)runs=plausible[0]
 }
 const pitch=runs.reduce((v,g)=>v+length(g),0)/n
 if(pitch<em*.68||pitch>em*1.45)return
 const slots=[]
 for(const [a,b] of runs){
  const count=Math.round((b-a)/pitch)
  if(count<1||Math.abs((b-a)/pitch-count)>.38)return
  const step=(b-a)/count
  let prev=a
  for(let j=1;j<=count;j++){
   let end=b,best=Infinity
   if(j<count){
    const ideal=a+step*j
    for(let k=Math.ceil(ideal-step*.22);k<=ideal+step*.22;k++){
     const score=profile[k]+Math.abs(k-ideal)*.6
     if(score<best){best=score;end=k}
    }
   }
   slots.push([prev,end]);prev=end
  }
 }
 if(slots.length===n)return slots
}

// Refine a single line in a dual reading without changing either transcript.
// Read only strips that can benefit from refitting, with a narrow inset to
// exclude the edges of rules and neighbouring columns.
export function fitLine(cells,section,read,split){
 if(section.turn||cells.length<2||cells.length>12000)return
 const horizontal=section.dir==='h'
 if(horizontal&&!section.rtl)return
 const rects=cells.filter(c=>c.a).map(c=>c.box)
 if(!rects.length)return
 const xy=horizontal?1:0
 const mid=k=>rects.map(b=>b[k]).sort((a,b)=>a-b)[rects.length>>1]
 const l=Math.round(mid(xy)),r=Math.round(mid(xy+2)),em=r-l
 if(em<6||rects.some(b=>Math.abs(b[xy]-l)>em*.45))return
 const start=Math.floor(Math.min(...rects.map(b=>b[1-xy])))
 const end=Math.ceil(Math.max(...rects.map(b=>b[3-xy])))
 const size=end-start
 if(size<em*1.4||size*em>3000000||size>16000)return
 const inset=Math.floor(em*.13),w=em-inset*2
 const data=horizontal?read(start,l+inset,size,w):read(l+inset,start,w,size)
 const profile=new Uint32Array(size)
 for(let k=0;k<size*w;k++)if(data[k*4+1]<162)profile[horizontal?k%size:Math.floor(k/w)]++
 const refs=cells.filter(c=>c.b)
 if(horizontal&&refs.length!==rects.length){
  // Titles often have generous padding above and below their actual ink.
  const rows=new Uint32Array(w)
  for(let k=0;k<data.length;k+=4)if(data[k+1]<162)rows[Math.floor(k/(4*size))]++
  const first=rows.findIndex(n=>n>=size*.04),last=rows.findLastIndex(n=>n>=size*.04)
  const slots=split(profile,Math.max(em*.6,last-first+1),refs.length,true)
  if(slots){
   slots.reverse().forEach(([a,b],i)=>{
    refs[i].box=[start+a,l,start+b,r]
    refs[i].estimated=true
   })
   return slots.length
  }
 }
 let slots=split(profile,em,refs.length),targets=refs
 if(!slots){
  targets=cells.filter(c=>c.a)
  slots=split(profile,em,targets.length)
 }
 if(!slots)return
 if(horizontal)slots.reverse()
 targets.forEach((c,i)=>{
  const [a,b]=slots[i]
  c.box=horizontal?[start+a,l,start+b,r]:[l,start+a,r,start+b]
  c.estimated=true
 })
 return slots.length
}
