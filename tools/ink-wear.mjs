// Reproducible damage in a scan crop. The caller keeps the original pixels
// out of the restoration input. No damage mask is given to the restorer.
export const wearKinds=['原样','局部缺口','断画','针孔','褪墨','边缘磨蚀','洇墨','污点','混合']
export function simulateWear(src,w,kind,level,seed){
 const h=src.length/w,gray=Uint8Array.from(src)
 let state=seed>>>0
 function rand(){
  state=(Math.imul(1664525,state)+1013904223)>>>0
  return state/4294967296
 }
 const ink=[],edge=[],white=[]
 for(let i=0;i<src.length;i++){
  if(src[i]<80){
   ink.push(i)
   if([i-1,i+1,i-w,i+w].some(k=>src[k]>172))edge.push(i)
  }else if(src[i]>225)white.push(i)
 }
 function pick(a){return a[Math.floor(rand()*a.length)]}
 const u=Math.min(w,h),s=level===1?1:1.55
 function spot(k,r,light,stretch=1){
  const x=k%w,y=k/w|0
  for(let j=0;j<src.length;j++){
   const d=Math.hypot((j%w-x)/stretch,(j/w|0)-y)
   if(d<r*(.85+.3*rand()))gray[j]=light?242+12*rand():6+23*rand()
  }
 }
 if(!ink.length||!kind)return gray
 if(kind===1||kind===8)spot(pick(ink),u*.125*s,true)
 if(kind===2){
  const p=pick(ink),a=rand()*Math.PI,x=p%w,y=p/w|0
  for(let j=0;j<src.length;j++){
   const dx=j%w-x,dy=(j/w|0)-y
   if(Math.abs(dx*Math.cos(a)+dy*Math.sin(a))<s*.05*u&&Math.hypot(dx,dy)<u*.31)gray[j]=248
  }
 }
 if(kind===3||kind===8)for(let j=0;j<ink.length*.041*s;j++)spot(pick(ink),.95*s,true)
 if(kind===4){
  const p=pick(ink)
  for(let j=0;j<gray.length;j++){
   const d=Math.hypot(j%w-p%w,(j/w|0)-(p/w|0))/u
   gray[j]+=(255-gray[j])*Math.min(.96,Math.max(0,.75+.1*rand()-d*1.25/s))
  }
 }
 if(kind===5)for(const i of edge)if(rand()<.22*s)gray[i]=205+rand()*50
 if(kind===6&&edge.length)for(let j=0;j<Math.ceil(ink.length*.043);j++)spot(pick(edge),s*1.44,false,1.2)
 if((kind===7||kind===8)&&white.length)for(let j=0;j<Math.ceil(ink.length*.018*s);j++)spot(pick(white),s*1.23,false)
 return gray
}
