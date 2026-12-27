import {editPatch,checkBox,limits} from './crop-data.mjs'
import {previewCrop} from './press-bank.mjs'

// Probe each axis in the original page, outside OCR boundaries but inside
// the editor's protection mask. A rule must continue beyond BOTH ends.
function probe(scan,box,axis){
 const {gray,width,height}=scan
 const l=box[axis],r=box[axis+2],t=box[1-axis],b=box[3-axis]
 const w=r-l,h=b-t,em=Math.max(w,h),margin=Math.round(h*.09)
 const first=t+margin,last=b-margin,end=axis?height:width
 const ink=(x,y)=>gray[axis?x*width+y:y*width+x]<151
 const projection=x=>{
  let n=0
  for(let y=first;y<last;y++)if(ink(x,y))n++
  return n
 }
 const size=Math.ceil(.32*em),ext=Math.ceil(h*.18)
 const sides=[l,r],rules=[false,false],grow=[false,false]
 for(const i of [0,1]){
  const s=i?1:-1,x=i?r-1:l,point=d=>x+d*s
  // Cut away a printed rule only across a real white gutter.
  for(let j=0;j<=Math.round(.14*w);j++){
   const k=point(-j)
   if(projection(k)<.77*(last-first))continue
   let before=0,after=0
   if(t<ext||b+ext>(axis?width:height))continue
   for(let y=0;y<ext;y++){
    if(ink(k,t-1-y))before++
    if(ink(k,b+y))after++
   }
   if(Math.min(before,after)<.65*ext)continue
   for(let n=j+1;n<=Math.ceil(.2*w);n++){
    if(projection(point(-n)))continue
    sides[i]=point(-n)+i;rules[i]=true;break
   }
   if(rules[i])break
  }
  if(rules[i]||point(1)<0||point(1)>=end)continue
  let bridge=0
  for(let y=first;y<last;y++)if(ink(x,y)&&ink(point(1),y))bridge++
  if(!bridge)continue
  let n=1,mass=0
  for(;n<=size&&point(n)>=0&&point(n)<end;n++){
   const count=projection(point(n))
   if(!count)break
   mass+=count
  }
  if(n>size||point(n)<0||point(n)>=end||mass<Math.max(3,h*.12))continue
  sides[i]=point(n)+i;grow[i]=true
 }
 // A shifted box sometimes also contains the start of the next glyph.
 // Only trim when the recovered continuous band spans most of one em.
 for(const i of [0,1])if(grow[1-i]&&!rules[i]&&sides[1]-sides[0]>em*1.08){
  let k=sides[1-i]+(i?1:-2),s=i?1:-1
  while(k>=0&&k<end&&k>=l-size&&k<r+size&&projection(k))k+=s
  const span=Math.abs(k+i-sides[1-i])
  const trim=((i?r:l)-k-i)*s
  if(span>=em*.72&&span<=em*1.12&&trim>0&&trim<=em*.3){
   sides[i]=k+i;grow[i]=false
  }
 }
 const delta=sides[1]-sides[0]
 if(delta<em*.55||delta>em*1.22)return {sides:[l,r]}
 return {sides,rule:rules.some(Boolean),grow:grow.some(Boolean)}
}
export function suggestCrop(scan,e,anchor=e.box){
 if(e.crop)return null
 const bounds=limits(anchor,scan.width,scan.height)
 if(!checkBox(e.box,bounds))return null
 const x=probe(scan,e.box,0),y=probe(scan,e.box,1)
 const box=[x.sides[0],y.sides[0],x.sides[1],y.sides[1]]
 if(!checkBox(box,bounds)||box.every((v,i)=>v===e.box[i]))return null
 const view=previewCrop(editPatch({...scan,left:0,top:0},box,[],scan.width))
 const rule=x.rule||y.rule,grow=x.grow||y.grow
 if(!view||view.quality<65||view.quality-e.quality<(rule?3:6))return null
 return {box,quality:view.quality,reason:rule?(grow?'避线补边':'避栏线'):'补笔画'}
}
