// Coarse-to-fine search around a manually identified repeated advertisement.
// Match the word neighborhood first. A single common glyph is not proof that
// two ads have the same wording. Return coordinates only, never a correction.
export function matchReprint(a,b,box,shift,radius=48){
 const [x,y,r,d]=box,w=r-x,h=d-y
 const span=Math.floor(Math.max(w,h)/2)
 const left=Math.max(0,x-span),top=Math.max(0,y-span)
 const right=Math.min(a.width,r+span),bottom=Math.min(a.height,d+span)
 const [sx,sy]=shift
 function score(dx,dy,step,center=false){
  const l=center?x:left,t=center?y:top,u=center?r:right,v=center?d:bottom
  if(l+dx<0||t+dy<0||u+dx>b.width||v+dy>b.height)return -1
  let n=0,ab=0,A=0,B=0
  for(let j=t;j<v;j+=step){
   const p=j*a.width,q=(j+dy)*b.width+dx
   for(let i=l+(step===1?0:Math.floor((j-t)/step)%step);i<u;i+=step){
    const m=+(a.gray[p+i]<128),k=+(b.gray[q+i]<128)
    n++;A+=m;B+=k;ab+=m*k
   }
  }
  return (ab*n-A*B)/Math.sqrt(Math.max(1,A*B*(n-A)*(n-B)))
 }
 const coarse=[]
 for(let j=sy-radius;j<=sy+radius;j+=2)for(let i=sx-radius;i<=sx+radius;i+=2){
  const z=score(i,j,3)
  if(z>.12)coarse.push({i,j,z})
 }
 let best=-1,dx,dy
 for(const {i,j} of coarse.sort((a,b)=>b.z-a.z).slice(0,5)){
  for(let k=j-2;k<=j+2;k++)for(let l=i-2;l<=i+2;l++){
   const s=score(l,k,1)
   if(s>best){best=s;dx=l;dy=k}
  }
 }
 if(best<.4)return null
 const glyph=score(dx,dy,1,true)
 return {box:[x+dx,y+dy,r+dx,d+dy],dx,dy,context:best,glyph}
}
