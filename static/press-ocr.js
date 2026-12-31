import {inkSlots} from './glyph-geometry.mjs'
import {rotation,upright} from './deskew.mjs'
import {artInk} from './art-ink.mjs'
import {containsCentre} from './selection.mjs'
import {outlinePath} from './paper-layout.mjs'
import {protectedRects,intersects,ruleRects} from './ocr-mask.mjs'
import {makeRow,horizontal,withSymbolScores} from './regions.mjs'
export function cut(image,[x,y,r,b],limit=Infinity){
 const c=document.createElement('canvas'),scale=Math.min(1,limit/Math.max(r-x,b-y))
 c.width=Math.max(1,Math.round((r-x)*scale));c.height=Math.max(1,Math.round((b-y)*scale))
 c.getContext('2d').drawImage(image,x,y,r-x,b-y,0,0,c.width,c.height)
 return c
}
// Re-segment an upright CJK column using valleys in its horizontal ink projection.
// The rotated recognizer can put adjacent characters into overlapping boxes.
function verticalCells(g,line,n,x,y,right,words,pad){
 const {x0,x1,y0,y1}=line,span=x1-x0,width=y1-y0
 if(!n||span<n||width<1)return
 const data=g.getImageData(right-x-y1,x0,width,span).data
 const profile=new Float32Array(span)
 for(let i=0;i<span*width;i++)if(data[i*4+1]<162)profile[Math.floor(i/width)]++
 // When a column has a wide gap, retain the OCR's measured positions if
 // the number of glyphs cannot be reconciled with the projection.
 const slots=inkSlots(profile,width,n)
 if(slots)return slots.map(([a,b])=>[right-y1,y+x0+a,right-y0,y+x0+b])
 const symbols=words.flatMap(w=>w.symbols||[]).filter(s=>s.text.trim())
 if(symbols.length===n&&span>width*n*1.35){
  const ranges=symbols.map(({bbox:b})=>[Math.max(x0,b.x0-pad),Math.min(x1,b.x1-pad)])
  if(ranges.every(([a,b],i)=>a<b&&(!i||a>=ranges[i-1][1]-width*.2))){
   return ranges.map(([a,b])=>[right-y1,y+a,right-y0,y+b])
  }
 }
 const cuts=[0],pitch=span/n
 for(let j=1;j<n;j++){
  const target=pitch*j
  let min=Infinity,best=Math.round(target)
  for(let k=Math.max(cuts.at(-1)+1,Math.ceil(target-pitch*.32));k<=target+pitch*.32&&k<span;k++){
   const score=(profile[k]+.5*(profile[k-1]+(profile[k+1]||0)))/width+Math.abs(k-target)/pitch*.3
   if(score<min){best=k;min=score}
  }
  cuts.push(best)
 }
 cuts.push(span)
 return cuts.slice(1).map((end,j)=>{
  let a=cuts[j],b=end
  while(a<b-1&&!profile[a])a++
  while(b>a+1&&!profile[b-1])b--
  if(b-a<=1){a=cuts[j];b=end}
  const mid=(a+b)/2,half=Math.min(width*.55,mid-cuts[j],end-mid)
  return [right-y1,y+x0+mid-half,right-y0,y+x0+mid+half]
 })
}
export function maskedColumn(image,column,rects){
 const [x,y]=column.box,c=cut(image,column.box),g=c.getContext('2d')
 if(column.art){
  const im=g.getImageData(0,0,c.width,c.height)
  artInk(im.data,c.width,c.height,column.art);g.putImageData(im,0,0)
 }
 g.fillStyle='white'
 if(column.outline||column.polygons){
  const outside=outlinePath(column,true)
  outside.rect(0,0,c.width,c.height)
  g.fill(outside,'evenodd')
  // The magazine's dark overprint sits on pale, coloured photographic detail.
  if(column.darkOverprint){
   const image=g.getImageData(0,0,c.width,c.height),pixels=image.data
   for(let i=0;i<pixels.length;i+=4){
    const light=Math.max(pixels[i],pixels[i+1],pixels[i+2])
    pixels[i]=pixels[i+1]=pixels[i+2]=(light-32)*2
   }
   g.putImageData(image,0,0)
  }
 }
 for(const box of rects){
  if(!intersects(box,column.box))continue
  const [l,t,r,b]=box
  if(box[4]){
   g.save();g.translate(-x,-y);g.fill(outlinePath({box,polygons:box[4]}),'evenodd');g.restore()
  }else g.fillRect(l-x,t-y,r-l,b-t)
 }
 const lines=column.single||column.art||column.turn?[]:ruleRects(g.getImageData(0,0,c.width,c.height).data,c.width,c.height)
 for(const [l,t,r,b] of lines)g.fillRect(l,t,r-l,b-t)
 return {c,lines:lines.map(([l,t,r,b])=>[x+l,y+t,x+r,y+b])}
}
// Compact widely spaced newspaper dates without mirroring the glyphs.
// Keep the source spans for highlighting on the original page.
function dateStrip(c,rtl){
 const {width:w,height:h}=c,g=c.getContext('2d'),ink=g.getImageData(0,0,w,h).data
 const runs=[],gap=Math.max(3,Math.round(h*.13))
 for(let x=0;x<w;x++){
  let count=0
  for(let y=0;y<h;y++)if(ink[4*(y*w+x)+1]<135)count++
  if(count<2)continue
  if(!runs.length||x-runs.at(-1)[1]>gap)runs.push([x,x])
  else runs.at(-1)[1]=x
 }
 const spans=runs.filter(([l,r])=>r-l>=h*.08)
 if(spans.length<3||spans.some(([l,r])=>r-l>h*1.35)||spans.length*h>w*1.15)return
 if(rtl)spans.reverse()
 const input=document.createElement('canvas')
 input.width=24+spans.reduce((a,[l,r])=>a+r-l+7,0);input.height=h+20
 const ctx=input.getContext('2d')
 ctx.fillStyle='white';ctx.fillRect(0,0,input.width,input.height)
 let x=12
 for(const [l,r] of spans){
  ctx.drawImage(c,l,0,r-l+1,h,x,10,r-l+1,h)
  x+=r-l+7
 }
 return {input,spans}
}
export async function recognize(image,regions,language,status,jobs=regions.filter(r=>r.kind==='column')){
 if(!window.Tesseract)await new Promise((ok,fail)=>{
  const s=document.createElement('script');s.src='/vendor/tesseract.min.js';s.onload=ok
  s.onerror=()=>fail(Error('载入识别引擎失败'));document.head.append(s)
 })
 const rects=protectedRects(regions),results=[]
 let worker,lang
 try{
  const queue=jobs.map((region,i)=>({region,i,vert:region.dir!=='h'}))
  const hasColumns=language==='jpn'||language.startsWith('chi_')
  if(hasColumns)queue.sort((a,b)=>a.vert-b.vert)
  for(const [n,{region,i}] of queue.entries()){
   const vertical=region.dir!=='h',key=language+(vertical&&hasColumns?'_vert':'')
   status('载入字库　'+(n+1)+' / '+jobs.length)
   if(lang!==key){
    await worker?.terminate();worker=null
    worker=await Tesseract.createWorker(key,1,{workerPath:'/vendor/worker.min.js',workerBlobURL:false,langPath:location.origin+'/vendor',corePath:location.origin+'/vendor'})
    lang=key
   }
   const {c:raw,lines:rules}=maskedColumn(image,region,region.preserve?[]:rects)
   const c=upright(raw,region.turn,region),g=c.getContext('2d')
   const correction=region.turn?rotation(region.box,region.turn):null
   const [x,y,r]=correction?[0,0,c.width]:region.box
   function output(rows){
    if(correction)for(const row of rows){
     row.box=correction.box(row.box)
     if(row.cells)row.cells=row.cells.map(correction.box)
    }
    return {rows,rules}
   }
   // Vertical traineddata reads a counterclockwise rotated column as a horizontal line.
   let input=c
   if(vertical){
    input=document.createElement('canvas');input.width=c.height;input.height=c.width
    const ctx=input.getContext('2d');ctx.translate(0,c.width);ctx.rotate(-Math.PI/2);ctx.drawImage(c,0,0)
   }
   status('识别栏目　'+(n+1)+' / '+jobs.length)
   const compact=!vertical&&region.role==='date'&&dateStrip(c,region.rtl)
   if(compact)input=compact.input
   const title=!vertical&&(compact||region.rtl||region.art&&region.preserve)
   const psm=compact?'6':title&&input.width<input.height*1.45?'10':region.single||title||['date','folio','byline'].includes(region.role)?'7':'6'
   // A tight crop loses edge strokes in Tesseract's single-line segmentation.
   // Pad narrow traditional columns only, keeping the source pixels at 1:1.
   const pad=vertical&&language==='chi_tra'&&psm==='7'&&c.width<=64?Math.round(c.width*.22):0
   if(pad){
    const src=input
    input=document.createElement('canvas');input.width=src.width+2*pad;input.height=src.height+2*pad
    const ctx=input.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,input.width,input.height)
    ctx.drawImage(src,pad,pad)
   }
   await worker.setParameters({tessedit_pageseg_mode:psm})
   const {data}=await worker.recognize(input,{},{blocks:true})
   if(title){
    const chars=Array.from(data.text.replace(/\s+/g,''))
    if(region.rtl&&!compact)chars.reverse()
    const text=chars.join('')||'□'
    const cells=Array.from(text,(_,j)=>{
     if(compact&&chars.length===compact.spans.length){
      const [l,u]=compact.spans[j]
      return [x+l,y,x+u+1,y+c.height]
     }
     const k=region.rtl?chars.length-1-j:j
     return chars.length?[x+(r-x)*k/chars.length,y,x+(r-x)*(k+1)/chars.length,y+c.height]:region.box
    })
    const words=(data.blocks||[]).flatMap(b=>b.paragraphs.flatMap(p=>p.lines.flatMap(l=>l.words)))
    const row=makeRow(text,[x,y,r,y+c.height],chars.length?cells:null,0)
    results[i]=output([withSymbolScores(row,words,region.rtl&&!compact)]);continue
   }
   const map=({x0,y0,x1,y1})=>vertical?[r-y1,y+x0,r-y0,y+x1]:[x+x0,y+y0,x+x1,y+y1]
   const lines=[]
   for(const block of data.blocks||[])for(const para of block.paragraphs)for(const line of para.lines){
    const text=line.text.replace(/\s+/g,'')
    if(!text)continue
    if(pad){
     for(const {bbox} of [line,...line.words]){
      for(const k of ['x0','x1','y0','y1'])bbox[k]=Math.max(0,Math.min(k[0]==='x'?c.height:c.width,bbox[k]-pad))
     }
     if(line.bbox.x1<=line.bbox.x0||line.bbox.y1<=line.bbox.y0)continue
    }
    const regionBox=map(line.bbox)
    if(!correction&&!containsCentre(region,regionBox)&&!line.words.some(w=>containsCentre(region,map(w.bbox))))continue
    if(!vertical){
     const row=horizontal(language==='jpn'?{...line,text}:line,map)
     lines.push(row);continue
    }
    const row=makeRow(text,map(line.bbox),verticalCells(g,line.bbox,Array.from(text).length,x,y,r,line.words,pad),line.confidence)
    withSymbolScores(row,line.words)
    if(vertical)row.em=Math.min(row.box[2]-row.box[0],(row.box[3]-row.box[1])/Array.from(text).length)*1.07
    lines.push(row)
   }
   if(vertical)lines.sort((a,b)=>region.dir==='vl'?a.box[0]-b.box[0]:b.box[0]-a.box[0])
   if(language==='jpn'&&lines.length){
    const {readJapaneseSymbols,rereadJapanese}=await import('./japanese.mjs')
    const source=correction?c:image
    await rereadJapanese(c,lines,vertical,(i,n)=>status('日文印刷复读　'+i+' / '+n),x,y)
    const left=lines.filter(r=>!r.variants['NDL PARSeq'])
    if(left.length)await readJapaneseSymbols(source,left,vertical)
   }
   results[i]=output(lines)
  }
 }finally{await worker?.terminate()}
 return results
}
// Long dark runs find rules independently of the OCR result. Overlapping runs
// merge into a single strip. Connected ink tiles outside text suggest artwork.
export function detect(image,rows,vertical){
 const W=image.naturalWidth,H=image.naturalHeight
 const c=cut(image,[0,0,W,H],1600),w=c.width,h=c.height
 const rgba=c.getContext('2d').getImageData(0,0,w,h).data
 const ink=new Uint8Array(w*h)
 for(let i=0;i<ink.length;i++)ink[i]=rgba[i*4+3]>80&&rgba[i*4+1]<155?1:0
 const found=[],toPage=([x,y,r,b])=>[x*W/w,y*H/h,r*W/w,b*H/h].map(Math.round)
 function runs(flip){
  const a=flip?h:w,b=flip?w:h,lines=[]
  for(let j=0;j<b;j++){
   let start=-1,end=-1
   for(let i=0;i<=a;i++){
    if(i<a&&ink[flip?i*w+j:j*w+i]){if(start<0)start=i;end=i}
    if(start<0||i<a&&i-end<3)continue
    if(end-start>a*.16){
     const last=lines.find(l=>j-l[3]<4&&Math.min(l[2],end)-Math.max(l[0],start)>.75*(end-start))
     if(last){last[0]=Math.min(last[0],start);last[2]=Math.max(last[2],end);last[3]=j}
     else lines.push([start,j,end,j])
    }
    start=-1
   }
  }
  return lines.filter(([x,y,r,t])=>t-y<Math.max(6,b*.009)).map(([x,y,r,t])=>{
   y=Math.max(0,y-2);t=Math.min(b,t+3)
   return flip?[y,x,t,r+1]:[x,y,r+1,t]
  })
 }
 const rules=[...runs(true),...runs(false)]
 function erase([x,y,r,b]){for(let j=Math.max(y,0);j<Math.min(h,b);j++)ink.fill(0,j*w+Math.max(x,0),j*w+Math.min(w,r))}
 for(const box of rules){erase(box);found.push({kind:'rule',box:toPage(box)})}
 for(const r of rows){
  const [x,y,u,v]=r.orig||r.box
  erase([Math.floor(x*w/W),Math.floor(y*h/H),Math.ceil(u*w/W),Math.ceil(v*h/H)])
 }
 const step=Math.max(5,Math.round(Math.max(w,h)/130)),nx=Math.ceil(w/step),ny=Math.ceil(h/step)
 const grid=new Uint16Array(nx*ny)
 for(let i=0;i<ink.length;i++)if(ink[i])grid[Math.floor(i%w/step)+Math.floor(i/w/step)*nx]++
 const min=step*step*.06
 for(let i=0;i<grid.length;i++)if(grid[i]>min){
  const q=[i];let x=w,y=h,r=0,b=0,total=0
  for(let k=0;k<q.length;k++){
   const n=q[k];if(grid[n]<=min)continue
   total+=grid[n];grid[n]=0
   const u=n%nx*step,v=Math.floor(n/nx)*step
   x=Math.min(x,u);y=Math.min(y,v);r=Math.max(r,u+step);b=Math.max(b,v+step)
   for(const m of [n-1,n+1,n-nx,n+nx])if(grid[m]>min&&Math.abs(n%nx-m%nx)<=1)q.push(m)
  }
  const area=(r-x)*(b-y)
  if(area<w*h*.004||area>w*h*.65||Math.min(r-x,b-y)<step*3||total/area<.11)continue
  const box=toPage([x,y,Math.min(w,r),Math.min(h,b)])
  if(rows.some(t=>{const [l,a,u,v]=t.orig||t.box;return (l+u)/2>box[0]&&(l+u)/2<box[2]&&(a+v)/2>box[1]&&(a+v)/2<box[3]}))continue
  found.push({box,kind:(r-x)>3*(b-y)?'heading':'image'})
 }
 // Four aligned rules form a border. Preserve only its rim, keeping inner text editable.
 const edges=rules.filter(([x,y,u,v])=>u-x>v-y),sides=rules.filter(([x,y,u,v])=>u-x<v-y)
 for(const [x,y,r] of edges){
  const side=sides.find(a=>Math.abs(a[0]-x)<6&&Math.abs(a[1]-y)<6)
  if(!side)continue
  const b=side[3]
  if(edges.some(a=>Math.abs(a[1]-b)<7&&Math.abs(a[0]-x)<7&&Math.abs(a[2]-r)<7)&&
     sides.some(a=>Math.abs(a[0]-r)<7&&Math.abs(a[1]-y)<7&&Math.abs(a[3]-b)<7))
    found.push({kind:'frame',box:toPage([x,y,r,b])})
 }
 const cols=rules.filter(([x,y,r,b])=>b-y>h*.42&&x>w*.05&&x<w*.95).sort((a,b)=>a[0]-b[0])
 const cuts=[0,...cols.map(a=>a[0]),w]
 const articles=[]
 for(let i=1;i<cuts.length;i++)if(cuts[i]-cuts[i-1]>w*.06)
  articles.push({box:toPage([cuts[i-1],0,cuts[i],h]),kind:'column',dir:vertical?'v':'h'})
 return [...(vertical?articles.reverse():articles),...found].map(a=>({label:'',dir:'h',rows:[],...a}))
}
