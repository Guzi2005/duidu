// Standalone functions are also embedded into the downloaded edition.
// Align by Unicode scalar, not a UTF-16 offset. Editorial punctuation does
// not consume a source character. Edited readings can have insertions/gaps.
export function sourceMap(text,rows,title=false,inferred=false){
 const chars=[...text],map=Array(chars.length).fill(null),target=[],source=[]
 const content=c=>/[\p{L}\p{N}□]/u.test(c)
 chars.forEach((ch,i)=>{if(content(ch))target.push({ch,i})})
 const counts=new Map()
 let inTitle=false,found=false
 for(const row of rows){
  const head=row.role==='title'||row.role==='masthead'||inferred&&row===rows[0]
  inTitle=head&&(!found||inTitle)
  if(inTitle)found=true
  for(const g of row.glyphs||[]){
   if(!g.box)continue
   const key=g.box.join()
   counts.set(key,(counts.get(key)||0)+1)
  }
  if(inTitle!==title)continue
  for(const [j,ch] of Array.from(row.text).entries()){
   const glyph=row.glyphs?.[j],box=glyph?.box||row.box
   if(content(ch)&&box)source.push({ch,box,registration:glyph?.registration,approx:!glyph||!!glyph.estimated||counts.get(box.join())>1})
  }
 }
 const n=target.length,m=source.length,used=new Set()
 if(!n||!m)return map
 function link(i,j){
  const t=target[i],s=source[j]
  used.add(j)
  map[t.i]={box:s.box,...(s.registration?{registration:s.registration}:{}),approx:s.approx||t.ch!==s.ch,match:t.ch===s.ch}
 }
 if(n===m&&target.every((v,i)=>v.ch===source[i].ch)){
  for(let i=0;i<n;i++)link(i,i)
  return map
 }
 if(n*m>4000000){
  // Keep large documents bounded and resume only at a matching word.
  let cursor=0
  for(let i=0;i<n&&cursor<m;i++){
   if(target[i].ch!==source[cursor].ch){
    let k=cursor
    while(k<Math.min(cursor+40,m)&&!(source[k].ch===target[i].ch&&target[i+1]?.ch===source[k+1]?.ch))k++
    if(k>=Math.min(cursor+40,m))continue
    cursor=k
   }
   link(i,cursor++)
  }
  return map
 }
 const trace=new Uint8Array(n*m),cost=Int32Array.from({length:m+1},(_,j)=>j*3)
 for(let i=0;i<n;i++){
  let last=cost[0];cost[0]+=3
  for(let j=0;j<m;j++){
   const pair=last+(target[i].ch===source[j].ch?0:4)
   const add=cost[j+1]+3,skip=cost[j]+3
   last=cost[j+1]
   const v=cost[j+1]=Math.min(pair,add,skip)
   trace[i*m+j]=pair===v?0:add===v?1:2
  }
 }
 let i=n-1,j=m-1
 while(i>=0&&j>=0){
  const step=trace[i*m+j]
  if(step===0)link(i--,j--)
  else if(step===1)i--
  else j--
 }
 // A byline or price block can move across columns during proofreading.
 // Reattach only unique, previously unused runs of at least four characters.
 for(let a=0;a+3<n;a++){
  if(map[target[a].i])continue
  let best=0,at=-1
  for(let b=0;b+3<m;b++){
   if(source[b].ch!==target[a].ch||used.has(b))continue
   let length=0
   while(a+length<n&&b+length<m&&!used.has(b+length)&&!map[target[a+length].i]&&
    source[b+length].ch===target[a+length].ch)length++
   if(length>best){best=length;at=b}
   else if(length===best)at=-1
  }
  if(at<0||best<4)continue
  for(let t=0;t<best;t++)link(a+t,at+t)
  a+=best-1
 }
 // A wholly different phrase must not be presented as a precise match.
 for(let k=0;k<n;k++){
  const pos=target[k].i
  if(map[pos]?.approx&&!target.slice(Math.max(k-4,0),k+5).some(t=>map[t.i]&&!map[t.i].approx)&&
    !map[pos].match)map[pos]=null
 }
 return map
}
export function typesetText(el,text,links,hover,edit){
 el.replaceChildren()
 el.classList.add('linkedText')
 el.title='悬停定位原图，双击校改'
 el.tabIndex=0
 let offset=0
 for(const [i,ch] of Array.from(text).entries()){
  const span=document.createElement('span')
  span.textContent=ch;span.dataset.offset=offset
  offset+=ch.length
  if(links[i])span.className='located'
  span.onmouseenter=e=>hover(links[i],ch,e)
  el.append(span)
 }
 el.onmouseleave=()=>hover(null)
 el.ondblclick=e=>{e.preventDefault();hover(null);edit(Number(e.target.dataset.offset||0),e.target===el?0:e.target.textContent.length)}
 el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();edit(0,0)}}
}
