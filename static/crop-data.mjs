// Crop addresses are anchored to the original scan and row, independently
// of the current reading. No edit ever writes into the shared page raster.
export const cropKey=t=>[t.line,t.j,...t.box.map(Math.round)].join(',')
export const maskKeyFor=e=>e.crop?'#'+e.crop.removed.join(','):''
export function limits(box,width,height){
 const [l,t,r,b]=box.map(Math.round),d=Math.round(Math.max(8,Math.min(32,Math.max(r-l,b-t)*.6)))
 return [Math.max(0,l-d),Math.max(0,t-d),Math.min(width,r+d),Math.min(height,b+d)]
}
export function checkBox(box,bounds){
 if(!Array.isArray(box)||box.length!==4||!box.every(Number.isInteger))return false
 const [l,t,r,b]=box
 return l>=bounds[0]&&t>=bounds[1]&&r<=bounds[2]&&b<=bounds[3]&&
  r-l>=8&&b-t>=8&&Math.max(r-l,b-t)<=192
}
export function moveBox(box,bounds,handle,dx,dy){
 const [l,t,r,b]=box,[x,y,u,v]=bounds
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,Math.round(n)))
 if(handle==='move'){
  const i=clamp(dx,x-l,u-r),j=clamp(dy,y-t,v-b)
  return [l+i,t+j,r+i,b+j]
 }
 return [handle.includes('w')?clamp(l+dx,Math.max(x,r-192),r-8):l,
  handle.includes('n')?clamp(t+dy,Math.max(y,b-192),b-8):t,
  handle.includes('e')?clamp(r+dx,l+8,Math.min(u,l+192)):r,
  handle.includes('s')?clamp(b+dy,t+8,Math.min(v,t+192)):b]
}
export function editPatch(raw,box,removed,width){
 const [l,t,r,b]=box
 const gray=new Uint8Array((r-l)*(b-t))
 for(let j=t;j<b;j++){
  const a=(j-raw.top)*raw.width+l-raw.left
  gray.set(raw.gray.subarray(a,a+r-l),(j-t)*(r-l))
 }
 const pixels=[]
 for(const z of removed){
  if(!Number.isSafeInteger(z))continue
  const i=z%width,j=Math.floor(z/width)
  if(l<=i&&i<r&&t<=j&&j<b){
   gray[(j-t)*(r-l)+i-l]=255
   pixels.push(z)
  }
 }
 return {box:box.slice(),gray,removed:pixels.sort((a,b)=>a-b)}
}
export function cropEdges(scan,e){
 const [l,t,r,b]=e.box,w=r-l,h=b-t
 const ink=(x,y)=>e.crop?e.crop.gray[(y-t)*w+x-l]<151:scan.gray[y*scan.width+x]<151
 const sides=[0,0,0,0]
 for(let y=t;y<b;y++){
  if(ink(l,y)&&ink(l+1,y))sides[0]++
  if(ink(r-1,y)&&ink(r-2,y))sides[2]++
 }
 for(let x=l;x<r;x++){
  if(ink(x,t)&&ink(x,t+1))sides[1]++
  if(ink(x,b-1)&&ink(x,b-2))sides[3]++
 }
 const label=['左','上','右','下'].filter((_,i)=>sides[i]).join('')
 return {label,score:sides.reduce((n,k)=>n+k,0)/Math.max(w,h)}
}
