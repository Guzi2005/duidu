// Recursive XY cuts in source reading order. Each child has its own
// projection profiles so a partial divider need not span the whole page.
export function blocks(rgba,w,h,preferred='auto'){
 const stride=w+1,ii=new Uint32Array(stride*(h+1)),unit=Math.max(1,Math.max(w,h)/1800)
 const hist=new Uint32Array(256)
 for(let i=0;i<rgba.length;i+=4)hist[rgba[i+1]]++
 let paper=255,q=w*h*.22
 while(paper>0&&(q-=hist[paper])>0)paper--
 const threshold=Math.max(78,Math.min(183,paper*.72))
 for(let y=0;y<h;y++){
  let sum=0
  for(let x=0;x<w;x++){
   const i=(y*w+x)*4
   if(rgba[i+3]>100&&rgba[i+1]<threshold)sum++
   ii[(y+1)*stride+x+1]=ii[y*stride+x+1]+sum
  }
 }
 const area=(x,y,r,b)=>ii[b*stride+r]-ii[y*stride+r]-ii[b*stride+x]+ii[y*stride+x]
 function profile([l,t,r,b],across){
  const length=across?r-l:b-t,depth=across?b-t:r-l
  const a=new Float32Array(length)
  for(let j=0;j<length;j++)a[j]=(across?area(l+j,t,l+j+1,b):area(l,t+j,r,t+j+1))/depth
  return a
 }
 function rhythm(a){
  let n=0,dips=0,last=-10,avg=0
  for(let i=0;i<a.length;i++)avg+=a[i]
  avg/=a.length
  for(let i=0;i<a.length;i++)if(a[i]<avg*.29){
   if(i-last>3*unit)n++
   last=i;dips++
  }
  return {frequency:n/a.length,gaps:dips/a.length,n}
 }
 // Estimate direction from recurring line gaps across small windows.
 function direction(){
  let vote=0
  for(let j=0;j<9;j++)for(let i=0;i<6;i++){
   const box=[i*w/6,j*h/9,(i+1)*w/6,(j+1)*h/9].map(Math.round)
   const a=rhythm(profile(box,true)),b=rhythm(profile(box,false))
   vote+=Math.sign(a.n-b.n)*Math.min(4,Math.abs(a.n-b.n))
  }
  return vote>0?'v':'h'
 }
 const dir=preferred==='auto'?direction():preferred
 const regions=[],rules=[]
 function best(a,across,depth,rect){
  const n=a.length,primary=across===(dir==='h')
  const margin=Math.max(16,Math.round(unit*(across?(dir==="v"?123:108):70)))
  if(across&&dir==="v"&&depth<unit*335&&n<unit*630)return
  if(across&&depth<205*unit&&dir==="h")return
  if(n<margin*2||depth<unit*(across?170:180))return
  let winner
  // Repeated interline gaps are not column gutters.
  const spaces=[]
  for(let i=0;i<n;i++)if(a[i]<.038){
   const from=i
   while(a[i+1]<.038)i++
   spaces.push(i+1-from)
  }
  const typical=spaces.length>=4?spaces.sort((x,y)=>x-y)[Math.floor(spaces.length/2)]:0
  const limit=across?.85:.80
  function consider(k,value,rule=false){
   if(k<margin||n-k<margin)return
   const score=value*(.87+.26*Math.min(k,n-k)/n)
   if(score>(winner?.score||0))winner={k,score,rule,across}
  }
  for(let j=0;j<n;j++){
   if(j>=margin&&n-j>=margin){
    // Look for a gutter on both sides of a slightly skewed rule.
    const gap=Math.max(3,Math.round(5*unit))
    let left=0,right=0,peak=0
    for(let k=2;k<=gap+1;k++){left+=a[j-k];right+=a[j+k]}
    for(let k=-1;k<=1;k++)peak=Math.max(peak,a[j+k])
    let lo=1,hi=1
    for(let k=2;k<gap+4;k++){
     lo=Math.min(lo,(a[j-k]+a[j-k-1])/2)
     hi=Math.min(hi,(a[j+k]+a[j+k+1])/2)
    }
    const side=.26*Math.max(left,right)/gap+.74*Math.max(lo,hi)
    if(peak>.18&&side<.33&&a[j]===peak&&(a[j-2]<peak||a[j+2]<peak)){
     let strength=0
     const [x,y]=rect
     for(const slope of [0,-.003,.003,-.006,.006,-.009,.009]){
      const m=16
      let continuity=0,total=0
      for(let i=0;i<m;i++){
       const a0=Math.round(depth*i/m),a1=Math.round(depth*(i+1)/m)
       const pos=j+Math.round(slope*(a0+a1-depth)/2)
       const ink=across?area(x+pos-1,y+a0,x+pos+2,y+a1):area(x+a0,y+pos-1,x+a1,y+pos+2)
       const d=ink/(a1-a0)
       if(d>.7)continuity++
       total+=Math.min(1.6,d)
      }
      if(continuity>=14){
       let solid=0
       for(let u=0;u<depth;u+=2){
        const pos=j+Math.round(slope*(u-depth/2))
        if(across?area(x+pos-1,y+u,x+pos+2,y+u+1):area(x+u,y+pos-1,x+u+1,y+pos+2))solid++
       }
       if(solid*2/depth>.76||peak>.62)strength=Math.max(strength,total/m)
      }
     }
     if(across&&dir==="h"&&a[j]>.32&&lo<.12&&hi<.12)consider(j,5.2+peak-side,true)
     if(!across&&peak>.26&&side<(dir==="v"?.17:.13)&&depth>500*unit)consider(j,5+peak-side*5,true)
     if(across&&dir==="v"&&peak>.65&&side<.30&&depth>unit*480)consider(j,2.7+peak-side*3,true)
     if(strength>0&&(peak>.52||side<.18))consider(j,2.4+strength+peak-side*4+(across?0:depth>unit*600?1.9:.28),true)
    }
   }
   if(!across&&dir==="h"&&typical<3&&a[j]<.055&&a[j-1]<.085&&a[j+1]<.085&&depth>unit*520&&n>unit*520&&Math.min(j,n-j)<n*.24)consider(j,3.8-a[j]*6)
   if(across&&dir==="h"&&typical<3&&a[j]<.07&&a[j-1]<.09&&a[j+1]<.09)consider(j,4.5-a[j]*6)
   if(a[j]>limit){
    const l=j
    while(a[j+1]>limit)j++
    if(j-l<unit*6)consider(Math.round((l+j)/2),2.2+a[l],true)
   }else if(a[j]<.038){
    const l=j
    while(a[j+1]<.038)j++
    const len=j-l+1
    const min=Math.max(typical*1.7,unit*(primary?8:12))
    if(len>=min)consider(Math.round((l+j)/2),Math.min(2.15,len/min))
   }
  }
  return winner
 }
 function walk(box,level){
  let [l,t,r,b]=box
  const x=profile(box,true),y=profile(box,false)
  const trim=a=>{
   let i=0,j=a.length
   while(i<j&&a[i]<.009)i++
   while(j>i&&a[j-1]<.009)j--
   return [i,a.length-j]
  }
  const [left,right]=trim(x),[top,bottom]=trim(y)
  l+=left;r-=right;t+=top;b-=bottom
  if(r-l<5||b-t<5||area(l,t,r,b)<22*unit)return
  const rect=[l,t,r,b],px=profile(rect,true),py=profile(rect,false)
  const a=best(px,true,b-t,rect),c=best(py,false,r-l,rect)
  // A vertical masthead often sits in a broad white strip at the
  // outside corner and shares a gutter with the first news column.
  if(dir==='v'&&t<h*.06&&r>w*.96&&r-l>w*.7&&b-t>h*.35&&b-t<h*.7){
   const limit=Math.floor(t+(b-t)*.53),width=Math.round(.032*w)
   for(let x=Math.floor(w*.71);x<w*.88;x++){
    if(area(x,t,x+width,limit)>.078*width*(limit-t))continue
    const cut=x+Math.floor(width/2)
    const title={kind:'heading',label:'报头',dir,box:[cut,t,r,limit]}
    regions.push(title)
    const right={across:false,children:[title,walk([cut,limit,r,b],level+1)]}
    return {across:true,children:[right,walk([l,t,cut,b],level+1)]}
   }
  }
  const split=(dir==='h'&&c&&t<h*.12&&c.k<h*.19)?c:(a?.score||0)>(c?.score||0)?a:c
  if(split&&level<11&&regions.length<65){
   const {across,k,rule}=split,z=(across?l:t)+k
   const pad=rule?Math.ceil(2*unit):0
   const divider=rule?{box:across?[z-pad,t,z+pad,b]:[l,z-pad,r,z+pad],kind:'rule',dir:'h'}:null
   if(divider)rules.push(divider)
   const pair=across?[[l,t,z-pad,b],[z+pad,t,r,b]]:[[l,t,r,z-pad],[l,z+pad,r,b]]
   if(across&&dir==='v')pair.reverse()
   return {across,children:pair.map(child=>walk(child,level+1)),divider}
  }
  const vy=rhythm(py)
  let solid=0,empty=0,count=0
  const step=Math.round(14*unit)
  for(let j=t;j+step<b;j+=step)for(let i=l;i+step<r;i+=step){
   const v=area(i,j,i+step,j+step)/step**2
   if(v>.75)solid++
   if(v<.035)empty++
   count++
  }
  const image=solid>count*.04&&empty>count*.05&&count>150&&Math.min(r-l,b-t)>unit*125
  const horizontal=(r-l)>3*(b-t)&&(vy.n<=2||dir==="h")
  const local=horizontal?'h':dir
  const masthead=image&&t<h*.04&&r-l>w*.55
  const label=masthead?'报头':horizontal&&b-t>unit*28&&t<h*.18?'标题':''
  const leaf={kind:masthead?'heading':image?'image':'column',box:rect,dir:local,label}
  regions.push(leaf)
  return leaf
 }
 const tree=walk([0,0,w,h],0)
 return {dir,regions,rules,tree}
}
