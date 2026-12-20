// Compare isolated ink, not the background or the size of the screenshot.
const canvas=(w,h=w)=>{
 const el=document.createElement('canvas')
 el.width=w;el.height=h
 return el.getContext('2d',{willReadFrequently:true})
}
function bitmap(ctx){
 const {width:w,height:h}=ctx.canvas,p=ctx.getImageData(0,0,w,h).data
 const hist=new Uint32Array(256),lum=new Uint8Array(w*h)
 for(let i=0;i<lum.length;i++){
  const j=i*4
  lum[i]=Math.round((p[j]*.3+p[j+1]*.59+p[j+2]*.11)*p[j+3]/255+255-p[j+3])
  hist[lum[i]]++
 }
 function quantile(q){
  let n=lum.length*q
  for(let i=0;i<256;i++)if((n-=hist[i])<=0)return i
 }
 const bg=quantile(.79),dark=quantile(.018)
 const negative=bg<100&&quantile(.98)>145
 const paper=negative?quantile(.12):bg
 const range=Math.max(35,negative?quantile(.985)-paper:paper-dark)
 for(let i=0;i<lum.length;i++){
  const contrast=(negative?lum[i]-paper:paper-lum[i])/range
  lum[i]=Math.max(0,Math.min(255,(contrast-.085)*280))
 }
 return {w,h,lum}
}
function bounds({w,h,lum},lo=0,hi=w){
 let l=w,r=0,t=h,b=0
 for(let y=0;y<h;y++)for(let x=lo;x<hi;x++){
  const i=y*w+x
  if(lum[i]<90||Math.max(lum[i-1]||0,lum[i+1]||0,lum[i+w]||0,lum[i-w]||0)<64)continue
  l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);b=Math.max(b,y+1)
 }
 return r>l&&b>t?[l,t,r,b]:null
}
export function segment(image,text){
 const chars=Array.from(text),n=chars.length
 const scale=Math.min(1,3072/image.naturalWidth,1000/image.naturalHeight)
 const ctx=canvas(Math.max(1,Math.round(image.naturalWidth*scale)),Math.max(1,Math.round(image.naturalHeight*scale)))
 ctx.drawImage(image,0,0,ctx.canvas.width,ctx.canvas.height)
 const raster=bitmap(ctx),{w,h,lum}=raster
 const crop=bounds(raster)
 if(!crop||!n)return []
 const [l,t,r,b]=crop,pitch=(r-l)/n
 if(pitch<3)return []
 const ink=new Float32Array(w)
 for(let x=l;x<r;x++)for(let y=t;y<b;y++)ink[x]+=lum[y*w+x]/(255*(b-t))
 // Find a low-ink seam near each expected boundary. Prefer gaps over cuts
 // inside a radical, and wide gaps over tiny holes inside a stroke.
 const cuts=[l]
 for(let j=1;j<n;j++){
  const at=l+j*pitch
  let best=Infinity,chosen=Math.round(at)
  for(let x=Math.ceil(at-.41*pitch);x<=at+.41*pitch;x++){
   const step=Math.max(1,Math.round(.04*pitch))
   const cost=ink[x]+.45*(ink[x-1]+ink[x+1])+.15*(ink[x-step]+ink[x+step])+.45*((x-at)/pitch)**2
   if(cost<best){best=cost;chosen=x}
  }
  cuts.push(chosen)
 }
 cuts.push(r)
 return chars.map((_,i)=>(bounds(raster,cuts[i],cuts[i+1])||[cuts[i],t,cuts[i+1],b]).map((v,j)=>v*(j%2?image.naturalHeight/h:image.naturalWidth/w)))
}
const size=112,ctx=canvas(size)
function features(draw){
 ctx.fillStyle='white';ctx.fillRect(0,0,size,size);ctx.fillStyle='black'
 draw(ctx)
 const raster=bitmap(ctx),box=bounds(raster)
 if(!box)return
 const [x,y,r,b]=box,w=r-x,h=b-y
 if(w<2||h<2)return
 const layers=[48,22].map(n=>{
  const a=new Float32Array(n*n)
  for(let j=y;j<b;j++)for(let i=x;i<r;i++){
   const u=1+(n-3)*(i-x)/(w-1),v=1+(n-3)*(j-y)/(h-1)
   const k=Math.floor(v)*n+Math.floor(u),dx=u%1,dy=v%1,f=raster.lum[j*size+i]
   a[k]+=f*(1-dx)*(1-dy);a[k+1]+=f*dx*(1-dy)
   a[k+n]+=f*(1-dx)*dy;a[k+n+1]+=f*dx*dy
  }
  let norm=0
  for(const val of a)norm+=val*val
  norm=Math.sqrt(norm)||1
  return a.map(v=>v/norm)
 })
 return {layers,box,aspect:w/h}
}
export function sample(image,[x,y,r,b]){
 const scale=104/Math.max(1,r-x,b-y),w=(r-x)*scale,h=(b-y)*scale
 return features(c=>c.drawImage(image,x,y,r-x,b-y,(size-w)/2,(size-h)/2,w,h))
}
const cache=new Map()
export function glyph(family,ch){
 const key=family+'\n'+ch
 if(!cache.has(key)){
  const f=features(c=>{
   c.font='90px '+family;c.textAlign='center';c.textBaseline='middle'
   c.fillText(ch,56,56)
  })
  if(cache.size>1100)cache.clear()
  cache.set(key,f)
 }
 return cache.get(key)
}
// Match a small or softened scan against templates rasterised at comparable
// resolution. This also accounts for embedded bitmap strikes in system fonts.
const scratch=canvas(64)
export function degraded(family,ch,em){
 const key=family+'\\n'+ch+':'+em
 if(!cache.has(key)){
  scratch.fillStyle='white';scratch.fillRect(0,0,64,64)
  scratch.fillStyle='black';scratch.textAlign='center';scratch.textBaseline='middle'
  scratch.font=em+'px '+family;scratch.filter=em<=26?'blur(.45px)':'blur(.9px)'
  scratch.fillText(ch,32,32);scratch.filter='none'
  cache.set(key,features(c=>c.drawImage(scratch.canvas,32-em/2-2,32-em/2-2,em+4,em+4,0,0,112,112)))
 }
 return cache.get(key)
}
export function similarity(a,b){
 function dot(x,y){
  let total=0
  for(let k=0;k<x.length;k++)total+=x[k]*y[k]
  return total
 }
 const fine=dot(a.layers[0],b.layers[0]),coarse=dot(a.layers[1],b.layers[1])
 return (.64*fine+.36*coarse)*Math.exp(-.24*Math.abs(Math.log(a.aspect/b.aspect)))
}
export function paintGlyph(ctx,family,ch,[x,y,r,b]){
 const f=glyph(family,ch)
 if(!f)return
 const [l,t,u,v]=f.box,z=Math.min((r-x)/(u-l),(b-y)/(v-t))
 ctx.save()
 ctx.translate((x+r)/2,(y+b)/2);ctx.scale(z,z)
 ctx.font='90px '+family;ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.fillText(ch,56-(l+u)/2,56-(t+v)/2)
 ctx.restore()
}
