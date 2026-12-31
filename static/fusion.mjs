// Keep browser line geometry. Ovis can return a paragraph for dozens of printed
// lines, so align characters across the page before deciding what to adopt.
const fold=c=>c.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/ł/g,'l')
const letters=c=>c&&/\p{L}/u.test(c)
const same=(a,b)=>a&&b&&fold(a)===fold(b)

function align(base,other){
 const chars=Array.from(other.replace(/\s+/gu,' ').trim())
 const n=base.length,m=chars.length
 if(!m||!n||m*n>12000000||m>n*2||m<n*.5)return
 const x=base.map(fold),y=chars.map(fold),width=m+1
 const path=new Uint8Array((n+1)*width)
 const cost=new Uint32Array(width)
 for(let j=1;j<=m;j++)cost[j]=j
 for(let i=1;i<=n;i++){
  let prev=cost[0]
  cost[0]=i
  for(let j=1;j<=m;j++){
   const diag=prev+(x[i-1]===y[j-1]?0:1)
   prev=cost[j]
   const best=cost[j]=Math.min(diag,prev+1,cost[j-1]+1)
   path[i*width+j]=best===diag?0:best===prev+1?1:2
  }
 }
 if(cost[m]>.32*Math.max(m,n))return
 const map=Array(n).fill(-1)
 for(let i=n,j=m;i&&j;){
  const dir=path[i*width+j]
  if(dir===0)map[--i]=--j
  else if(dir===1)i--
  else j--
 }
 return {map,chars}
}
function extract(match,offset,line){
 if(!match)return
 const indices=match.map.slice(offset,offset+line.length)
 const mapped=indices.filter(i=>i>=0)
 const values=indices.map(i=>match.chars[i])
 if(!mapped.length||values.filter((c,i)=>same(c,line[i])).length<line.length*.68)return
 const text=match.chars.slice(mapped[0],mapped.at(-1)+1).join('')
 if(text.length>line.length*1.5+4)return
 return {text,values}
}
function pick(lang,a,b,c,macrons){
 // b is Ovis, c is a second raster read by the same Tesseract model.
 if(!b)return a
 if(lang==='lit'){
  if(/[įąęųĮĄĘŲ]/u.test(a))return a
  if(macrons&&/[ēĒ]/u.test(b)&&(same(a,b)||same(c,b)))return b
  if(/[“”‘’]/u.test(b)&&/['"]/u.test(a))return b
 }
 if(b===c&&letters(b)&&letters(a))return b
 if(lang==='pol'&&c&&/[ąćęłńóśźż]/iu.test(c)&&same(a,c)&&!/[ąćęłńóśźż]/iu.test(a))return c
 return a
}
export function fuse(rows,proof,scaled,lang){
 if(!['pol','lit'].includes(lang))throw Error('不支持的融合语言')
 const base=Array.from(rows.map(r=>r.text).join(' '))
 const local=align(base,proof),zoom=align(base,scaled)
 const macrons=(proof.match(/[ēĒ]/gu)||[]).length>=2
 let at=0,count=0
 for(const row of rows){
  const line=Array.from(row.text),ovis=extract(local,at,line),extra=extract(zoom,at,line)
  at+=line.length+1
  if(!ovis)continue
  count++
  row.variants={Tesseract:row.text,OvisOCR3:ovis.text}
  if(extra)row.variants['放大复读']=extra.text
  const out=line.map((a,i)=>{
   const b=ovis.values[i],c=extra?.values[i]
   const choice=pick(lang,a,b,c,macrons)
   if(b!==a||choice!==a)row.heat[i]=Math.max(1,row.heat[i]||0)
   if(choice!==a&&row.scores)row.scores[i]=null
   return choice
  })
  // A broken line-end dash can produce two adjacent symbols. Only collapse
  // when both other reads see a single dash. Merge the two source boxes.
  if(row.text.endsWith('--')&&[ovis,extra].every(v=>v&&/[^-]-$/.test(v.text))){
   out.pop();row.heat.pop();row.scores?.pop()
   row.heat[out.length-1]=1
   if(row.cells){
    const [x,y,r,b]=row.cells.pop(),l=row.cells.at(-1)
    row.cells[out.length-1]=[Math.min(l[0],x),Math.min(l[1],y),Math.max(l[2],r),Math.max(l[3],b)]
   }
  }
  row.text=out.join('')
 }
 return count
}

export async function enlarged(image,worker,lang){
 const src=await createImageBitmap(image)
 const canvas=document.createElement('canvas')
 try{
  const ratio=Math.min(lang==='pol'?1.5:2,Math.sqrt(16000000/(src.width*src.height)))
  if(ratio<1.15)return ''
  canvas.width=Math.round(src.width*ratio)
  canvas.height=Math.round(src.height*ratio)
  canvas.getContext('2d').drawImage(src,0,0,canvas.width,canvas.height)
  const {data}=await worker.recognize(canvas,{tessedit_pageseg_mode:'3'},{blocks:true})
  return data.text
 }finally{src.close();canvas.width=canvas.height=0}
}
