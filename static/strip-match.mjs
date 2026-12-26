// Compare a whole unwrapped line, preserving kerning, stroke endings and counters.
// The horizontal alignment tolerates small discrepancies in tracking, not reordering.
export function profile(pixels,w,h,n,tone='dark',vertical=false){
 const ink=new Uint8Array(w*h),hist=new Uint32Array(256)
 let max=0
 for(let i=0;i<w*h;i++){
  const k=i*4,r=pixels[k],g=pixels[k+1],b=pixels[k+2]
  const light=(54*r+183*g+19*b)>>8
  const v=(tone==='color'?Math.max(r,g,b)-Math.min(r,g,b):tone==='light'?light:255-light)*pixels[k+3]/255
  hist[ink[i]=Math.round(v)]++
 }
 let floor=0,sum=0
 while(floor<255&&(sum+=hist[floor])<w*h*.12)floor++
 max=255;sum=0
 while(max>0&&(sum+=hist[max])<w*h*.025)max--
 if(max-floor<15)return null
 const threshold=floor+.42*(max-floor)
 let l=w,r=0,t=h,b=0
 const countX=new Uint32Array(w),countY=new Uint32Array(h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(ink[y*w+x]>threshold){countX[x]++;countY[y]++}
 for(let x=0;x<w;x++)if(countX[x]>h*.012){l=Math.min(l,x);r=x+1}
 for(let y=0;y<h;y++)if(countY[y]>w*.012){t=Math.min(t,y);b=y+1}
 if(l>=r||t>=b)return null
 const size=Math.max(24,Math.min(480,Math.round(n*19))),depth=32
 const matrix=new Float32Array(size*depth)
 const sw=vertical?depth:size,sh=vertical?size:depth
 // Four offset samples reduce aliasing on fine horizontal strokes.
 for(let j=0;j<sh;j++)for(let i=0;i<sw;i++){
  let total=0
  for(const a of [.25,.75])for(const c of [.25,.75]){
   const x=l+Math.floor((i+a)*(r-l)/sw),y=t+Math.floor((j+c)*(b-t)/sh)
   total+=Math.max(0,Math.min(1,(ink[y*w+x]-floor)/(max-floor)))
  }
  matrix[vertical?j*depth+i:i*depth+j]=total/4
 }
 let mass=0,verticalEdge=0
 for(let i=0;i<matrix.length;i++){
  mass+=matrix[i]
  if(i%depth>=8)verticalEdge+=Math.abs(matrix[i]-matrix[i-8])
 }
 return {mass:mass/matrix.length,variation:verticalEdge/Math.max(1,mass),matrix,size,depth,height:vertical?(r-l)/w:(b-t)/h,aspect:(r-l)/(b-t)}
}
export function align(a,b){
 const {matrix:x,size:n,depth:h}=a,y=b.matrix
 if(n!==b.size||h!==b.depth)throw Error('字样长度不匹配')
 const radius=Math.min(14,Math.ceil(n*.055))
 let prev=new Float32Array(n+1).fill(Infinity),next=prev.slice()
 prev[0]=0
 for(let i=1;i<=n;i++){
  next.fill(Infinity)
  for(let j=Math.max(1,i-radius);j<=Math.min(n,i+radius);j++){
   let error=0
   for(let k=0;k<h;k++){
    const d=x[(i-1)*h+k]-y[(j-1)*h+k]
    error+=d*d*(k<4||k>=h-4?1.55:1)
   }
   next[j]=error/h+Math.min(prev[j-1],prev[j]+.055,next[j-1]+.055)
  }
  ;[prev,next]=[next,prev]
 }
 return Math.exp(-3.5*prev[n]/n-.65*Math.abs(a.mass-b.mass)-.08*Math.abs(a.variation-b.variation))
}

// Render one physical line instead of adding independent advance widths.
export function advances(ctx,chars){
 const widths=chars.map(c=>ctx.measureText(c).width)
 return chars.map((c,i)=>{
  const d=i?ctx.measureText(chars[i-1]+c).width-widths[i-1]-widths[i]:0
  return {width:widths[i],kern:d}
 })
}

// Estimate cap lines locally; on elliptical badges the baseline can drift
// even if the outline is a perfect ellipse. Ignore isolated ornaments.
export function band(pixels,w,h,tone,threshold){
 const columns=new Uint32Array(w*h)
 for(let y=0;y<h;y++){
  let sum=0
  for(let x=0;x<w;x++){
   const k=4*(y*w+x),r=pixels[k],g=pixels[k+1],b=pixels[k+2]
   const v=tone==='color'?Math.max(r,g,b)-Math.min(r,g,b):tone==='light'?g:255-g
   if(pixels[k+3]>128&&v>Math.max(65,threshold))sum++
   columns[y*w+x]=sum
  }
 }
 const span=Math.max(6,Math.min(w*.18,h*.65)),samples=[]
 for(let i=0;i<=64;i++){
  const l=Math.max(0,Math.floor(i*w/64-span)),r=Math.min(w-1,Math.ceil(i*w/64+span))
  const rows=[]
  for(let y=0;y<h;y++){
   const n=columns[y*w+r]-(l?columns[y*w+l-1]:0)
   if(n>Math.max(1,(r-l)*.095))rows.push(y)
  }
  if(rows.length<h*.24){samples.push(null);continue}
  samples.push([rows[0],rows.at(-1)+1])
 }
 const median=values=>values.sort((a,b)=>a-b)[values.length>>1]
 if(samples.filter(Boolean).length<32)return
 const lines=samples.map((_,i)=>{
  const region=samples.slice(Math.max(0,i-3),i+4).filter(Boolean)
  return region.length?[median(region.map(p=>p[0]))/h,median(region.map(p=>p[1]))/h]:[0,1]
 })
 const height=median(lines.map(([a,b])=>b-a))
 return {height,at:u=>{
  const pos=Math.max(0,Math.min(64,u*64)),a=lines[Math.floor(pos)],b=lines[Math.ceil(pos)],d=pos%1
  return a.map((v,i)=>v+(b[i]-v)*d)
 }}
}
