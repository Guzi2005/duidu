import {intersects} from './ocr-mask.mjs'

// Describe the ink, not the editor rectangle. Trim only a small fraction of
// marginal mass, then pool ink into a common grid with a one-cell margin.
const N=16
function span(a,mass){
 let left=0,right=a.length,l=0,r=0
 while(left+1<right&&l+a[left]<=mass*.012)l+=a[left++]
 while(right>left+1&&r+a[right-1]<=mass*.012)r+=a[--right]
 return [left,right]
}
export function describeType(s){
 const [x,y,r,b]=s.box,w=r-x,h=b-y
 const cols=new Float32Array(w),rows=new Float32Array(h)
 const a=new Float32Array(N*N)
 let mass=0
 for(let i=0;i<s.gray.length;i++){
  const v=Math.max(0,235-s.gray[i])
  mass+=v;cols[i%w]+=v;rows[i/w|0]+=v
 }
 const [l,u]=span(cols,mass),[t,d]=span(rows,mass)
 for(let j=t;j<d;j++)for(let i=l;i<u;i++){
  const X=.5+(i+.5-l)*(N-2)/(u-l),Y=.5+(j+.5-t)*(N-2)/(d-t)
  const p=(Y|0)*N+(X|0),dx=X%1,dy=Y%1,v=Math.max(0,235-s.gray[j*w+i])
  a[p]+=(1-dx)*(1-dy)*v;a[p+1]+=dx*(1-dy)*v
  a[p+N]+=(1-dx)*dy*v;a[p+N+1]+=dx*dy*v
 }
 const avg=a.reduce((n,x)=>n+x,0)/(N-2)**2
 let sum=0
 for(let k=0;k<a.length;k++){
  const x=k%N,y=k/N|0
  a[k]=x&&y&&x<N-1&&y<N-1?a[k]-avg:0
  sum+=a[k]**2
 }
 const scale=Math.sqrt(sum)||1
 for(let k=0;k<a.length;k++)a[k]/=scale
 return {id:s.id,ch:s.ch,box:s.box,group:s.group,w,h,a,extent:[l,t,u,d]}
}

export function likeness(a,b){
 let dot=0
 for(let i=0;i<N*N;i++)dot+=a.a[i]*b.a[i]
 if(dot<.27)return dot
 let best=dot
 for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
  if(!x&&!y)continue
  const off=y*N+x
  let z=0
  for(let i=N+1;i<N*(N-1)-1;i++)z+=a.a[i]*b.a[i+off]
  best=Math.max(best,z-.02*(x*x+y*y))
 }
 return best
}
const scaleRatio=(a,b)=>Math.min(a.w/b.w,b.w/a.w,a.h/b.h,b.h/a.h)
export const larger=(ref,target)=>Math.min(ref.w,ref.h)>=1.25*Math.max(target.w,target.h)

// Complete linkage prevents an intermediate, worn print joining two
// incompatible designs. Cluster IDs are local exemplar IDs, not font IDs.
export function clusterTypes(group,threshold=.69){
 const sorted=group.slice().sort((a,b)=>a.id-b.id),clusters=new Map(),edges=[],links=new Map()
 for(const a of sorted){
  clusters.set(a.id,[a.id]);links.set(a.id,new Set())
  for(const b of sorted){
   if(b.id>=a.id)break
   if(a.ch!==b.ch||a.group!==b.group||scaleRatio(a,b)<.8||intersects(a.box,b.box))continue
   const score=likeness(a,b)
   if(score<threshold)continue
   edges.push({a:a.id,b:b.id,score});links.get(a.id).add(b.id);links.get(b.id).add(a.id)
  }
 }
 for(const e of edges.sort((a,b)=>b.score-a.score)){
  const a=clusters.get(e.a),b=clusters.get(e.b)
  if(a===b||!a.every(id=>b.every(j=>links.get(id).has(j))))continue
  const ids=a.concat(b).sort((x,y)=>x-y)
  for(const id of ids)clusters.set(id,ids)
 }
 return clusters
}

// Never read the query's transcription. Compare the best distinct readings,
// rather than letting many copies of a common character stuff the ballot.
export function readType(query,library,floor=0){
 const labels=new Map()
 for(const ref of library){
  if(query.id===ref.id||intersects(query.box,ref.box))continue
  const big=Math.min(ref.w,ref.h)>=floor&&larger(ref,query)
  if(!big&&(scaleRatio(query,ref)<.8||ref.group!==query.group))continue
  const score=likeness(query,ref)
  if(score<.28)continue
  const k=big?'large':'near'
  const v=labels.get(ref.ch)||{ch:ref.ch}
  if(!v[k]||v[k].score<score)v[k]={score,id:ref.id}
  labels.set(ref.ch,v)
 }
 const rows=Array.from(labels.values())
 function pick(key){
  const votes=rows.filter(r=>r[key]).sort((a,b)=>b[key].score-a[key].score)
  const top=votes[0]
  if(!top)return null
  const {score,id}=top[key]
  return {ch:top.ch,score,id,gap:score-Math.max(.35,votes[1]?.[key].score||0)}
 }
 return {near:pick('near'),large:pick('large')}
}

export function largeFloor(library){
 const sizes=library.map(t=>Math.min(t.w,t.h)).sort((a,b)=>a-b)
 return sizes.length?1.5*sizes[Math.floor(sizes.length/2)]:Infinity
}
export function largeVote({near,large}){
 if(!large||large.score<.6||large.gap<.15)return null
 if(near&&near.ch!==large.ch&&(near.score>=.58||near.score+.12>=large.score))return null
 return large
}

// Limit quadratic work on very common characters. Unclassified outliers
// cannot bridge different groups. Keep the same code and print family.
export function typeFamilies(library){
 const grouped=new Map(),families=new Map()
 for(const t of library){
  const key=t.ch+'/'+t.group
  if(!grouped.has(key))grouped.set(key,[])
  grouped.get(key).push(t)
 }
 for(const group of grouped.values()){
  const map=clusterTypes(group.slice(0,96)),sets=[...new Set(map.values())]
  const byId=new Map(group.map(t=>[t.id,t]))
  for(const t of group){
   const members=map.get(t.id)||[t.id]
   const alt=members.length<2?[]:sets.filter(ids=>ids!==members&&ids.length>=2&&
    ids.some(id=>scaleRatio(t,byId.get(id))>=.8))
   families.set(t.id,{cluster:members[0],count:members.length,other:alt.map(a=>a[0])})
  }
 }
 return families
}

// Crop IDs from an imported record are unrelated to live OCR item IDs.
// Keep them in different namespaces. Physical overlap is still excluded.
export function crossRead(samples,queries){
 const lib=samples.map(describeType).filter(t=>/^\p{Script=Han}$/u.test(t.ch))
 const floor=largeFloor(lib),big=lib.filter(t=>Math.min(t.w,t.h)>=floor)
 const results=[]
 if(!big.length)return results
 for(const s of queries){
  const q=describeType({...s,id:-1-s.id})
  if(!largeVote(readType(q,big,floor)))continue
  const votes=readType(q,lib,floor),v=largeVote(votes)
  if(!v||v.ch===s.ch)continue
  results.push({id:s.id,box:s.box,from:s.ch,corroborated:votes.near?.ch===v.ch&&votes.near.score>=.6,...votes})
 }
 return results.sort((a,b)=>b.large.score-a.large.score||a.id-b.id)
}
