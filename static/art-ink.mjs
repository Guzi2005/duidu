// Only modify the recognition copy. Preserve the source scan even for inverse type.
export function artInk(data,w,h,mode){
 const n=w*h,ink=new Uint8Array(n)
 for(let i=0;i<n;i++){
  const k=i*4
  ink[i]=data[k+3]>100&&(data[k]*.27+data[k+1]*.6+data[k+2]*.13<160)?1:0
 }
 if(mode==='disc'){
  // Majority filter closes single-pixel breaks in the edge before flood fill.
  if(Math.min(w,h)>=50){
   const src=ink.slice()
   for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x
    let sum=0
    for(let j=i-w;j<=i+w;j+=w)sum+=src[j-1]+src[j]+src[j+1]
    ink[i]=sum>=5?1:0
   }
  }
  // Outside paper is connected to an edge, unlike white counters cut in black discs.
  const q=new Int32Array(n)
  let tail=0
  function visit(p){if(!ink[p]){ink[p]=2;q[tail++]=p}}
  for(let x=0;x<w;x++){visit(x);visit(n-w+x)}
  for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1)}
  for(let i=0;i<tail;i++){
   const p=q[i]
   if(p%w)visit(p-1)
   if(p%w<w-1)visit(p+1)
   if(p>=w)visit(p-w)
   if(p<n-w)visit(p+w)
  }
 }
 if(mode==='hollow'){
  // Bridge short gaps between the two rims of a stroke. Keep wider counters open.
  const width=Math.max(2,Math.min(12,Math.round(Math.min(w,h)*.034))),src=ink.slice()
  for(let i=0;i<n;i++)if(src[i]){
   for(const step of [1,w]){
    const limit=Math.min(width+1,step===1?w-i%w-1:h-1-Math.floor(i/w))
    let j=1
    while(j<=limit&&!src[i+j*step])j++
    if(j<=limit)for(let d=1;d<j;d++)ink[i+d*step]=1
   }
  }
 }
 // Isolated pinholes in the printed disc are paper grain.
 if(mode==='disc'){
  const src=ink.slice()
  for(let i=w+1;i<n-w-1;i++)if(src[i]===0&&src[i-1]&&src[i+1]&&src[i-w]&&src[i+w])ink[i]=1
 }
 for(let i=0;i<n;i++){
  const black=mode==='hollow'?ink[i]===1:ink[i]===0
  data[i*4]=data[i*4+1]=data[i*4+2]=black?0:255
  data[i*4+3]=255
 }
}
