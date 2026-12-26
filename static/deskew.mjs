// Clockwise correction in screen coordinates. The scan itself never moves.
export function rotation([l,t,r,b],degrees){
 const w=r-l,h=b-t,a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
 const width=Math.ceil(Math.abs(w*c)+Math.abs(h*s)),height=Math.ceil(Math.abs(w*s)+Math.abs(h*c))
 function inverse(x,y){
  x-=width/2;y-=height/2
  return [l+w/2+c*x+s*y,t+h/2-s*x+c*y]
 }
 function box([x,y,u,v]){
  const pts=[[x,y],[u,y],[u,v],[x,v]].map(([i,j])=>inverse(i,j))
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
  const left=Math.max(l,Math.min(r-1,Math.min(...xs))),top=Math.max(t,Math.min(b-1,Math.min(...ys)))
  return [left,top,Math.min(r,Math.max(left+1,...xs)),Math.min(b,Math.max(top+1,...ys))]
 }
 return {width,height,a,inverse,box}
}
export function upright(source,degrees,region){
 if(!degrees)return source
 const {width,height,a}=rotation([0,0,source.width,source.height],degrees)
 if(width*height>32000000)throw Error('请缩小斜排选区。')
 const c=document.createElement('canvas');c.width=width;c.height=height
 const g=c.getContext('2d')
 g.fillStyle='white';g.fillRect(0,0,width,height)
 g.translate(width/2,height/2);g.rotate(a);g.drawImage(source,-source.width/2,-source.height/2)
 const triangle=region?.outline||region?.polygons?.[0]?.[0]
 if(triangle?.length===3&&region.dir!=='h'&&width*height<=12000000){
  const im=g.getImageData(0,0,width,height)
  trimDivider(im.data,width,height);g.putImageData(im,0,0)
 }
 return c
}
export const corners={
 bl:[[0,0],[1,1],[0,1]],br:[[1,0],[1,1],[0,1]],
 tl:[[0,0],[1,0],[0,1]],tr:[[0,0],[1,0],[1,1]]
}

// A diagonal frame becomes a vertical rule after rotation. Only exclude a
// narrow outer compartment when its divider is continuous and most ink
// lies on the other side. Work only on triangular recognition copies.
export function trimDivider(data,w,h){
 const band=Math.max(2,Math.min(8,Math.round(h/200)))
 const counts=new Uint32Array(w),hits=new Uint8Array(w*h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[4*(y*w+x)+1]<158){
  counts[x]++
  hits.fill(1,y*w+Math.max(0,x-band),y*w+Math.min(w,x+band+1))
 }
 const minRun=Math.max(45,h*.2)
 const rails=[]
 for(let x=0;x<w;x++){
  let start=0,last=-10,best=0
  for(let y=0;y<h;y++)if(hits[y*w+x]){
   if(y-last>2)start=y
   last=y;best=Math.max(best,y-start+1)
  }
  if(best<minRun)continue
  const prev=rails.at(-1)
  if(prev&&x-prev[1]<=band)prev[1]=x
  else rails.push([x,x])
 }
 let left=0,right=w
 for(const [x,r] of rails){
  if(r-x>band*4)continue
  const lo=Math.max(0,x-band),hi=Math.min(w,r+band+1)
  let a=0,b=0
  for(let i=0;i<lo;i++)a+=counts[i]
  for(let i=hi;i<w;i++)b+=counts[i]
  if(a<b*.12)left=Math.max(left,hi)
  if(b<a*.12)right=Math.min(right,lo)
 }
 if(left>=right)return
 for(let y=0;y<h;y++){
  data.fill(255,4*y*w,4*(y*w+left))
  data.fill(255,4*(y*w+right),4*(y+1)*w)
 }
}
