// Only refine isolated, estimated single-character cells. Search the original
// scan for white gutters, then measure the ink within the four cuts.
export function fitInk({width:w,height:h,data},box){
 const [l,t,r,b]=box.map(Math.round),dx=r-l,dy=b-t
 if(Math.min(dx,dy)<12||Math.max(dx,dy)>320||dx>dy*2||dy>dx*2)return
 const stride=data.length===w*h?1:4
 const dark=(x,y)=>{
  const i=(y*w+x)*stride
  return stride===1?data[i]<144:data[i+3]>155&&data[i]+data[i+1]*2+data[i+2]<576
 }
 // A lone black pixel in a white gutter is usually scan noise.
 function ink(x,y){
  if(!dark(x,y))return false
  return x>0&&dark(x-1,y)||y>0&&dark(x,y-1)||x+1<w&&dark(x+1,y)||y+1<h&&dark(x,y+1)
 }
 function cut(axis,edge,size,start,end){
  let best=Infinity,pos
  for(let i=Math.max(0,edge-Math.floor(size*.27));i<Math.min(axis?h:w,edge+size*.27);i++){
   let count=0
   for(let j=start;j<end;j++)if(axis?ink(j,i):ink(i,j))count++
   const cost=count*3+Math.abs(i-edge)/size
   if(cost<best){best=cost;pos=i}
  }
  return pos
 }
 const x=l+Math.round(.14*dx),y=t+Math.round(.14*dy)
 let top=cut(1,t,dy,x,r-(x-l)),bottom=cut(1,b,dy,x,r-(x-l))
 const left=cut(0,l,dx,top,bottom),right=cut(0,r,dx,top,bottom)
 top=cut(1,t,dy,left,right);bottom=cut(1,b,dy,left,right)
 let a=w,c=h,u=0,v=0,n=0
 for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
  if(!ink(i,j))continue
  if(i===left||i===right||j===top||j===bottom)return
  a=Math.min(a,i);u=Math.max(u,i+1);c=Math.min(c,j);v=Math.max(v,j+1);n++
 }
 // An internal white band can split off a radical. Reject cuts that
 // discard a substantial part of the old cell or collapse onto one stroke.
 let lost=0
 for(let j=t;j<b;j++)for(let i=l;i<r;i++){
  if((i<left||i>right||j<top||j>bottom)&&ink(i,j))lost++
 }
 if(lost>n*.15)return
 if(n<dx*dy*.055||n>dx*dy*.71)return
 function plausible(lo,hi,center,size){
  return hi-lo>=.60*size&&hi-lo<=1.14*size&&Math.abs((lo+hi)/2-center)<=size*.19
 }
 if(plausible(a,u,(l+r)/2,dx)&&plausible(c,v,(t+b)/2,dy))return [a-1,c-1,u+1,v+1]
}

export function registerRows(scan,rows,card,verified=new Map()){
 const counts=new Map()
 for(const row of rows)for(const g of row.glyphs||[]){
  const key=g.box.join()
  counts.set(key,(counts.get(key)||0)+1)
 }
 let changed=0
 for(const row of rows)for(const g of row.glyphs||[]){
  if(!g.estimated||counts.get(g.box.join())!==1||!/^\p{Script=Han}$/u.test(g.ch))continue
  const anchors=(verified.get(g.ch)||[]).filter(b=>overlap(g.box,b)>.55)
  const local=g.box.map((n,i)=>n-card[i%2])
  const fit=anchors.length===1?anchors[0]:/^[一二三十丨]$/.test(g.ch)||local[0]<0||local[1]<0||local[2]>scan.width||local[3]>scan.height
   ?null:fitInk(scan,local)?.map((n,i)=>n+card[i%2])
  if(!fit)continue
  const [l,t,r,b]=fit,x=(l+r)/2,y=(t+b)/2
  if(x<card[0]||x>=card[2]||y<card[1]||y>=card[3])continue
  g.registration=anchors.length===1?'verified':'ink'
  g.priorBox=g.box;g.box=fit;delete g.estimated;changed++
 }
 return changed
}

export function verifiedIndex(samples){
 const index=new Map()
 for(const s of samples){
  if(!index.has(s.ch))index.set(s.ch,[])
  index.get(s.ch).push(s.box)
 }
 return index
}
function overlap(a,b){
 const area=x=>(x[2]-x[0])*(x[3]-x[1])
 const shared=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]))
 return shared/(area(a)+area(b)-shared)
}
