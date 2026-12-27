import {bindDownloads,downloadText} from './desk-files.mjs'
// The offsets are UTF-16 offsets into the reviewed string, not glyph indices.
const escapeRuby=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function inlineReadings(text){
 const found=[]
 const regex=/([\p{Script=Han}々]{1,12}|[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}][\p{L}\p{M}'’-]{0,50})([ \t]*)(?:\(([^()\n]+)\)|（([^（）\n]+)）|\[([^\]\n]+)\]|【([^【】\n]+)】)/gu
 for(const match of text.matchAll(regex)){
  const [whole,base]=match,start=match.index,end=start+base.length
  const reading=match.slice(3).find(Boolean).trim()
  if(/(?:https?:\/\/|www\.)\S*$/i.test(text.slice(0,start))||!reading||reading.length>72||base===reading)continue
  const japanese=/^[\p{Script=Hiragana}\p{Script=Katakana}\p{M}ー・\s]+$/u.test(reading)
  const chinese=/^[\u3105-\u312f\u31a0-\u31bfˊˋ˙ˇ\s]+$/u.test(reading)
  const phonetic=/^[\p{Script=Latin}\p{M}ɑ-ʯˈˌːˑ˞ɡθðβχɛŋɲʔɐəʃʒʊɪɹɾɒɜʌʰʷˀˡʲʱ̃ɚɝɫ˥-˩\d\s/.'’·-]+$/u.test(reading)&&/[\p{L}]/u.test(reading)
  if(!japanese&&!chinese&&!(phonetic&&(/[\p{Script=Han}]/u.test(base)||/[ˈˌːɑ-ʯ/]/u.test(reading)||match[5])))continue
  found.push({start,end,base,reading,tail:whole.slice(base.length),kind:'夹注'})
 }
 return found
}
export function renderReadings(text,items){
 let at=0,out=''
 for(const r of [...items].sort((a,b)=>a.start-b.start)){
  if(!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start<at||r.end<=r.start||r.end>text.length||
   text.slice(r.start,r.end)!==r.base||!r.reading?.trim()||(r.tail&&!text.startsWith(r.tail,r.end)))continue
  out+=escapeRuby(text.slice(at,r.start))+'<ruby>'+escapeRuby(r.base)+'<rt>'+escapeRuby(r.reading)+'</rt></ruby>'
  at=r.end+(r.tail?.length||0)
 }
 return out+escapeRuby(text.slice(at))
}
const isColumn=([x,y,r,b])=>b-y>(r-x)*1.65
export function adjacentReadings(rows){
 const out=[]
 for(const [i,r] of rows.entries()){
  const main=r.value??r.text
  if(!main?.trim()||!r.box)continue
  const [l,t,a,b]=r.box,vert=isColumn(r.box),size=vert?a-l:b-t,span=vert?b-t:a-l
  if(size<=0||span<=0)continue
  const glyphs=Array.from(main),unit=span/glyphs.length
  for(const [k,s] of rows.entries()){
   if(i===k||!s.box)continue
   const read=s.value??s.text
   if(!read||!read.trim()||read.length>70||!/[\p{L}]/u.test(read))continue
   const [x,y,u,v]=s.box,gap=vert?x-a:t-v,thin=vert?u-x:v-y
   if(gap<-.18*size||gap>.8*size||thin<=0||thin>size*.77)continue
   const from=vert?y-t:x-l,to=vert?v-t:u-l
   if(from<-.55*unit||to>span+.55*unit||to<=from)continue
   const lo=Math.max(0,Math.floor(from/unit+.2)),hi=Math.min(glyphs.length,Math.max(lo+1,Math.ceil(to/unit-.2)))
   const start=glyphs.slice(0,lo).join('').length,base=glyphs.slice(lo,hi).join('')
   if(!base.trim())continue
   out.push({row:i,start,end:start+base.length,base,reading:read,noteRow:k,noteText:read,box:s.box,kind:vert?'右侧小字':'上方小字'})
  }
 }
 return out
}
export function readingPage(rows,proof,marks){
 const tagged=[],hidden=new Set()
 let text='',previous=0
 for(const [index,r] of rows.entries()){
  const value=r.value??r.text
  for(const mark of marks.filter(m=>m.row===index)){
   if(value.slice(mark.start,mark.end)!==mark.base||!mark.reading?.trim()||(mark.tail&&!value.startsWith(mark.tail,mark.end)))continue
   if(mark.noteRow!=null&&mark.noteRow!==index&&(rows[mark.noteRow]?.value??rows[mark.noteRow]?.text)===mark.noteText)hidden.add(mark.noteRow)
  }
 }
 for(const {row,index} of rows.map((row,index)=>({row,index})).sort((a,b)=>a.row.at-b.row.at)){
  if(proof!=null)text+=proof.slice(previous,row.at)
  else if(text&&!hidden.has(index))text+='\n'
  const value=row.value??row.text
  if(!hidden.has(index)){
   for(const m of marks.filter(m=>m.row===index&&m.end<=value.length&&value.slice(m.start,m.end)===m.base&&(!m.tail||value.startsWith(m.tail,m.end))))
    tagged.push({...m,start:m.start+text.length,end:m.end+text.length})
   text+=value
  }
  previous=row.at+row.text.length
 }
 return renderReadings(text+(proof?.slice(previous)??''),tagged)
}

// An independent proof layer. The ordinary text and the reviewers' votes are never overwritten.
function validReading(rows,m){return m.base&&rows[m.row]?.value.slice(m.start,m.end)===m.base&&(!m.tail||rows[m.row].value.startsWith(m.tail,m.end))&&(m.noteRow==null||rows[m.noteRow]?.value===m.noteText)}
export function rubyDownloads({page,rows,proof,key,notify,marks}){
 if(!marks){
  try{marks=JSON.parse(localStorage.getItem('pronounce/1/'+key)||'[]')}catch{}
 }
 const disabled=!Array.isArray(marks)||!marks.length
 const title=disabled?'请先在「注音」中确认读音':'仅包含已确认的注音'
 const name=page.name+'-'+page.id+'-注音.'
 return [
  {label:'带注音的校勘稿',format:'HTML',disabled,title,run(){
   if(marks.some(m=>!validReading(rows,m)))return notify('有待重选的读音，请先在「注音」中复核或撤下。')
   const head='<!doctype html><meta charset="utf-8"><title>对读 · 注音</title><style>article{max-width:40em;margin:2em auto;font:20px/2.4 serif;white-space:pre-wrap}rt{font-size:.58em}</style>'
   downloadText(name+'html',head+'<article>'+readingPage(rows,proof,marks)+'</article>','text/html')
  }},
  {label:'注音标注',format:'JSON',disabled,title,run(){
   downloadText(name+'json',JSON.stringify({key:page.key,page:page.id,readings:marks},null,2),'application/json')
  }}
 ]
}

export function openRubyDesk({page,rows,index,at,image,bounds,key,proof,notify}){
 if(!rows.length||!image.naturalWidth){notify('请先识别本页并等待图像载入');return}
 const dialog=document.createElement('dialog')
 dialog.id='rubyDesk'
 dialog.setAttribute('aria-label','校勘注音')
 dialog.innerHTML=`<style>
 #rubyDesk{width:min(880px,96vw);max-width:96vw;max-height:94vh;color:#232932;background:#faf9f3;padding:18px 24px;overflow:auto;border:1px solid #999993;border-radius:7px;font:15px/1.6 system-ui,sans-serif}
 #rubyDesk::backdrop{background:#18181160}
 #rubyDesk section{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0}
 #rubyDesk label,#rubyDesk p{font-size:14px;margin:0}
 #rubyDesk input,#rubyDesk select,#rubyDesk button{display:inline-block;font:inherit;height:auto;max-width:100%;background:transparent;border:1px solid #b5b5a9;border-radius:4px;color:inherit;line-height:1.5;padding:5px 9px}
 #rubyDesk :focus-visible{outline:2px solid #306781;outline-offset:2px}
 #rubyDesk button{cursor:pointer}#rubyDesk button:hover,#rubyDesk .solid{background:#22435a;color:white}
 #rubyDesk [disabled]{opacity:.5;cursor:default}
 #rubyDesk .flex{flex:1;min-width:108px}#rubyDesk [data-r=word]{font:21px/1.5 serif;min-width:0;width:100%}
 #rubyDesk canvas{display:block;cursor:crosshair;max-width:100%;max-height:31vh;touch-action:none;margin:10px auto}
 #rubyDesk .results{max-height:125px;overflow-y:auto;display:flex;flex-wrap:wrap;gap:5px}
 #rubyDesk .results button{padding:2px 7px;font-size:14px}
 #rubyDesk .r-title{font-size:21px;font-weight:600;flex:1}
 #rubyDesk .msg{min-height:1.7em;color:#844022}#rubyDesk [data-r=preview]{font:19px/2.5 serif;overflow-wrap:anywhere;white-space:pre-wrap;max-height:88px;overflow:auto}
 </style>
 <section><strong class="r-title">校勘注音</strong><button data-r="download">下载</button><button data-r="close">关闭</button></section>
 <section><select data-r="lines" class="flex" aria-label="正文行"></select><button data-r="before">上一行</button><button data-r="after">下一行</button></section>
 <input readonly data-r="word" aria-label="选择要注音的文字">
 <p>在上行选中正文。蓝框标出对应位置，拖动原图另框小字。横排默认向上找，竖排向右找。</p>
 <canvas data-r="scan" aria-label="拖动框选读音"></canvas>
 <section><select data-r="language" aria-label="小字语种"><option value="jpn">平假名</option><option value="kana">片假名</option><option value="chi_sim+eng">拼音与汉字</option><option value="chi_tra">繁体与注音符号</option><option value="eng">拉丁字母</option><option value="fra">法文</option><option value="deu">德文</option><option value="rus">俄文</option></select>
 <button data-r="ocr">识别小字</button><input data-r="reading" class="flex" aria-label="读音" placeholder="读音、拼音或音标"><button class="solid" data-r="ok">确认注音</button><button data-r="remove">撤下</button></section>
 <div class="results" data-r="alts"></div><p class="msg" data-r="status" role="status"></p>
 <p data-r="preview"></p><p data-r="tally"></p><div class="results" data-r="results"></div>`
 document.body.append(dialog)
 const find=s=>dialog.querySelector('[data-r="'+s+'"]'),status=t=>{find('status').textContent=t}
 const word=find('word'),read=find('reading'),lines=find('lines'),canvas=find('scan'),g=canvas.getContext('2d')
 const store='pronounce/1/'+key
 let marks=[],current,body,roi,view,scale,job=0,drag,editing
 try{const saved=JSON.parse(localStorage.getItem(store)||'[]');if(Array.isArray(saved))marks=saved}catch{status('无法读取本机注音。请先下载标注再关闭。')}
 const persist=()=>{try{localStorage.setItem(store,JSON.stringify(marks));status('已单独保存在本机。下载的纯文本保持原样。')}catch{status('本机存储未成功，请下载本页标注。')}}
 const suggestions=rows.flatMap((r,row)=>inlineReadings(r.value).map(s=>({...s,row}))).concat(adjacentReadings(rows),page.readings||[])
 const valid=m=>validReading(rows,m)
 const clip=([x,y,a,b])=>[Math.max(0,x),Math.max(0,y),Math.min(image.naturalWidth,a),Math.min(image.naturalHeight,b)].map(Math.round)
 function paint(){
  if(!view)return
  g.drawImage(image,view[0],view[1],view[2]-view[0],view[3]-view[1],0,0,canvas.width,canvas.height)
  for(const [box,col] of [[body,'#064e85'],[roi,'#b54621']]){
   if(!box)continue
   const [x,y,a,b]=box;g.strokeStyle=col;g.lineWidth=2
   g.strokeRect((x-view[0])*scale,(y-view[1])*scale,(a-x)*scale,(b-y)*scale)
  }
 }
 function frame(){
  const r=rows[current.row],cells=bounds(r),slice=cells.slice(Array.from(r.value.slice(0,current.start)).length,Array.from(r.value.slice(0,current.end)).length)
  if(!slice.length)slice.push(r.box)
  body=clip([Math.min(...slice.map(c=>c[0])),Math.min(...slice.map(c=>c[1])),Math.max(...slice.map(c=>c[2])),Math.max(...slice.map(c=>c[3]))])
  const [x,y,a,b]=body,vertical=isColumn(r.box),em=Math.max(6,vertical?a-x:b-y)
  roi=clip(current.box||(vertical?[a,y,a+.74*em,b]:[x,y-.82*em,a,y]))
  const pad=em*1.4
  view=clip([Math.min(x,roi[0])-pad,Math.min(y,roi[1])-pad,Math.max(a,roi[2])+pad,Math.max(b,roi[3])+pad])
  scale=Math.min(9,1700/(view[2]-view[0]),640/(view[3]-view[1]))
  canvas.width=Math.max(1,Math.round((view[2]-view[0])*scale));canvas.height=Math.max(1,Math.round((view[3]-view[1])*scale));paint()
 }
 function list(){
  const box=find('results');box.replaceChildren()
  const extra=suggestions.filter(valid).filter(s=>!marks.some(m=>m.row===s.row&&m.start===s.start&&m.end===s.end))
  const bad=marks.filter(m=>!valid(m)).length
  find('tally').textContent='已确认 '+(marks.length-bad)+'　待核 '+extra.length+'　正文变化需复核 '+bad
  for(const m of [...marks,...extra]){
   const b=document.createElement('button')
   b.textContent=(marks.includes(m)?valid(m)?'✓ ':'待重选 ':m.kind+' ')+m.base+' · '+m.reading
   b.onclick=()=>{if(!rows[m.row])return;choose(m);if(!valid(m))status('文字已变化，重新选择对应正文或撤下旧标注。')};box.append(b)
  }
  find('preview').innerHTML=renderReadings(rows[current.row].value,marks.filter(m=>m.row===current.row&&valid(m)))
 }
 function choose(mark){
  find('alts').replaceChildren();job++;editing=marks.includes(mark)?mark:null;current={...mark}
  lines.value=current.row;word.value=rows[current.row].value;word.setSelectionRange(current.start,current.end)
  read.value=current.reading||'';find('remove').disabled=!editing
  status('当前正文　'+current.base+'　·　请对照原图，确认后才写入注音。');frame();list()
 }
 function line(row,n=0){
  const text=rows[row].value,start=Array.from(text).slice(0,Math.max(n,0)).join('').length
  const hit=marks.concat(suggestions).find(m=>valid(m)&&m.row===row&&m.start<=start&&m.end>start)
  const base=Array.from(text.slice(start))[0]||''
  choose(hit||{row,base,start,end:start+base.length})
 }
 rows.forEach((r,i)=>lines.add(new Option((i+1)+'　'+r.value.slice(0,60),i)))
 lines.onchange=()=>line(+lines.value)
 find('before').onclick=()=>line(Math.max(0,current.row-1))
 find('after').onclick=()=>line(Math.min(rows.length-1,current.row+1))
 function selectWord(){
  let start=word.selectionStart,end=word.selectionEnd
  const text=word.value
  if(start===end){if(start===text.length&&start)start-=Array.from(text).at(-1).length;end=start+(Array.from(text.slice(start))[0]?.length||0)}
  if(!text.slice(start,end))return
  const row=+lines.value,hit=marks.concat(suggestions).find(m=>valid(m)&&m.row===row&&m.start===start&&m.end===end)
  if(hit)choose(hit)
  else{
   const previous=editing&&!valid(editing)?editing:null
   choose({row,start,end,base:text.slice(start,end),reading:previous?.reading||''})
   if(previous){editing=previous;find('remove').disabled=false}
  }
 }
 word.onmouseup=word.onkeyup=selectWord
 word.addEventListener('touchend',()=>setTimeout(selectWord,90))
 function point(e){
  const rect=canvas.getBoundingClientRect()
  return [view[0]+(e.clientX-rect.left)/rect.width*(view[2]-view[0]),view[1]+(e.clientY-rect.top)/rect.height*(view[3]-view[1])]
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=point(e);find('alts').replaceChildren();job++}
 canvas.onpointermove=e=>{
  if(!drag)return
  const [x,y]=point(e);roi=clip([Math.min(x,drag[0]),Math.min(y,drag[1]),Math.max(x,drag[0]),Math.max(y,drag[1])]);paint()
 }
 canvas.onpointerup=canvas.onpointercancel=()=>{drag=null}
 find('ok').onclick=()=>{
  if(!valid(current)||!read.value.trim())return status('请先选中正文并填写读音。')
  if(marks.some(m=>m!==editing&&m.row===current.row&&m.start<current.end+(current.tail?.length||0)&&m.end+(m.tail?.length||0)>current.start))return status('与已有注音重叠，请先撤下原标注。')
  const entry={...current,box:roi,reading:read.value.trim()}
  marks=marks.filter(m=>m!==editing);marks.push(entry);choose(entry);persist()
 }
 find('remove').onclick=()=>{if(editing){marks=marks.filter(m=>m!==editing);line(current.row);persist()}}
 find('ocr').onclick=async()=>{
  if(!roi||roi[2]-roi[0]<2||roi[3]-roi[1]<2)return status('请在图像里框选读音小字。')
  const token=++job;find('ocr').disabled=true;status('正在读取小字…')
  try{
   const lang=find('language').value,alts=find('alts')
   alts.replaceChildren()
   const choices=['jpn','kana'].includes(lang)?smallKana(image,roi,lang==='kana'):[]
   const guess=choices.map(s=>s[0][0]).join('')
   function offer(label,action){
    const button=document.createElement('button');button.textContent=label
    button.onclick=()=>{job++;action();status('已选备选字，请对照原图再确认。')}
    alts.append(button)
   }
   if(guess){
    offer('字形候选 · '+guess,()=>{read.value=guess})
    choices.forEach((list,i)=>{
     alts.append(document.createTextNode('　'+(i+1)+' '));for(const [letter] of list)offer(letter,()=>{
      const chars=Array.from(read.value)
      const letters=chars.length===choices.length?chars:Array.from(guess)
      letters[i]=letter;read.value=letters.join('')
     })
    })
   }
   if(location.protocol==='file:'){
    const near=suggestions.find(m=>m.row===current.row&&m.start===current.start&&m.end===current.end)
    if(!near&&!guess)throw Error('此离线批次没有对应的候选，可手填，或导入网页版框选识别。')
    read.value=near?.reading||guess;status('仅为候选，请逐字核对原图。');return
   }
   const value=await recognizeRuby(image,roi,lang==='kana'?'jpn':lang)
   if(job!==token)return
   if(value||guess)read.value=value||guess
   status(value||guess?'仅为识别候选。请核对原图中的长音、浊点、声调和音标。':'未能识别读音。请缩小框选范围或手填。')
  }catch(e){if(job===token)status('识别未完成。'+e.message)}
  finally{find('ocr').disabled=false}
 }
 find('language').onchange=()=>{job++;find('alts').replaceChildren()}
 read.oninput=()=>{job++}
 bindDownloads(find('download'),()=>rubyDownloads({page,rows,proof,key,notify:status,marks}))
 find('close').onclick=()=>dialog.close()
 dialog.onclose=()=>{job++;dialog.remove()}
 dialog.showModal();line(Math.max(0,index),at)
}

async function recognizeRuby(image,[x,y,right,bottom],lang){
 const w=right-x,h=bottom-y,column=h>w*1.48
 const k=Math.min(9,62/Math.min(w,h),2800/Math.max(w,h))
 const c=document.createElement('canvas')
 c.width=Math.ceil((column?h:w)*k)+28;c.height=Math.ceil((column?w:h)*k)+28
 const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height)
 ctx.translate(14,14)
 if(column){ctx.translate(0,w*k);ctx.rotate(-Math.PI/2)}
 ctx.drawImage(image,x,y,w,h,0,0,w*k,h*k)
 if(!window.Tesseract)await new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='/vendor/tesseract.min.js';script.onload=resolve
  script.onerror=()=>reject(Error('请检查识别组件是否已安装。'));document.head.append(script)
 })
 const language=column?lang.replace(/^(chi_sim|chi_tra|jpn)/,'$1_vert'):lang
 const worker=await window.Tesseract.createWorker(language,1,{workerPath:'/vendor/worker.min.js',workerBlobURL:false,langPath:location.origin+'/vendor',corePath:location.origin+'/vendor'})
 try{
  await worker.setParameters({tessedit_pageseg_mode:'7'})
  const {data}=await worker.recognize(c)
  return data.text.trim().replace(lang==='jpn'?/\s+/gu:/\s{2,}/gu,lang==='jpn'?'':' ')
 }finally{await worker.terminate()}
}

// Compare upright kana glyphs after locating the gaps in a line of small type.
// Only the review dialog uses these suggestions. They never count as OCR votes.
const kanaSets=new Map()
function glyphBits(ctx,x,y,w,h){
 const pixels=ctx.getImageData(x,y,w,h).data
 let lo=255,hi=0
 for(let i=1;i<pixels.length;i+=4){lo=Math.min(lo,pixels[i]);hi=Math.max(hi,pixels[i])}
 const bits=new Float32Array(w*h),threshold=lo+.64*(hi-lo)
 let l=w,t=h,r=0,b=0
 for(let k=0;k<bits.length;k++){
  const ink=threshold-pixels[k*4+1]
  if(ink<=0)continue
  bits[k]=Math.min(1,ink/(threshold-lo)*1.6)
  l=Math.min(l,k%w);r=Math.max(r,k%w);t=Math.min(t,Math.floor(k/w));b=Math.max(b,Math.floor(k/w))
 }
 if(l>=r||t>=b||hi-lo<26)return null
 const result=new Float32Array(12*12)
 let weight=0
 for(let j=t;j<=b;j++)for(let i=l;i<=r;i++){
  const u=Math.floor((i-l)*12/(r-l+1)),v=Math.floor((j-t)*12/(b-t+1))
  result[u+v*12]+=bits[j*w+i]
 }
 for(const v of result)weight+=v*v
 if(!weight)return null
 return {result:result.map(v=>v/Math.sqrt(weight)),ratio:(r-l+1)/(b-t+1)}
}
function kanaSet(script){
 if(kanaSets.has(script))return kanaSets.get(script)
 const canvas=document.createElement('canvas');canvas.height=canvas.width=64
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),symbols=[]
 for(const font of ['"MS Mincho",serif','"Yu Mincho",serif','"SimSun",serif','"Noto Serif JP",serif','sans-serif']){
  ctx.font='48px '+font;ctx.lang='ja';ctx.textAlign='center'
  for(const letter of script){
   ctx.fillStyle='#fff';ctx.fillRect(0,0,64,64);ctx.fillStyle='#000';ctx.fillText(letter,32,49)
   const shape=glyphBits(ctx,0,0,64,64)
   if(shape)symbols.push({...shape,letter})
  }
 }
 kanaSets.set(script,symbols)
 return symbols
}
export function smallKana(image,[l,t,r,b],katakana=false){
 const w=r-l,h=b-t,vertical=h>w
 if(w<3||h<3||w*h>1800000)return []
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.drawImage(image,l,t,w,h,0,0,w,h)
 const pixels=ctx.getImageData(0,0,w,h).data,proj=new Uint32Array(vertical?h:w)
 let min=255,sum=0
 for(let i=1;i<pixels.length;i+=4){min=Math.min(min,pixels[i]);sum+=pixels[i]}
 const threshold=(min+sum/(w*h))*0.5
 for(let i=0;i<w*h;i++)if(pixels[i*4+1]<threshold)proj[vertical?Math.floor(i/w):i%w]++
 const runs=[]
 for(let a=0;a<proj.length;a++)if(proj[a]){
  let end=a+1
  while(end<proj.length&&proj[end])end++
  if(runs.length&&a-runs.at(-1)[1]<=1)runs.at(-1)[1]=end
  else runs.push([a,end])
  a=end-1
 }
 if(!runs.length||runs.length>30)return []
 const longest=Math.max(...runs.map(([a,b])=>b-a))
 for(let i=1;i<runs.length;i++){
  const last=runs[i-1],next=runs[i]
  if(next[1]-last[0]<1.15*longest&&(last[1]-last[0]<longest*.45||next[1]-next[0]<longest*.45)){
   last[1]=next[1];runs.splice(i--,1)
  }
 }
 const set=kanaSet(katakana?'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヰヱヲンガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポヴー':'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわゐゑをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゔ')
 const alternatives=[]
 for(const [start,end] of runs){
  const shape=vertical?glyphBits(ctx,0,start,w,end-start):glyphBits(ctx,start,0,end-start,h)
  if(!shape)continue
  const scores={}
  for(const sample of set){
   let value=-.12*Math.abs(Math.log(shape.ratio/sample.ratio))
   for(let i=0;i<144;i++)value+=sample.result[i]*shape.result[i]
   if(value>(scores[sample.letter]??.44))scores[sample.letter]=value
  }
  const results=Object.entries(scores).sort((a,b)=>b[1]-a[1]).slice(0,3)
  if(!results.length)return []
  alternatives.push(results)
 }
 return alternatives
}
