import {pointCut} from './point-cut.mjs'
import {outlinePath} from './paper-layout.mjs'

// Find textured, substantial connected prints. No catalogue of page positions.
// A large headline may have a similar area, but comparatively few ink edges.
export function figureSeeds(rgba,w,h,unit){
 const ink=new Uint8Array(w*h),q=new Int32Array(w*h)
 for(let i=0;i<ink.length;i++)ink[i]=rgba[4*i+3]>120&&rgba[4*i+1]<155
 const seeds=[],gap=2,min=Math.max(44,unit*75)
 for(let i=0;i<ink.length;i++){
  if(!ink[i])continue
  let l=w,t=h,r=0,b=0,n=1,edges=0
  ink[i]=0;q[0]=i
  for(let j=0;j<n;j++){
   const k=q[j],a=k%w,d=k/w|0
   l=Math.min(l,a);t=Math.min(t,d);r=Math.max(r,a);b=Math.max(b,d)
   if(a<w-1&&rgba[4*k+5]>=155)edges++
   for(let y=Math.max(0,d-gap);y<=Math.min(h-1,d+gap);y++){
    const end=y*w+Math.min(w-1,a+gap)
    for(let z=y*w+Math.max(0,a-gap);z<=end;z++)if(ink[z]){ink[z]=0;q[n++]=z}
   }
  }
  const W=r-l+1,H=b-t+1,density=n/(W*H)
  if(Math.min(W,H)<min||Math.max(W/H,H/W)>3.5||density<.085||density>.78||
     n<Math.max(1400,unit*unit*3800)||n>edges*Math.max(3.5,unit*2.1))continue
  // Keep a seed on real ink, even when a wheel or label is white inside.
  let best=i,dist=Infinity
  for(let j=0;j<n;j++){
   const k=q[j],d=(k%w-(l+r)/2)**2+((k/w|0)-(t+b)/2)**2
   if(d<dist){best=k;dist=d}
  }
  seeds.push({x:best%w,y:best/w|0,n})
 }
 return seeds.sort((a,b)=>b.n-a.n).slice(0,12)
}
const overlap=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]))
const area=([x,y,r,b])=>(r-x)*(b-y)
export function illustrationBank(img,regions,crop){
 const cache=new Map(),unit=Math.max(.6,Math.min(img.naturalWidth,img.naturalHeight)/1400)
 const hints=regions.filter(r=>r.kind==='image')
 return box=>{
  const key=box.join(',')
  if(cache.has(key))return cache.get(key)
  const [x,y,r,b]=box,figures=[]
  const known=hints.filter(h=>overlap(h.box,box)>=area(h.box)*.75)
  function include(rect,canvas,method,hint){
   if(figures.some(f=>overlap(f.box,rect)>.65*Math.min(area(f.box),area(rect))))return
   figures.push({box:rect,method,label:hint?.label||'插图',src:canvas.toDataURL('image/png')})
  }
  function manual(hint){
   const [l,t,u,d]=hint.box,c=document.createElement('canvas')
   if(area(hint.box)>16000000)return
   c.width=u-l;c.height=d-t
   const g=c.getContext('2d')
   g.clip(outlinePath(hint,true),'evenodd');g.drawImage(img,-l,-t)
   include(hint.box,c,'region',hint)
  }
  for(const h of known)if(!h.auto)manual(h)
  if(area(box)<=16000000&&Math.min(r-x,b-y)>=44){
   const c=crop(img,box),w=c.width,h=c.height
   const pixels=c.getContext('2d').getImageData(0,0,w,h).data
   for(const seed of figureSeeds(pixels,w,h,unit)){
    let cut
    try{cut=pointCut(pixels,w,h,seed.x,seed.y)}catch{continue}
    if(!cut)continue
    const l=x+cut.x,t=y+cut.y,rect=[l,t,l+cut.width,t+cut.height]
    const tile=document.createElement('canvas')
    tile.width=cut.width;tile.height=cut.height
    tile.getContext('2d').putImageData(new ImageData(cut.data,cut.width,cut.height),0,0)
    include(rect,tile,'ink',known.find(k=>overlap(k.box,rect)>.5*area(rect)))
   }
   c.width=0
  }
  for(const h of known)if(h.auto&&!figures.some(f=>overlap(f.box,h.box)>.5*area(h.box)))manual(h)
  figures.sort((a,b)=>a.box[0]-b.box[0])
  if(cache.size>=48)cache.delete(cache.keys().next().value)
  cache.set(key,figures)
  return figures
 }
}
