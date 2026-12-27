// Coordinates and angles are measured in scan pixels and radians. All samples
// are pulled into the single best impression's grid, never into a font model.
const overlap=([l,t,r,b],[x,y,u,v])=>l<u&&x<r&&t<v&&y<b
const clip=v=>Math.max(0,Math.min(1,v))

export function cut(scan,{box:[l,t,r,b],white,crop}){
 const width=r-l,height=b-t,alpha=new Uint8ClampedArray(width*height)
 const gray=crop?(x,y)=>crop.gray[(y-t)*width+x-l]:(x,y)=>scan.gray[y*scan.width+x]
 let mass=0,mx=0,my=0
 for(let y=t;y<b;y++)for(let x=l;x<r;x++){
  const v=clip((white-12-gray(x,y))/(white-28))
  if(!v)continue
  let connected=false
  for(let j=Math.max(t,y-1);j<Math.min(y+2,b);j++)for(let k=Math.max(l,x-1);k<Math.min(x+2,r);k++)
   if((j!==y||k!==x)&&gray(k,j)<white-65)connected=true
  if(!connected)continue
  alpha[(y-t)*width+x-l]=v*255
  mass+=v;mx+=v*(x-l);my+=v*(y-t)
 }
 return {width,height,alpha,mass,x:mx/(mass||1),y:my/(mass||1)}
}

function sample(a,x,y){
 const w=a.width,h=a.height
 if(x<0||x>w-1||y<0||y>h-1)return 0
 const i=Math.floor(x),j=Math.floor(y),p=j*w+i,u=x-i,v=y-j
 const q=i===w-1?p:p+1,s=j===h-1?0:w,d=a.alpha
 return (1-v)*(d[p]*(1-u)+d[q]*u)+v*(d[p+s]*(1-u)+d[q+s]*u)
}

// Small rigid shifts first. Fit only modest scale and skew differences between
// impressions. Do not warp individual strokes to force agreement.
export function register(a,b){
 if(!a.mass||!b.mass)return null
 const w=a.width,h=a.height,cx=(w-1)/2,cy=(h-1)/2
 const stride=Math.max(1,Math.floor(Math.max(w,h)/32))
 function score([dx,dy,sx,sy,turn]){
  let ab=0,aa=0,bb=0,A=0,B=0,n=0
  for(let y=0;y<h;y+=stride){
   const tx=dx-turn*(y-cy)+cx,ty=dy+sy*(y-cy)+cy
   for(let x=0;x<w;x+=stride){
    const l=a.alpha[y*w+x],r=sample(b,tx+sx*(x-cx),ty+turn*(x-cx))
    A+=l;B+=r;aa+=l*l;bb+=r*r;ab+=l*r;n++
   }
  }
  return (ab-A*B/n)/Math.sqrt(Math.max(1,(aa-A*A/n)*(bb-B*B/n)))-
    1.2*((sx-1)**2+(sy-1)**2+turn**2)
 }
 let best=-Infinity,m
 function tryFit(p){
  if(Math.abs(p[0]-(b.width-w)/2)>.17*w||Math.abs(p[1]-(b.height-h)/2)>.17*h||
    Math.abs(p[2]-1)>.072||Math.abs(p[3]-1)>.072||Math.abs(p[4])>.043)return
  const s=score(p)
  if(s>best){m=p;best=s}
 }
 tryFit([(b.width-w)/2,(b.height-h)/2,1,1,0])
 const x0=Math.round(b.x-a.x),y0=Math.round(b.y-a.y)
 for(let y=y0-2;y<=y0+2;y++)for(let x=x0-2;x<=x0+2;x++)tryFit([x,y,1,1,0])
 for(const step of [1,.5,.25,.125]){
  for(let i=0;i<5;i++){
   const d=i<2?step:i===4?step*.029:step*.045
   const start=m
   for(const sign of [-1,1]){
    const p=start.slice()
    p[i]+=sign*d
    tryFit(p)
   }
  }
 }
 return {matrix:m,score:+best.toFixed(4)}
}

export function warp(a,b,[dx,dy,sx,sy,turn]){
 const w=a.width,h=a.height,cx=(w-1)/2,cy=(h-1)/2,alpha=new Uint8ClampedArray(w*h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)
  alpha[y*w+x]=sample(b,dx+cx+sx*(x-cx)-turn*(y-cy),dy+cy+sy*(y-cy)+turn*(x-cx))
 return alpha
}

// Geometry only. An automatically matched sample has no voting rights until
// the user has reviewed this exact scan crop with its current label.
export function alignBank(scan,items,out){
 const groups=new Map(),anchors=new Set(),cache=new Map()
 function get(e){
  if(!cache.has(e.id))cache.set(e.id,cut(scan,e))
  return cache.get(e.id)
 }
 for(const e of out){
  if(!e)continue
  if(e.donor!=null)anchors.add(e.donor)
  const t=items[e.id]
  if(!e.endorsed||e.quality<56)continue
  const key=t.ch+'/'+t.group
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(e)
 }
 for(const group of groups.values())group.sort((a,b)=>b.quality-a.quality)
 for(const id of anchors){
  const ref=out[id],t=items[id],group=groups.get(t.ch+'/'+t.group)||[]
  ref.peers=[]
  if(group.length<3)continue
  const a=get(ref)
  for(const e of group.slice(0,30)){
   if(e===ref||overlap(ref.box,e.box))continue
   const b=get(e)
   if(Math.min(a.width/b.width,b.width/a.width,a.height/b.height,b.height/a.height)<.81||
      Math.min(a.mass/b.mass,b.mass/a.mass)<.67)continue
   const fit=register(a,b)
   if(fit&&fit.score>=.665)ref.peers.push({id:e.id,...fit})
  }
  ref.peers.sort((a,b)=>b.score-a.score+(out[b.id].quality-out[a.id].quality)*.002)
 }
 return out
}

export function sourcesFor(items,out,target,approved){
 const anchor=out[target.donor]
 if(!anchor||!approved.has(target.id)||!approved.has(anchor.id)||overlap(target.box,anchor.box))return []
 const t=items[target.id],ok=id=>items[id].ch===t.ch&&items[id].group===t.group
 if(!ok(anchor.id))return []
 const ids=[anchor.id]
 for(const {id} of anchor.peers||[]){
  if(!approved.has(id)||!ok(id)||overlap(target.box,out[id].box)||ids.some(k=>overlap(out[k].box,out[id].box)))continue
  ids.push(id)
  if(ids.length===7)break
 }
 return ids
}

export function combine(scan,items,out,target,approved){
 const sources=sourcesFor(items,out,target,approved)
 if(sources.length<3)return null
 const ref=out[sources[0]],a=cut(scan,ref),{width,height}=a
 const fits=sources.slice(1).map(id=>ref.peers.find(e=>e.id===id))
 const stack=fits.map(({id,matrix})=>warp(a,cut(scan,out[id]),matrix))
 const alpha=new Uint8ClampedArray(width*height),n=stack.length,values=new Float32Array(n)
 let changed=0,mass=0
 for(let i=0;i<alpha.length;i++){
  const original=a.alpha[i]/255
  for(let j=0;j<n;j++)values[j]=stack[j][i]/255
  values.sort()
  // Two independent observations are required to change the ink polarity.
  // Use the median only with corroboration; one split vote preserves the anchor.
  const mid=(values[n>>1]+values[(n-1)>>1])/2
  const evidence=mid>original?values[n-2]:values[1]
  const supported=mid>original?Math.min(mid,evidence):Math.max(mid,evidence)
  const consensus=clip((supported-.48)*1.34+.5)
  const weight=.47+.38*Math.abs(2*consensus-1)
  const v=original+(consensus-original)*weight
  alpha[i]=255*clip((v-.5)*1.12+.5)
  mass+=alpha[i]/255
  if(Math.abs(alpha[i]-a.alpha[i])>=40)changed++
 }
 if(mass<a.mass*.82||mass>a.mass*1.18||changed>width*height*.28)return null
 return {width,height,alpha,sources,fits,changed}
}
