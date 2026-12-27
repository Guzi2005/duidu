// All coordinates refer to the original raster. OCR labels never enter the image descriptor.
const N=20, D=N*N
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const median=a=>{a.sort((a,b)=>a-b);return (a[(a.length-1)>>1]+a[a.length>>1])/2}
const han=c=>/^\p{Script=Han}$/u.test(c)
const overlap=([l,t,r,b],[x,y,u,v])=>l<u&&x<r&&t<v&&y<b

// Move a slightly misplaced cut onto the paper gutter without touching the editor's geometry.
function refine(gray,width,height,box){
 const rect=box.map((v,i)=>clamp(Math.round(v),0,i%2?height:width))
 const [l,t,r,b]=rect,w=r-l,h=b-t
 if(!rect.every(Number.isFinite)||Math.min(w,h)<11||Math.max(w,h)>160||Math.min(w,h)/Math.max(w,h)<.58)return
 return rect.map((v,i)=>{
  const vertical=i%2===0,lo=vertical?t:l,hi=vertical?b:r,max=vertical?width:height
  if(v===0||v===max)return v
  const delta=Math.min(5,Math.round((vertical?w:h)*.125))
  let pos=v,best=Infinity
  for(let j=Math.max(1,v-delta);j<=Math.min(max-1,v+delta);j++){
   let cost=0
   for(let k=lo+1;k<hi-1;k++){
    const z=vertical?k*width+j:j*width+k
    cost+=Math.max(0,380-gray[z]-gray[z-(vertical?1:width)])/380
   }
   const s=cost/(hi-lo)+.012*(j-v)**2
   if(s<best){best=s;pos=j}
  }
  return pos
 })
}
function norm(a){
 let sum=0,len=0
 for(let i=0;i<a.length;i++)sum+=a[i]
 for(let i=0;i<a.length;i++){a[i]-=sum/a.length;len+=a[i]**2}
 len=Math.sqrt(len)||1
 for(let i=0;i<a.length;i++)a[i]/=len
 return a
}
function feature(gray,width,height,item,id){
 if(!item||(!han(item.ch)&&!['□','？','?'].includes(item.ch)))return
 const box=item.crop?.box||refine(gray,width,height,item.box)
 if(!box)return
 const [x,y,r,b]=box,w=r-x,h=b-y
 const sample=item.crop?(i,j)=>item.crop.gray[j*w+i]:(i,j)=>gray[(y+j)*width+x+i]
 const pix=new Uint8Array(w*h),hist=new Uint32Array(256)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)hist[sample(i,j)]++
 let white=255,sum=0
 while(white>0&&(sum+=hist[white])<w*h*.15)white--
 if(white<150)return
 const ink=new Float32Array(D)
 let mass=0,edge=0,noise=0,holes=0,blobs=0,edges=0
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const val=clamp((white-18-sample(i,j))/(white-40),0,1)
  if(val<.06)continue
  if(val>.5){
   pix[j*w+i]=1
   if(i===0||i===w-1||j===0||j===h-1)edge++
  }
  mass+=val
  const u=(i+.5)*N/w-.5,v=(j+.5)*N/h-.5
  for(let q=Math.floor(v)-1;q<=Math.floor(v)+2;q++)for(let p=Math.floor(u)-1;p<=Math.floor(u)+2;p++){
   if(p<0||p>=N||q<0||q>=N)continue
   ink[q*N+p]+=val*Math.exp(-.85*((u-p)**2+(v-q)**2))*D/(w*h)*.27
  }
 }
 const density=mass/(w*h)
 if(density<.025||density>.62)return
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const k=j*w+i
  if(!pix[k])continue
  let n=0
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   if(i+dx>=0&&i+dx<w&&j+dy>=0&&j+dy<h)n+=pix[k+dy*w+dx]
  }
  if(n<=2)noise++
  else if(n===4&&i>0&&j>0&&i<w-1&&j<h-1){
   // An isolated 2×2 dot has no continuation two pixels away.
   let far=false
   for(let q=Math.max(0,j-2);q<=Math.min(h-1,j+2);q++)for(let p=Math.max(0,i-2);p<=Math.min(w-1,i+2);p++)
    if(Math.max(Math.abs(i-p),Math.abs(j-q))===2&&pix[q*w+p])far=true
   if(!far)noise++
  }
  if(n<6)edges++
  if(n===9)blobs++
  if(i>1&&i<w-2&&pix[k+2]&&!pix[k+1])holes++
  if(j>1&&j<h-2&&pix[k+2*w]&&!pix[k+w])holes++
 }
 // Penalise clipping, isolated dots, tiny gaps and ink pooling. Sparse characters
 // are judged against other impressions of the same letter, not a fixed ink quota.
 const cost=clamp(edge/(w+h)*150,0,47)+Math.min(30,noise/mass*180)+
  Math.min(20,holes/mass*27)+Math.max(0,blobs/mass-Math.min(.62,.25+(w+h-48)*.007))*40+
  Math.max(0,edges/mass-.62)*32+Math.max(0,density-.43)*150
 const small=new Float32Array(D/4)
 for(let i=0;i<D;i++)small[Math.floor(i/(2*N))*10+Math.floor(i%N/2)]+=ink[i]
 return {box,id,white,density,quality:clamp(Math.round(100-cost),0,100),ink:norm(ink),small:norm(small),em:Math.sqrt(w*h),item}
}
export function previewCrop(crop){
 const f=feature(null,0,0,{ch:'?',crop},0)
 return f&&{box:f.box,crop,white:f.white,quality:f.quality}
}
function correlate(a,b){
 let best=-1
 for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
  const d=y*N+x
  let score=0
  for(let j=Math.max(0,-y);j<N-Math.max(0,y);j++){
   const end=(j+1)*N-Math.max(0,x)
   for(let k=j*N+Math.max(0,-x);k<end;k++)score+=a[k]*b[k+d]
  }
  best=Math.max(best,score-.008*(x*x+y*y))
 }
 return +best.toFixed(3)
}
function reliable(e){
 return han(e.item.ch)&&(e.item.checked||e.item.score>=78)
}
function near(e,group){
 const short=[]
 for(const f of group){
  if(f===e||overlap(e.item.box,f.item.box)||overlap(e.box,f.box)||Math.min(e.em,f.em)<.79*Math.max(e.em,f.em))continue
  let s=0
  for(let i=0;i<100;i++)s+=e.small[i]*f.small[i]
  if(s<.28)continue
  if(short.length===18&&s<=short.at(-1)[1])continue
  let i=short.length
  while(i&&short[i-1][1]<s)i--
  short.splice(i,0,[f,s])
  if(short.length>18)short.pop()
 }
 return short.map(([f])=>({f,s:correlate(e.ink,f.ink)})).sort((a,b)=>b.s-a.s)
}
function quality(e){
 const peers=e.near.filter(({f,s})=>f.item.ch===e.item.ch&&s>=.57).slice(0,6)
 if(!peers.length)return
 const normal=median([e.density,...peers.map(({f})=>f.density)])
 const excess=e.density/normal
 const deviation=Math.max(0,1-excess)*85+Math.max(0,excess-1)*52
 const agreement=peers.reduce((v,p)=>v+p.s,0)/peers.length
 e.quality=clamp(Math.round(e.quality-deviation-Math.max(0,.8-agreement)*35),0,100)
}
function decide(e){
 const {id,quality,white,box,item}=e
 const votes=e.near.filter(({f})=>reliable(f)&&f.quality>=56)
 const first=votes[0],label=first?.f.item.ch
 const similarity=first?.s||0,other=votes.find(p=>p.f.item.ch!==label)
 const gap=+(similarity-Math.max(other?.s||0,.45)).toFixed(3)
 const supports=[]
 for(const p of votes){
  if(p.f.item.ch!==label||p.s<.7||supports.some(o=>overlap(p.f.box,o.f.box)))continue
  supports.push(p)
 }
 const safe=first&&similarity>=.74&&gap>=.115&&quality>=43&&
  (first.f.item.checked||supports.length>=2||similarity>=.86&&first.f.item.score>=90&&item.score<78)
 // OCR deletions can shift a whole run by one cell. Do not double a neighbour.
 // Distant columns need stronger agreement, particularly for confident originals.
 const local=supports.some(p=>p.f.item.region===item.region)
 const supported=first&&(first.f.item.checked||first.f.quality>=70&&
  (local||similarity>=.89||supports.length>=3&&quality>=66&&similarity>=.78))
 const suggest=!!(safe&&supported&&!item.checked&&label!==item.ch&&!item.adjacent?.includes(label)&&
  (item.score<92||similarity>=.84||supports.length>=3)&&
  (quality>=60||first.f.item.checked||supports.length>=6))
 // Rank by print quality after checking the label and the physical resemblance.
 // A matching OCR code alone cannot license pasting a glyph into a damaged cell.
 const options=votes.filter(({f,s})=>f.endorsed&&f.item.ch===item.ch&&s>=.69&&f.quality>=80&&
  Math.min(e.em,f.em)>=.86*Math.max(e.em,f.em)&&
  (f.item.region===item.region?s>=.76||supports.length>=3:s>=.82)&&f.quality>=quality+3&&
  f.density>=e.density*.78&&f.density<=e.density*1.32)
 options.sort((a,b)=>b.f.quality-a.f.quality||b.s-a.s)
 const donor=label===item.ch&&similarity>=.68&&gap>=.055&&quality>=40&&
  (reliable(e)||safe)&&options.length?options[0].f.id:null
 return {id,box,white,...(item.crop?{crop:item.crop}:{}),quality,endorsed:e.endorsed,match:first?.f.id??null,similarity,gap,suggest,donor,
  support:supports.length,alternatives:options.slice(0,6).map(a=>a.f.id)}
}
export function buildBank({gray,width,height,items}){
 const groups=new Map(),out=items.map(()=>null)
 for(const [i,t] of items.entries()){
  const e=feature(gray,width,height,t,i)
  if(!e)continue
  if(!groups.has(t.group))groups.set(t.group,[])
  groups.get(t.group).push(e)
 }
 for(const group of groups.values()){
  for(const e of group)e.near=near(e,group)
  for(const e of group)quality(e)
  // Check the donor in the reverse direction too. A sharp but mislabelled
  // crop must not win on the strength of its clean edges alone.
  for(const e of group){
   const best=e.near.find(({f})=>reliable(f)&&f.quality>=56)
   e.endorsed=!!(e.item.checked||best&&best.s>=.69&&best.f.item.ch===e.item.ch)
  }
  for(const e of group)out[e.id]=decide(e)
 }
 return out
}
