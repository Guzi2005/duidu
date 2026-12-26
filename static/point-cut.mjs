import {separate} from './cutout.mjs'

// No layout data. Search the scan from the pointer, allowing one broken
// pixel between strokes. Rank by ink mass as well as distance to the tap.
export function pointCut(rgba,w,h,x,y){
 const unit=Math.max(1,Math.round(Math.min(w,h)/1200))
 const radius=Math.min(140,Math.max(64,unit*42))
 const visited=new Uint8Array(w*h)
 const dark=i=>rgba[4*i+3]>120&&rgba[4*i]*.3+rgba[4*i+1]*.59+rgba[4*i+2]*.11<155
 const queue=new Int32Array(Math.min(w*h,3000000))
 const gap=Math.min(3,Math.max(2,unit))
 let best,score=0
 for(let v=Math.max(0,y-radius);v<=Math.min(h-1,y+radius);v++)
 for(let u=Math.max(0,x-radius);u<=Math.min(w-1,x+radius);u++){
  const start=v*w+u
  if(visited[start]||!dark(start))continue
  let n=1,l=u,r=u,t=v,b=v,dist=Infinity
  queue[0]=start;visited[start]=1
  for(let j=0;j<n;j++){
   const k=queue[j],cx=k%w,cy=Math.floor(k/w)
   l=Math.min(l,cx);r=Math.max(r,cx);t=Math.min(t,cy);b=Math.max(b,cy)
   dist=Math.min(dist,(cx-x)**2+(cy-y)**2)
   for(let row=Math.max(0,cy-gap);row<=Math.min(h-1,cy+gap);row++){
    const end=row*w+Math.min(w-1,cx+gap)
    for(let i=row*w+Math.max(0,cx-gap);i<=end;i++){
     if(visited[i])continue
     visited[i]=1
     if(dark(i)){
      if(n>=queue.length)throw Error('墨迹相连范围过大，请先裁切页面。')
      queue[n++]=i
     }
    }
   }
  }
  const width=r-l+1,height=b-t+1
  if((dist>radius**2*.35&&(x<l||x>r||y<t||y>b))||n<120||Math.min(width,height)<16||n<width*height*.035||dist>radius**2)continue
  const rank=Math.sqrt(n)/(1+dist/(radius*radius*.2))
  if(rank>score){best={l,r,t,b,pts:queue.slice(0,n)};score=rank}
 }
 if(!best)return null
 let {l,r,t,b,pts}=best
 // A near-rectangular print may be joined to a neighbouring column by
 // a paper crease. Find sustained full-height support before trimming.
 const lo=new Int32Array(r-l+1).fill(h),hi=new Int32Array(r-l+1)
 for(const k of pts){
  const i=k%w-l,j=Math.floor(k/w)
  lo[i]=Math.min(lo[i],j);hi[i]=Math.max(hi[i],j)
 }
 const tall=hi.map((v,i)=>Number(v-lo[i]>(b-t)*.80))
 const first=tall.indexOf(1),last=tall.lastIndexOf(1)
 const steep=i=>i<0||i>=lo.length||hi[i]-lo[i]<(b-t)*.55
 const rectangular=first>=0&&steep(first-unit*5)&&steep(last+unit*5)&&last-first>(r-l)*.45&&tall.reduce((a,b)=>a+b,0)>(last-first)*.82
 if(rectangular){
  r=l+last+unit*2
  l+=first-unit*2
 }
 const pad=Math.min(96,unit*16)
 const minX=l,maxX=r
 l=Math.max(0,l-pad);t=Math.max(0,t-pad);r=Math.min(w-1,r+pad);b=Math.min(h-1,b+pad)
 const W=r-l+1,H=b-t+1
 if(W*H>16000000)throw Error("插图范围过大，请先裁切。")
 const mask=new Uint8ClampedArray(W*H*4).fill(255)
 for(const k of pts){
  const u=k%w-l,v=Math.floor(k/w)-t
  if(u>=0&&u<W&&v>=0&&v<H&&(!rectangular||u+l>=minX&&u+l<=maxX))mask[4*(v*W+u)]=0
 }
 // Rejoin nearby detached hatch marks and small fittings. Test distance
 // against the original seed only, so proximity cannot chain into type.
 const reach=unit*4,near=new Uint8Array(W*H)
 for(let j=reach;j<H-reach;j++)for(let i=reach;i<W-reach;i++){
  const k=j*W+i
  if(mask[k*4]||(!mask[(k-1)*4]&&!mask[(k+1)*4]&&!mask[(k-W)*4]&&!mask[(k+W)*4]))continue
  for(let v=k-reach*W;v<=k+reach*W;v+=W)near.fill(1,v-reach,v+reach+1)
 }
 const allowed=i=>!rectangular||i%W+l>=minX&&i%W+l<=maxX
 const ink=i=>dark((t+Math.floor(i/W))*w+l+i%W)
 for(let k=0;k<near.length;k++){
  if(near[k]!==1||!mask[k*4]||!allowed(k)||!ink(k))continue
  queue[0]=k;near[k]=2
  let n=1,edge=false,min=W,max=0,low=H,high=0
  for(let j=0;j<n;j++){
   const m=queue[j],u=m%W,v=Math.floor(m/W)
   min=Math.min(min,u);max=Math.max(max,u);low=Math.min(low,v);high=Math.max(high,v)
   if(u<2||u>=W-2||v<2||v>=H-2){edge=true;continue}
   for(let row=m-2*W;row<=m+2*W;row+=W)for(let z=row-2;z<=row+2;z++){
    if(near[z]===2||!mask[z*4]||!allowed(z)||!ink(z))continue
    if(n===queue.length){edge=true;break}
    near[z]=2;queue[n++]=z
   }
  }
  if(!edge&&high-low<3*(max-min)&&max-min>=unit*2&&n>=Math.max(12,unit*18,Math.min(140,pts.length*.0016))&&n<pts.length*.04)for(let i=0;i<n;i++)mask[queue[i]*4]=0
 }
 separate(mask,W,H,false,Math.min(8,unit*3))
 let left=W,right=0,top=H,bottom=0
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const z=4*(j*W+i)
  if(!mask[z+3])continue
  left=Math.min(left,i);right=Math.max(right,i);top=Math.min(top,j);bottom=Math.max(bottom,j)
  const k=4*((t+j)*w+l+i)
  for(let c=0;c<4;c++)mask[z+c]=rgba[k+c]
 }
 if(right<=left||bottom<=top)return null
 const width=right-left+1,height=bottom-top+1,data=new Uint8ClampedArray(width*height*4)
 for(let i=0;i<height;i++){
  const a=4*((i+top)*W+left)
  data.set(mask.subarray(a,a+4*width),i*4*width)
 }
 return {data,width,height,x:l+left,y:t+top}
}
