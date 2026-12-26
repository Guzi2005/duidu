// Keep joins, contractions, numbers and punctuation in the same shaping run.
export function words(text){
 const runs=[]
 let offset=0
 for(const token of text.match(/\S+|\s+/gu)||[]){
  const end=offset+Array.from(token).length
  if(token.trim())runs.push({text:token,start:offset,end})
  offset=end
 }
 return runs
}
export function spacing(text){
 if(!/[\p{Script=Latin}\p{Script=Cyrillic}]/u.test(text))return text
 return text.replace(/ +([,.;!?…%)\]}])/gu,'$1')
  .replace(/([({\[«]) +/gu,'$1').replace(/ +»/gu,'»')
  .replace(/(\p{L}) *([’']) *(?=\p{L})/gu,'$1$2')
  .replace(/(\d) *([.,:]) *(?=\d)/gu,'$1$2')
}
const capitals=text=>/[A-ZА-Я]/u.test(text)&&!/[a-zа-я]/u.test(text)
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)]
export function lineSizes(rows,accept){
 const out=new Map(),groups=[]
 for(const r of rows){
  if(!accept(r.value))continue
  const caps=capitals(r.value)
  const [x,y,a,b]=r.box,h=b-y
  if(h<=0||a-x<h*.65)continue
  const group=groups.find(g=>g.caps===caps&&Math.abs(g.h-h)<g.h*.34&&Math.abs(g.x-x)<(a-x+g.width)*.55&&Math.abs(g.bottom-y)<h*4)
  if(group){
   group.rows.push(r);group.heights.push(h);group.h=median(group.heights);group.bottom=b
  }else groups.push({x,h,caps,width:a-x,bottom:b,rows:[r],heights:[h]})
 }
 for(const g of groups)for(const r of g.rows)out.set(r,g.h)
 return out
}
export function printLine(ctx,font,r,boxes,height){
 const [x,y,a,b]=r.box,chars=Array.from(r.value),runs=words(r.value)
 if(!runs.length||!height)return
 ctx.font='100px '+font
 const uppercase=capitals(r.value)
 const full=ctx.measureText(uppercase?r.value:/\p{Script=Cyrillic}/u.test(r.value)?'Нру':'Hg')
 const natural=ctx.measureText(r.value).width
 const size=100*height/Math.max(1,full.actualBoundingBoxAscent+full.actualBoundingBoxDescent)
 const base=[]
 if(r.cells)for(const [i,ch] of chars.entries()){
  if(!/[aceimnorstuvwxzA-ZаеиносышэяА-Я]/u.test(ch)||!boxes[i])continue
  const bottom=boxes[i][3]
  if(bottom>y+.54*height&&bottom<=b+height*.08)base.push(bottom)
 }
 const baseline=base.length>=3?median(base):b-ctx.measureText(r.value).actualBoundingBoxDescent*size/100
 const unit=(a-x)/Math.max(1,natural)
 let previous=x,offset=0,prevEnd=0
 return runs.map(({text,start,end},i)=>{
  const span=boxes.slice(start,end)
  const expected=ctx.measureText(text).width*unit
  offset+=ctx.measureText(chars.slice(prevEnd,start).join('')).width*unit
  const defaultX=x+offset
  offset+=expected;prevEnd=end
  const l=r.cells&&span.length?Math.min(...span.map(t=>t[0])):defaultX
  const right=r.cells&&span.length?Math.max(...span.map(t=>t[2])):defaultX+expected
  const origin=Math.min(a-1,Math.max(previous,Math.abs(l-defaultX)<height*.65?l:defaultX))
  const next=boxes[runs[i+1]?.start]?.[0]
  const max=next>origin+expected*.6?next-origin-height*.06:a-origin
  const width=Math.max(1,Math.min(max,Math.max(expected*.85,Math.min(right-origin,expected*1.14))))
  previous=origin+width+height*.08
  return {text,start,end,x:origin,y:baseline,width,size}
 })
}
