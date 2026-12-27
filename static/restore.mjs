// Page coordinates are shared by OCR, the eraser and the final ink layer.
import {protectedRects,maskKey} from './ocr-mask.mjs'
export function surface(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c
}
export function contour(a,forward=(x,y)=>[x,y]){
 const [l,t,r,b]=a.box
 return (a.polygons?.flat()||[a.outline||[[0,0],[1,0],[1,1],[0,1]]]).map(ring=>{
  const pts=[]
  ring.forEach(([x,y],i)=>{
   const [u,v]=ring[(i+1)%ring.length]
   const n=a.warp?Math.ceil(Math.abs(x-u)*(r-l)/32)||1:1
   for(let j=0;j<n;j++)pts.push(forward(l+(x+(u-x)*j/n)*(r-l),t+(y+(v-y)*j/n)*(b-t)))
  })
  return 'M'+pts.join('L')+'Z'
 }).join('')
}
export function areas(press,forward){
 const rects=protectedRects(press.regions),cols=press.regions.filter(a=>a.kind==='column')
 const lines=cols.flatMap(a=>a.mask===maskKey(a,rects,press.lang)?a.rules||[]:[])
 const path=a=>contour({...a,warp:!!forward},forward)
 return {include:cols.map(path),exclude:[...rects,...lines].map(box=>path({box,polygons:box[4]}))}
}
export function stencil(w,h,{include,exclude},all=false){
 const c=surface(w,h),g=c.getContext('2d')
 g.fillStyle='white'
 if(all||!include.length)g.fillRect(0,0,w,h)
 else for(const d of include)g.fill(new Path2D(d),'evenodd')
 g.globalCompositeOperation='destination-out'
 for(const d of exclude)g.fill(new Path2D(d),'evenodd')
 g.globalCompositeOperation='source-over'
 return c
}
// A tight symbol box may cut a character in half. Bridge only small gaps
// within a single line of type, never across a heading or a large blank.
export function inkBands(r){
 const cells=r.projected||r.cells||[r.box]
 if(cells.length<2||!/[\p{Script=Han}ぁ-ヿ]/u.test(r.text))return cells
 const vertical=r.typeDir?r.typeDir!=='h':!!r.em||r.box[3]-r.box[1]>r.box[2]-r.box[0]
 const k=vertical?1:0,j=1-k,joined=[]
 for(const cell of cells){
  const prev=joined.at(-1)
  if(prev){
   const em=Math.min(prev[j+2]-prev[j],cell[j+2]-cell[j])
   const gap=Math.max(cell[k]-prev[k+2],prev[k]-cell[k+2])
   if(em>0&&gap<=em*.7&&Math.abs(prev[j]-cell[j])<=em*.2&&Math.abs(prev[j+2]-cell[j+2])<=em*.2){
    prev[k]=Math.min(prev[k],cell[k]);prev[k+2]=Math.max(prev[k+2],cell[k+2])
    prev[j]=Math.min(prev[j],cell[j]);prev[j+2]=Math.max(prev[j+2],cell[j+2])
    continue
   }
  }
  joined.push(cell.slice())
 }
 return joined
}
export function inkWindow(w,h,paths,rows,type){
 const c=surface(w,h),g=c.getContext('2d')
 for(const r of rows)if(!r.preserve)for(const [x,y,u,v] of (!r.projected&&type?.get(r)?.mask)||inkBands(r))
  g.fillRect(Math.floor(x)-1,Math.floor(y)-1,Math.ceil(u-x)+3,Math.ceil(v-y)+3)
 g.globalCompositeOperation='destination-in';g.drawImage(stencil(w,h,paths),0,0)
 return c
}
// Split dark/light/coloured strokes from the local paper. For each damaged
// pixel interpolate across the shortest uninterrupted pairs of clean samples.
export function heal(data,w,h,allowed,{tone='dark',threshold=34,grow=1,texture=false,origin=0}={}){
 const n=w*h,mask=new Uint8Array(n),lum=new Uint8Array(n)
 for(let i=0;i<n;i++){
  const k=i*4
  lum[i]=(data[k]*54+data[k+1]*183+data[k+2]*19)>>8
 }
 const light=tone==='light'
 for(let i=0;i<n;i++){
  const k=i*4
  if(allowed[k+3]!==255||data[k+3]===0)continue
  if(tone==='color'){
   mask[i]=Math.max(data[k],data[k+1],data[k+2])-Math.min(data[k],data[k+1],data[k+2])>=threshold?1:0
   continue
  }
  const x=i%w,y=(i/w)|0,v=lum[i]
  if(light?v<threshold:v>255-threshold)continue
  let best=v
  for(const d of [3,8,17,32]){
   const l=Math.min(d,x),r=Math.min(d,w-1-x),t=Math.min(d,y)*w,b=Math.min(d,h-1-y)*w
   best=(light?Math.min:Math.max)(best,lum[i-l],lum[i+r],lum[i-t],lum[i+b],lum[i-l-t],lum[i+r+b],lum[i-l+b],lum[i+r-t])
   if(Math.abs(v-best)>=threshold){mask[i]=1;break}
  }
 }
 for(let d=0;d<grow;d++){
  const prev=mask.slice()
  for(let i=0;i<n;i++)if(allowed[4*i+3]===255&&!prev[i]&&(i%w&&prev[i-1]||i%w<w-1&&prev[i+1]||prev[i-w]||prev[i+w]))mask[i]=1
 }
 const dirs=[[1,0],[0,1],[1,1],[1,-1]]
 for(let i=0;i<n;i++)if(mask[i]){
  const x=i%w,y=(i/w)|0
  let weight=0,R=0,G=0,B=0
  for(const [dx,dy] of dirs){
   let a=0,b=0
   for(const s of [-1,1]){
    for(let step=1;step<=48;step++){
     const j=step*s
     if(x+j*dx<0||x+j*dx>=w||y+j*dy<0||y+j*dy>=h)break
     const p=i+j*(dy*w+dx)
     if(!mask[p]&&data[p*4+3]&&allowed[p*4+3]===255){if(s<0)a=step;else b=step;break}
    }
   }
   if(!a&&!b)continue
   const l=(i+(b&&!a?b:-a)*(dy*w+dx))*4,r=(i+(a&&!b?-a:b)*(dy*w+dx))*4
   const k=(a&&b?1:.04)/((a+b)**2*(1+Math.abs(lum[l/4]-lum[r/4])/24))
   const u=k*b/(a+b),v=k-u
   R+=u*data[l]+v*data[r];G+=u*data[l+1]+v*data[r+1];B+=u*data[l+2]+v*data[r+2];weight+=k
  }
  if(weight){data[i*4]=R/weight;data[i*4+1]=G/weight;data[i*4+2]=B/weight}
  else mask[i]=0
 }
 if(texture)patchGrain(data,w,h,allowed,mask,lum,origin)
 return mask
}
export function erase(canvas,selection,options){
 const {width:w,height:h}=canvas,g=canvas.getContext('2d'),a=selection.getContext('2d')
 // Bounded strips with overlap keep broadsheet memory below a second full RGBA copy.
 const strips=[],pad=90
 for(let y=0;y<h;y+=640){
  const top=Math.max(0,y-pad),end=Math.min(h,y+640+pad)
  const image=g.getImageData(0,top,w,end-top)
  heal(image.data,w,end-top,a.getImageData(0,top,w,end-top).data,{...options,origin:top})
  strips.push([image,top,y])
  if(strips.length>1)flush()
 }
 function flush(){const [im,t,y]=strips.shift();g.putImageData(im,0,t,0,y-t,w,Math.min(640,h-y))}
 if(strips.length)flush()
}
export function ellipse([l,t,r,b],{side,span,depth,offset,turn}){
 const rx=(r-l)/2,ry=(b-t)/2,cx=l+rx,cy=t+ry,sign=side==='top'?1:-1
 const mid=turn*Math.PI/180+(sign===1?-Math.PI/2:Math.PI/2),angle=span*Math.PI/180
 const point=(u,v=.5)=>{
  const a=mid+sign*(u-.5)*angle,k=1-(offset+depth*(sign===1?v:1-v))/100
  return [cx+rx*k*Math.cos(a),cy+ry*k*Math.sin(a)]
 }
 // Typeset perpendicular to the tangent. Scaling a circle into an ellipse
 // shears upright letters on the shoulders and distorts their stem angles.
 const normal=(u,v=.5)=>{
  const a=mid+sign*(u-.5)*angle,[x,y]=point(u,.5)
  const nx=ry*Math.cos(a),ny=rx*Math.sin(a)
  const d=sign*(.5-v)*ry*depth/100/Math.max(1,Math.hypot(nx,ny))
  return [x+nx*d,y+ny*d]
 }
 const path=new Path2D()
 for(let j=0;j<=360;j++)path.lineTo(...point(j/360,0))
 for(let j=360;j>=0;j--)path.lineTo(...point(j/360,1))
 path.closePath()
 return {point,normal,path,width:Math.max(1,Math.round(angle*(rx+ry)/2*(1-(offset+depth/2)/100))),height:Math.max(1,Math.round(ry*depth/100))}
}

// An oval's inner and outer rules are seldom concentric. Follow connected
// ink across the whole badge, not just the selected sector.
export function ringGuard(data,w,h,tone,threshold){
 const n=w*h,state=new Uint8Array(n),queue=new Int32Array(n)
 for(let i=0;i<n;i++){
  const k=i*4,lo=Math.min(data[k],data[k+1],data[k+2]),hi=Math.max(data[k],data[k+1],data[k+2])
  if(data[k+3]>100&&(tone==='color'?hi-lo>=threshold:tone==='light'?lo>160:hi<155))state[i]=1
 }
 for(let i=0;i<n;i++){
  if(state[i]!==1)continue
  let l=i%w,r=l,t=(i/w)|0,b=t,end=1
  queue[0]=i;state[i]=2
  for(let head=0;head<end;head++){
   const p=queue[head],x=p%w,y=(p/w)|0
   l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b)
   for(let yy=Math.max(0,y-1);yy<=Math.min(h-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(w-1,x+1);xx++){
    const j=yy*w+xx
    if(state[j]===1){queue[end++]=j;state[j]=2}
   }
  }
  if(r-l>w*.45||b-t>h*.45)for(let j=0;j<end;j++)state[queue[j]]=3
 }
 return state
}

// Search the intact neighbours of each erased tile for a repeating paper or
// halftone pattern. Only copy from intact pixels inside the same selection.
function patchGrain(data,w,h,allowed,mask,lum,origin){
 const side=24
 for(let y=(side-origin%side)%side;y<h;y+=side)for(let x=0;x<w;x+=side){
  const r=Math.min(w,x+side),b=Math.min(h,y+side)
  let changed=0
  for(let j=y;j<b;j++)for(let i=x;i<r;i++)changed+=mask[j*w+i]
  if(!changed)continue
  const points=[]
  let mean=0
  for(let j=Math.max(0,y-6);j<Math.min(h,b+6);j+=3)for(let i=Math.max(0,x-6);i<Math.min(w,r+6);i+=3){
   const p=j*w+i
   if(mask[p]||allowed[p*4+3]!==255)continue
   points.push(p);mean+=lum[p]
  }
  if(points.length<15)continue
  mean/=points.length
  const variance=points.reduce((sum,p)=>sum+Math.abs(lum[p]-mean),0)/points.length
  if(variance<2)continue
  const candidates=[]
  for(const [sx,sy] of [[1,0],[0,1],[1,1],[1,-1]])for(let d=-36;d<=36;d++){
   if(Math.abs(d)<4)continue
   const dx=sx*d,dy=sy*d
   if(x+dx<0||r+dx>w||y+dy<0||b+dy>h)continue
   const off=dy*w+dx
   let error=0,hits=0
   for(const p of points){
    const q=p+off
    if(q<0||q>=w*h||p%w+dx<0||p%w+dx>=w||mask[q]||allowed[q*4+3]!==255)continue
    hits++;error+=Math.abs(lum[p]-lum[q])
   }
   if(hits<points.length*.45||error/hits>variance*.8)continue
   candidates.push([error/hits+.005*Math.abs(d),off])
  }
  if(!candidates.length)continue
  const top=candidates.sort((a,b)=>a[0]-b[0]).slice(0,12)
  for(let j=y;j<b;j++)for(let i=x;i<r;i++){
   const p=j*w+i
   if(!mask[p])continue
   for(const [error,off] of top){
    const q=p+off
    if(mask[q]||allowed[q*4+3]!==255||!data[q*4+3])continue
    const blend=Math.max(0,1-error/variance)
    for(let k=0;k<3;k++){
     const v=data[p*4+k],sample=data[q*4+k]
     data[p*4+k]=v+blend*Math.max(-32,Math.min(32,sample-v))
    }
    break
   }
  }
 }
}
