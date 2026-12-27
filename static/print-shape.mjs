// Crop coordinates are half open, in original scan pixels. Only descriptors
// are compared. Nothing from the reference newspaper is drawn onto the proof.
const N=16, L=N*N
function extent(proj,mass){
 let start=0,end=proj.length,s=0
 while(start<end&&s+proj[start]<mass*.02)s+=proj[start++]
 s=0
 while(end>start&&s+proj[end-1]<mass*.02)s+=proj[--end]
 return [start,end]
}
export function describe({gray,width,height},box=[0,0,width,height]){
 const [x,y,r,b]=box.map(Math.round),w=r-x,h=b-y
 if(x<0||y<0||r>width||b>height||w<5||h<5||w>256||h>256||!box.every(Number.isFinite))return null
 const rows=new Float32Array(h),cols=new Float32Array(w)
 let mass=0
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const a=Math.max(0,225-gray[(y+j)*width+x+i])
  rows[j]+=a;cols[i]+=a;mass+=a
 }
 if(mass<w*h*4||mass>w*h*154)return null
 const [u,v]=extent(cols,mass),[t,s]=extent(rows,mass)
 const size=Math.max(v-u,s-t)
 if(size<5)return null
 const ax=13/(.73*(v-u)+.27*size),ay=13/(.73*(s-t)+.27*size)
 const f=new Float32Array(L)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const a=225-gray[(y+j)*width+x+i]
  if(a<=0)continue
  const X=(i+.5-(u+v)/2)*ax+7.5,Y=(j+.5-(s+t)/2)*ay+7.5
  if(X<0||X>=15||Y<0||Y>=15)continue
  const l=Math.floor(X),p=Math.floor(Y),dx=X-l,dy=Y-p,k=p*N+l
  f[k]+=a*(1-dx)*(1-dy);f[k+1]+=a*dx*(1-dy)
  f[k+N]+=a*(1-dx)*dy;f[k+N+1]+=a*dx*dy
 }
 return normalize(f)
}
export function normalize(f){
 let sum=0,sq=0
 for(let i=0;i<L;i++)sum+=f[i]
 for(let i=0;i<L;i++){f[i]-=sum/L;sq+=f[i]*f[i]}
 if(!sq)return null
 for(let i=0;i<L;i++)f[i]/=Math.sqrt(sq)
 return f
}
export function sim(a,b){
 let sum=0
 for(let i=0;i<L;i++)sum+=a[i]*b[i]
 return sum
}
export function visualIndex(data){
 const index=new Map()
 for(const [letter,n,packed] of data.vectors){
  const v=Float32Array.from(atob(packed),c=>c.charCodeAt(0)-128)
  index.set(letter,{n,shape:normalize(v)})
 }
 return index
}
let pending
export function loadShapes(){
 return pending??=fetch(new URL('./jingbao-shapes.json',import.meta.url),{signal:globalThis.AbortSignal?.timeout?.(9000)})
  .then(r=>{if(!r.ok)throw Error('参照未载入');return r.json()})
  .then(visualIndex).catch(()=>{pending=null;return null})
}

// Reject off-centre fragments and rules before normalising their scale.
// Otherwise a sliver along the bottom can look exactly like an 一.
function centred({gray,width,height},box=[0,0,width,height]){
 const [x,y,r,b]=box.map(Math.round),w=r-x,h=b-y
 if(Math.min(w,h)<8||Math.min(w,h)<.59*Math.max(w,h))return false
 let n=0,cx=0,cy=0,core=0
 const cut=[0,0,0,0]
 for(let j=y;j<b;j++)for(let i=x;i<r;i++){
  const k=j*width+i
  if(gray[k]>=151)continue
  const u=(i+.5-x)/w,v=(j+.5-y)/h
  n++;cx+=u;cy+=v
  if(u>.18&&u<.82&&v>.18&&v<.82)core++
  if(i===x&&i&&gray[k-1]<151)cut[0]++
  if(j===y&&j&&gray[k-width]<151)cut[1]++
  if(i===r-1&&r<width&&gray[k+1]<151)cut[2]++
  if(j===b-1&&b<height&&gray[k+width]<151)cut[3]++
 }
 return n>=w*h*.05&&core>=n*.12&&Math.max(Math.abs(cx/n-.5),Math.abs(cy/n-.5))<=.21&&
  Math.max(cut[0]/h,cut[1]/w,cut[2]/h,cut[3]/w)<.32
}

// Compare only two actual readings. Missing classes must never count as
// evidence against a candidate. Scores are cosine similarities, not odds.
export function contrast(scan,box,a,b,index){
 if(!index||a===b||!index.has(a)||!index.has(b))return
 const A=index.get(a),B=index.get(b),d=describe(scan,box)
 if(!d||!centred(scan,box))return
 const x=sim(d,A.shape),y=sim(d,B.shape)
 if(Math.max(x,y)<.64||Math.abs(x-y)<.12)return
 return {ch:x>y?a:b,a:+x.toFixed(3),b:+y.toFixed(3),na:A.n,nb:B.n}
}
export function pairShapes(sections,scan,index){
 const result={}
 if(!index)return result
 let id=0
 for(const s of sections)for(const c of s.cells){
  const key=id++
  if(c.estimated||c.same||!c.box||['title','subtitle','masthead'].includes(s.role))continue
  const v=contrast(scan,c.box,c.a,c.b,index)
  if(v)result[key]={...v,box:c.box.map(Math.round)}
 }
 return result
}
