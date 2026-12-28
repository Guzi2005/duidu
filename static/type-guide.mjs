import {cut,register,warp} from './type-fusion.mjs'
import {describeType,likeness,larger} from './type-groups.mjs'
import {intersects} from './ocr-mask.mjs'

// Map a large print into the small print's ink extents. Area sampling is
// used as one vote on local defects. Never paste the whole large print.
export function fitGuide(target,source){
 const a=describeType(target),b=describeType(source)
 if(!larger(b,a)||a.ch!==b.ch||a.id===b.id||intersects(a.box,b.box))return
 const similarity=likeness(a,b)
 if(similarity<.5)return
 const [x,y,u,v]=a.extent,[l,t,r,d]=b.extent
 const sx=(r-l)/(u-x),sy=(d-t)/(v-y)
 if(Math.min(sx,sy)<1||Math.max(sx,sy)>4||Math.abs(Math.log(sx/sy))>.32)return
 const gray=new Uint8Array(a.w*a.h)
 for(let i=0;i<gray.length;i++){
  let sum=0
  for(let dy=0;dy<3;dy++)for(let dx=0;dx<3;dx++){
   const X=Math.floor(l+(i%a.w-x+(dx+.5)/3)*sx)
   const Y=Math.floor(t+(Math.floor(i/a.w)-y+(dy+.5)/3)*sy)
   sum+=X>=0&&X<b.w&&Y>=0&&Y<b.h?source.gray[Y*b.w+X]:255
  }
  gray[i]=sum/9
 }
 const plate=gray=>cut({},{box:a.box,white:255,crop:{gray}})
 const A=plate(target.gray),B=plate(gray),fit=register(A,B)
 if(!fit||fit.score<.54)return
 return {alpha:warp(A,B,fit.matrix),id:b.id,similarity,score:fit.score}
}

export function selectType(target,peers,families,floor){
 const a=describeType(target),family=families.get(a.id)
 const same=[],excluded=[]
 let best,score=.5
 for(const p of peers){
  if(p.id===a.id||p.ch!==a.ch||intersects(p.box,a.box))continue
  const w=p.box[2]-p.box[0],h=p.box[3]-p.box[1]
  if(Math.min(w,h)>=floor&&larger({w,h},a)){
   const z=likeness(a,describeType(p))
   if(z>score){score=z;best=p}
   continue
  }
  if(p.group!==a.group)continue
  if(family?.other.includes(families.get(p.id)?.cluster))excluded.push(p.id)
  else same.push(p)
 }
 return {same,excluded,guide:best&&fitGuide(target,best)}
}

// If a mark disappears when other clusters are withheld, protect it
// unless the independently aligned large type also contradicts the scan.
export function reconcile(old,base,within,mixed,guide){
 if(!mixed||base===within)return mixed
 const alpha=mixed.alpha.slice()
 let add=0,erase=0
 for(let i=0;i<old.length;i++){
  if(alpha[i]===old[i])continue
  if(base&&base.alpha[i]!==old[i]&&(!within||within.alpha[i]===old[i])&&
     (!guide||Math.abs(guide.alpha[i]-old[i])<85))alpha[i]=old[i]
  else if(alpha[i]>old[i])add++
  else erase++
 }
 return add+erase?{alpha,add,erase}:null
}
