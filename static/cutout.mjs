// Close small breaks in an ink outline before flooding paper from the exterior.
// Only the mask changes. Interior paper and print keep their original colours.
export function separate(data,w,h,inkOnly=false,r=2){
 const pad=r+1,W=w+2*pad,N=W*(h+2*pad),wall=new Uint8Array(N)
 const half=Array.from({length:2*r+1},(_,j)=>r===2?r:Math.round(Math.sqrt(r*r-(j-r)**2)))
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=4*(y*w+x),a=data[i+3],v=Math.min(data[i],data[i+1],data[i+2])
  if(inkOnly){
   const opacity=1-v/255
   data[i+3]=a*opacity
   if(opacity)for(let c=i;c<i+3;c++)data[c]=(data[c]-v)/opacity
  }else if(a&&v<175){
   const k=(y+pad)*W+x+pad
   for(let d=-r;d<=r;d++)wall.fill(1,k+d*W-half[d+r],k+d*W+half[d+r]+1)
  }
 }
 if(inkOnly)return
 const q=new Uint32Array(N)
 let end=0
 function mark(k){if(k>=0&&k<N&&!wall[k]){wall[k]=2;q[end++]=k}}
 mark(0)
 for(let j=0;j<end;j++){
  const k=q[j];mark(k-1);mark(k+1);mark(k-W);mark(k+W)
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,k=(y+pad)*W+x+pad
  let outside=wall[k]===2
  for(let d=-r;!outside&&d<=r;d++){
   for(let j=-half[d+r];j<=half[d+r];j++)if(wall[k+d*W+j]===2){outside=true;break}
  }
  if(outside)data[i+3]=0
 }
}
