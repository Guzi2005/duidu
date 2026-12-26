// Close small breaks in an ink outline before flooding paper from the exterior.
// Only the mask changes. Interior paper and print keep their original colours.
export function separate(data,w,h,inkOnly=false){
 const W=w+6,N=W*(h+6),wall=new Uint8Array(N)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=4*(y*w+x),a=data[i+3],v=Math.min(data[i],data[i+1],data[i+2])
  if(inkOnly){
   const opacity=1-v/255
   data[i+3]=a*opacity
   if(opacity)for(let c=i;c<i+3;c++)data[c]=(data[c]-v)/opacity
  }else if(a&&v<175){
   const k=(y+3)*W+x+3
   for(let d=-2;d<=2;d++)wall.fill(1,k+d*W-2,k+d*W+3)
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
  const i=(y*w+x)*4,k=(y+3)*W+x+3
  let outside=wall[k]===2
  for(let d=-2;!outside&&d<=2;d++){
   for(let j=-2;j<=2;j++)if(wall[k+d*W+j]===2){outside=true;break}
  }
  if(outside)data[i+3]=0
 }
}
