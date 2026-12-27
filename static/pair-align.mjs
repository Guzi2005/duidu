
// Refit evenly spaced upright type using the column's projected ink.
// This avoids counting the clipped tip of a triangular frame as a glyph.
export function fitRotated(section,region,rgba,w,h,transform){
 const {width,height,a,box}=transform,[l,t,r,b]=region.box
 if(region.dir==='h'||!section.paired)return
 const lines=new Map()
 for(const cell of section.cells){
  if(!lines.has(cell.line))lines.set(cell.line,[])
  lines.get(cell.line).push(cell)
 }
 for(const cells of lines.values()){
  const refs=cells.filter(c=>c.b)
  if(refs.length<4)continue
  const centers=cells.filter(c=>c.a).map(({box:[x,y,u,v]})=>width/2+((x+u-l-r)*Math.cos(a)-(y+v-t-b)*Math.sin(a))/2).sort((x,y)=>x-y)
  const mid=Math.round(centers[centers.length>>1])
  if(!Number.isFinite(mid))continue
  const radius=Math.max(6,Math.round(Math.min(w,h)*.022)),profile=new Uint32Array(h)
  for(let y=0;y<h;y++)for(let x=Math.max(0,mid-radius);x<=Math.min(w-1,mid+radius);x++)if(rgba[(y*w+x)*4+1]<155)profile[y]++
  const min=Math.max(3,Math.round(radius*.34))
  const first=profile.findIndex(v=>v>=min),last=profile.findLastIndex(v=>v>=min)
  if(first<0||last<=first)continue
  const pitch=(last-first+radius*.9)/refs.length
  if(pitch<radius*1.45||pitch>radius*3.6)continue
  const start=(first+last-(refs.length-1)*pitch)/2
  refs.forEach((cell,i)=>{
   const y=start+i*pitch,d=Math.min(radius,pitch*.39)
   cell.box=box([mid-d,y-d,mid+d,y+d]).map(v=>Math.round(v*10)/10)
   cell.estimated=true
  })
 }
}

export function bothLow(e){
 return [e.browserScore,e.localScore].every(s=>Number.isFinite(s)&&s>=0&&s<65)
}

// Ignore layout whitespace only. No conversion of variant forms or punctuation.
const letters=t=>Array.from(t||'').filter(c=>!/[\s\u200b\ufeff]/u.test(c))
function align(a,b){
 const w=b.length+1,h=a.length+1
 if(w*h>16000000)throw Error('单框过大，请先细分文字。')
 const back=new Uint8Array(w*h)
 let prev=Float64Array.from({length:w},(_,i)=>i),next=new Float64Array(w)
 for(let i=1;i<h;i++){
  next[0]=i
  for(let j=1;j<w;j++){
   const sub=prev[j-1]+(a[i-1].char===b[j-1].char?0:1.12)
   const add=next[j-1]+1,del=prev[j]+1,best=Math.min(sub,add,del)
   back[i*w+j]=best===sub?0:best===add?1:2
   next[j]=best+Math.abs(i/h-j/w)*.2
  }
  ;[prev,next]=[next,prev]
 }
 const out=[]
 for(let i=h-1,j=w-1;i||j;){
  const step=!i?1:!j?2:back[i*w+j]
  out.push([step===1?null:a[--i],step===2?'':b[--j]])
 }
 return out.reverse()
}
function sliceBox(box,i,n,region){
 const [x,y,r,b]=box
 if(region.dir!=='h')return [x,y+(b-y)*i/n,r,y+(b-y)*(i+1)/n]
 if(region.rtl)i=n-i-1
 return [x+(r-x)*i/n,y,x+(r-x)*(i+1)/n,b]
}
function browserChars(row,line,a){
 const chars=Array.from(row.text)
 return chars.map((char,j)=>({char,line,score:row.scores?.[j],box:row.cells?.[j]||sliceBox(row.box,j,chars.length,a),estimated:!row.cells?.[j]})).filter(t=>letters(t.char).length)
}
export function compareBox(region,rows,local){
 const groups=rows.map((r,i)=>browserChars(r,i,region))
 const model=local.map(t=>{
  const chars=letters(typeof t==='string'?t:t.text)
  return chars.map((char,i)=>({char,score:t.scores?.length===chars.length?t.scores[i]:null}))
 }).filter(t=>t.length||region.separateLines)
 if(region.rtl)model.forEach(line=>line.reverse())
 const cells=[]
 function join(input,other,line){
  const pairs=align(input,other)
  let next=null
  for(let i=pairs.length-1;i>=0;i--){next=pairs[i][0]||next;pairs[i].push(next)}
  let last=null,modelIndex=-1
  pairs.forEach(([token,otherToken,after],i)=>{
   const b=otherToken?.char||''
   if(b)modelIndex++
   const a=token?.char||''
   const same=a===b&&a!==''&&!['□','�','〓'].includes(a)
   const k=line??token?.line??after?.line??last?.line??0
   const bounds=rows[k]?.box||region.box
   const useModel=line!==null&&region.dir!=='h'&&!region.turn&&b&&other.length>=4&&other.length>input.length*1.12
   let box=useModel?sliceBox(bounds,modelIndex,other.length,region):token?.box
   if(!box){
    if(line!==null&&!region.turn)box=sliceBox(bounds,i,pairs.length,region)
    else if(last&&after&&last.line===after.line)box=last.box.map((v,j)=>(v+after.box[j])/2)
    else box=after?.box||last?.box||sliceBox(bounds,i,pairs.length,region)
   }
   cells.push({a,b,...(Number.isFinite(otherToken?.score)?{localScore:otherToken.score}:{}),...(Number.isFinite(token?.score)?{browserScore:token.score}:{}),line:k,box:box.map(v=>Math.round(v*10)/10),same,estimated:!!useModel||!token||token.estimated||!!region.turn||!!region.rtl})
   if(token)last=token
  })
 }
 const paired=model.length===groups.length
 if(paired)groups.forEach((g,i)=>join(g,model[i],i))
 else join(groups.flat(),model.flat(),null)
 for(let i=0;i<rows.length;i++){
  if(!rows[i].missing||cells.some(t=>t.line===i))continue
  const at=cells.findIndex(t=>t.line>i)
  cells.splice(at<0?cells.length:at,0,{a:'',b:'',line:i,box:rows[i].box,same:false,estimated:true})
 }
 if(!cells.length)cells.push({a:'',b:'',line:0,box:region.box,same:false,estimated:true})
 return {label:region.label||region.role||'文字框',box:region.box,role:region.role,dir:region.dir,turn:region.turn,rtl:region.rtl,paired,cells}
}
export function comparison(regions,browser,local){
 if(regions.length!==browser.length||regions.length!==local.length)throw Error('两份识别结果的框数不符')
 return regions.map((a,i)=>compareBox(a,browser[i],local[i]))
}
