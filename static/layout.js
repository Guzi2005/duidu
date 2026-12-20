import {sample,glyph,similarity} from './glyphs.js'
import {makeRow,horizontal} from './regions.mjs'

function spans(profile,minGap){
 const result=[]
 for(let i=0;i<profile.length;i++)if(profile[i]){
  const prev=result.at(-1)
  if(prev&&i-prev[1]<minGap)prev[1]=i+1
  else result.push([i,i+1])
 }
 return result
}
function surface(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h
 return c.getContext('2d',{willReadFrequently:true})
}

// Find short, square-set display lines independently of paragraph detection.
function analyse(g){
 const {width:w,height:h}=g.canvas,p=g.getImageData(0,0,w,h).data
 const mask=new Uint8Array(w*h),ys=new Uint32Array(h)
 let x0=w,y0=h,x1=0,y1=0,red=0
 for(let i=0;i<mask.length;i++){
  const j=i*4,x=i%w,y=Math.floor(i/w)
  if(p[j+3]<128)continue
  if(p[j]>p[j+1]+48&&p[j]>p[j+2]+38){
   x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+1);y1=Math.max(y1,y+1);red++
  }else if(p[j+1]<100&&p[j]<140&&p[j+2]<145){mask[i]=1;ys[y]++}
 }
 const marks=[]
 if(red>50&&red>.28*(x1-x0)*(y1-y0)&&Math.max(x1-x0,y1-y0)<Math.min(w,h)*.2&&Math.min(x1-x0,y1-y0)>.5*Math.max(x1-x0,y1-y0))
  marks.push([x0,y0,x1,y1])
 for(const [l,t,r,b] of marks)for(let y=Math.max(0,t-2);y<Math.min(h,b+2);y++)
  for(let x=Math.max(0,l-2);x<Math.min(w,r+2);x++)if(mask[y*w+x]){mask[y*w+x]=0;ys[y]--}
 for(let i=0;i<h;i++)if(ys[i]<2)ys[i]=0
 // A thin rectangular selection outline can extend beyond the glyph.
 // Exclude isolated paired rails with a matching crossbar from the mask.
 for(let y=0;y<h;y++){
  if(!ys[y]||ys[y]>w*.22)continue
  const row=y*w
  let left=0,right=w-1
  while(left<w&&!mask[row+left])left++
  while(right>left&&!mask[row+right])right--
  const len=right-left+1
  if(len<10||ys[y]<len*.95)continue
  let end=y
  while(end+1<h&&mask[(end+1)*w+left]&&mask[(end+1)*w+right])end++
  if(end-y<2*len||end-y<36)continue
  let base=0
  for(let x=left;x<=right;x++)base+=mask[end*w+x]
  if(base<len*.95)continue
  const thickness=Math.max(1,Math.min(4,Math.round(len*.1)))
  for(let v=y;v<=end;v++)for(let x=left;x<=right;x++)
   if(Math.min(x-left,right-x,v-y,end-v)<thickness&&mask[v*w+x]){
    mask[v*w+x]=0;ys[v]--
   }
 }
 const lines=[],small=[]
 for(const [t,b] of spans(ys,Math.max(3,h*.009))){
  const height=b-t
  if(height<8||height>h*.65)continue
  const xs=new Uint32Array(w)
  for(let i=t*w;i<b*w;i++)if(mask[i])xs[i%w]++
  const l=xs.findIndex(Boolean),r=xs.findLastIndex(Boolean)+1
  if(height<Math.max(45,h*.093)){
   if(r-l>height*4)small.push([l,t,r,b])
   continue
  }
  const count=Math.round((r-l)/height)
  if(count<2||count>8||Math.abs((r-l)/height-count)>.21*count)continue
  const cuts=[l],step=(r-l)/count
  for(let k=1;k<count;k++){
   const mid=l+k*step
   let best=Infinity,at=0
   for(let x=Math.round(mid-step*.17);x<=mid+step*.17;x++){
    const cost=xs[x]+xs[x-1]+Math.abs(mid-x)*.15
    if(cost<best){best=cost;at=x}
   }
   if(best>height*.12)break
   cuts.push(at)
  }
  if(cuts.length!==count)continue
  cuts.push(r)
  const cells=[]
  for(let k=0;k<count;k++){
   let a=w,y=h,u=0,v=0,n=0
   for(let j=t;j<b;j++)for(let x=cuts[k];x<cuts[k+1];x++)if(mask[j*w+x]){
    n++;a=Math.min(x,a);y=Math.min(y,j);u=Math.max(u,x+1);v=Math.max(v,j+1)
   }
   if(u-a<step*.52||v-y<height*.63||n<height*step*.07||n>height*step*.65)break
   cells.push([a,y,u,v])
  }
  if(cells.length===count)lines.push({box:[l,t,r,b],cells})
 }
 return {marks,lines,small}
}

// A low-resolution local font atlas shortlists Han characters before
// full-resolution matching. Build only for suspected display type.
let atlas
// The automatic intake uses chi_sim. Use the simplified repertoire only
// as a tie-breaker and keep close alternatives available to the reader.
const common=new Set()
function simplified(){
 if(!common.size){
  const decoder=new TextDecoder('gbk')
  for(let a=176;a<=247;a++)for(let b=161;b<=254;b++)common.add(decoder.decode(Uint8Array.of(a,b)))
 }
 return common
}
async function templates(){
 const g=surface(32*32,32*16),out=[]
 g.font='28px SimSun,Songti SC,serif';g.textBaseline='middle';g.textAlign='center'
 for(let start=0x4e00;start<=0x9fff;start+=512){
  g.clearRect(0,0,1024,512)
  for(let i=0;i<512;i++)g.fillText(String.fromCharCode(start+i),i%32*32+16,(i>>5)*32+16)
  const data=g.getImageData(0,0,1024,512).data
  for(let i=0;i<512;i++){
   const off=i%32*32+(i>>5)*32768
   let x=32,y=32,r=0,b=0
   for(let j=0;j<1024;j++){
    const u=j%32,v=j>>5
    if(data[(off+v*1024+u)*4+3]<60)continue
    x=Math.min(x,u);y=Math.min(y,v);r=Math.max(r,u);b=Math.max(b,v)
   }
   if(r<=x||b<=y)continue
   const a=new Float32Array(484)
   for(let v=y;v<=b;v++)for(let u=x;u<=r;u++){
    const ink=data[(off+v*1024+u)*4+3]
    if(!ink)continue
    const xx=1+19*(u-x)/(r-x),yy=1+19*(v-y)/(b-y),k=Math.floor(yy)*22+Math.floor(xx),dx=xx%1,dy=yy%1
    a[k]+=ink*(1-dx)*(1-dy);a[k+1]+=ink*dx*(1-dy);a[k+22]+=ink*(1-dx)*dy;a[k+23]+=ink*dx*dy
   }
   let sum=0
   for(let j=0;j<a.length;j++)sum+=a[j]**2
   out.push({ch:String.fromCharCode(start+i),a,norm:Math.sqrt(sum),aspect:(r-x+1)/(b-y+1)})
  }
  await new Promise(resolve=>setTimeout(resolve,0))
 }
 return out
}
async function lookup(image,box){
 const ref=sample(image,box)
 if(!ref)return []
 const library=await (atlas??=templates()),layer=ref.layers[1]
 const scores=library.map(({a,norm,ch,aspect})=>{
  let s=0
  for(let i=0;i<484;i++)s+=layer[i]*a[i]
  return {ch,s:s/norm*Math.exp(-.18*Math.abs(Math.log(aspect/ref.aspect)))}
 })
 const hits=scores.sort((a,b)=>b.s-a.s).slice(0,70)
 for(const hit of hits){
  const f=glyph('SimSun,Songti SC,serif',hit.ch)
  if(f)hit.s=similarity(ref,f)
  for(const family of ['STZhongsong','方正小标宋简体','方正大标宋_GBK']){
   const alt=glyph(family,hit.ch)
   if(alt)hit.s=Math.max(hit.s,similarity(ref,alt))
  }
 }
 const gb=simplified()
 return hits.sort((a,b)=>b.s-a.s+.025*(gb.has(b.ch)-gb.has(a.ch)))
}
export async function displayLayout(image,rows,worker){
 const {width:w,height:h}=image
 if(w*h>6000000||rows.length>45||h<95)return {rows}
 const g=surface(w,h);g.drawImage(image,0,0)
 const {lines,marks,small}=analyse(g)
 if(!lines.length||lines.length>6)return {rows}
 const titles=[]
 for(const {box,cells} of lines){
  if(rows.some(r=>r.box[2]-r.box[0]>.8*(box[2]-box[0])&&/[a-z]{2}/i.test(r.text)&&!r.heat.some(Boolean)&&Math.abs(r.box[1]-box[1])<.15*(box[3]-box[1])&&r.box[0]<box[2]&&r.box[2]>box[0]))continue
  const original=rows.find(r=>r.cells&&r.cells.length===cells.length&&/^[\p{Script=Han}]+$/u.test(r.text)&&Math.abs(r.box[1]-box[1])<.15*(box[3]-box[1])&&Math.abs(r.box[0]-box[0])<.15*(box[3]-box[1]))
  if(original&&!original.heat.some(Boolean)){original.cells=cells;original.box=box;titles.push(original);continue}
  const hits=[]
  for(const cell of cells)hits.push(await lookup(image,cell))
  if(hits.some(h=>h.length<2||h[0].s<.65)||hits.reduce((n,h)=>n+h[0].s,0)<.75*hits.length)continue
  const text=hits.map(h=>h[0].ch).join('')
  const r=makeRow(text,box,cells)
  r.variants={'字形匹配':text}
  r.heat=hits.map(h=>h[0].s<.8||h[0].s-h[1].s<.045?2:0)
  if(original)r.variants.Tesseract=original.text

  titles.push(r)
 }
 if(!titles.length)return {rows}
 const kept=rows.filter(r=>{
  if(titles.includes(r))return false
  const [l,t,u,v]=r.box
  return !titles.some(({box:[x,y,a,b]})=>Math.min(a,u)-Math.max(x,l)>.45*(u-l)&&Math.min(b,v)-Math.max(y,t)>.45*Math.min(v-t,b-y))
 })
 // Short captions are easy to miss under oversized titles. Re-read at
 // line scale and transform every symbol back to original page coordinates.
 for(const [x,y,a,b] of small.slice(0,6)){
  if(!worker||kept.some(r=>r.cells&&r.box[1]<b&&r.box[3]>y&&r.box[2]>x&&r.box[0]<a))continue
  const scale=Math.min(3,Math.max(1,Math.round(56/(b-y))))
  const c=surface((a-x)*scale+24,(b-y)*scale+24)
  c.fillStyle='white';c.fillRect(0,0,c.canvas.width,c.canvas.height)
  c.drawImage(image,x,y,a-x,b-y,12,12,(a-x)*scale,(b-y)*scale)
  const {data}=await worker.recognize(c.canvas,{tessedit_pageseg_mode:'7'},{blocks:true})
  const line=data.blocks?.[0]?.paragraphs[0]?.lines[0]
  if(!line||!line.text.trim()||line.confidence<55)continue
  const row=horizontal(line,({x0,y0,x1,y1})=>[x+(x0-12)/scale,y+(y0-12)/scale,x+(x1-12)/scale,y+(y1-12)/scale])
  for(let i=kept.length-1;i>=0;i--){
   const [l,t,u,v]=kept[i].box
   if(t<b&&v>y&&l<a&&u>x&&!kept[i].cells)kept.splice(i,1)
  }
  kept.push(row)
 }
 return {rows:[...kept,...titles].sort((a,b)=>a.box[1]-b.box[1]),marks}
}
