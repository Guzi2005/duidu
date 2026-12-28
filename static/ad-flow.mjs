import {punctuate} from './ad-punctuation.mjs'
// OCR and the editor already give logical reading order, including right-to-left
// headings and vertical columns. Never reverse strings or sort across regions.
const heading=role=>role==='title'||role==='masthead'
const main=role=>!role||role==='ad'||role==='body'
const western=/[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}]/u
function append(text,next){
 if(!text||!next)return text+next
 if(/[a-zA-Z]\u00ad$/.test(text))return text.slice(0,-1)+next
 if(/[a-zA-Z]-$/.test(text)&&/^[a-z]/.test(next))return text.slice(0,-1)+next
 const last=text.at(-1),first=next[0]
 const space=(western.test(last)||/[\d.,;:!?)]/.test(last))&&(western.test(first)||/\d/.test(first))&&
  (western.test(last)||western.test(first)||/[.,;:!?)]/.test(last))
 return text+(space?' ':'')+next
}
export function joinWraps(text){
 return text.replace(/\r\n?/g,'\n').split(/\n[ \t　]*\n+/).map(block=>
  block.split('\n').reduce((s,line)=>append(s,line.trim()),'')
 ).filter(Boolean).join('\n\n')
}
function thickness(row){
 const boxes=row.glyphs?.map(g=>g.box)??(row.box?[row.box]:[])
 if(!boxes.length)return 0
 const a=boxes[0],b=boxes.at(-1)
 const vertical=boxes.length===1?a[3]-a[1]>a[2]-a[0]:Math.abs(a[1]-b[1])>Math.abs(a[0]-b[0])
 const sizes=boxes.map(([x,y,r,d])=>vertical?r-x:d-y).sort((a,b)=>a-b)
 return sizes[sizes.length>>1]
}
function largeFirst(rows){
 const first=rows[0]
 if(rows.length<2||!main(first.role)||first.text.length>32||/[。！？；，]$/.test(first.text.trim()))return false
 const sizes=rows.slice(1,7).filter(r=>main(r.role)).map(thickness).filter(Boolean).sort((a,b)=>a-b)
 return sizes.length>0&&thickness(first)>=sizes[sizes.length>>1]*1.45
}
export function reading(card,rows){
 const start=rows.findIndex(r=>heading(r.role))
 const inferred=start<0&&largeFirst(rows)
 const paragraphs=[]
 let title='',lastRole='',pending='',inTitle=false
 const flush=()=>{if(pending)paragraphs.push(pending);pending=''}
 for(const [i,r] of rows.entries()){
  const line=joinWraps(r.text)
  if(!line){flush();continue}
  if(i===start||i===0&&inferred||inTitle&&heading(r.role)){
   title=append(title,line);inTitle=true;continue
  }
  inTitle=false
  const role=main(r.role)?'body':r.role
  // Explicit blank lines survive. A short line or punctuation alone is not
  // enough to split an old newspaper paragraph around an illustration.
  if(role!==lastRole||/^[　]{2}|^ {2,}/.test(r.text))flush()
  pending=append(pending,line)
  lastRole=role
 }
 flush()
 const body=paragraphs.map(punctuate).join('\n\n')
 const manual=card.transcript?.trim()
 return {title:card.title?.trim()||title||'',body:manual||body,
  ...(inferred?{inferredTitle:true}:{}),source:manual?'edited':body?'ocr':'empty',automatic:body}
}
export function plainText(cards){
 return cards.map(({reading:r})=>[r.title,r.body].filter(Boolean).join('\n\n')).filter(Boolean).join('\n\n────────\n\n')
}
// Top-level groups express the user's boundaries. Otherwise a heading and
// its following columns form a unit until the next heading or explicit group.
export function cardBoxes(regions){
 const boxes=[]
 let active,body=false
 for(const r of regions){
  if(r.parent)continue
  if(r.kind==='group'){
   boxes.push([...r.box]);active=null;continue
  }
  if(r.kind!=='column'||['folio','masthead'].includes(r.role))continue
  if(heading(r.role)&&(!active||body)){
   active=[...r.box];boxes.push(active);body=false
  }else if(active){
   r.box.forEach((v,i)=>active[i]=i<2?Math.min(active[i],v):Math.max(active[i],v))
   if(main(r.role))body=true
  }else if(main(r.role))boxes.push([...r.box])
 }
 return boxes
}
