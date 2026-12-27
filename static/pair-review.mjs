import {bindDownloads} from './desk-files.mjs'
import {fitLine,inkSlots} from './glyph-geometry.mjs'
import {bothLow} from './pair-align.mjs'
// The same reviewer runs in the desk and as a portable, offline HTML file.
export function reviewHTML(name,photo,sections,verified={},suggestions={},positions={},previous=null,hints={},examples={},shapes={}){
 const payload=JSON.stringify({name,photo,sections,verified,suggestions,positions,previous,hints,examples,shapes}).replaceAll('<','\\u003c')
 return `<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>对读　逐字核对</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#20201e;background:#fff;font:16px/1.5 "Songti SC",SimSun,serif;height:100dvh;display:flex;flex-direction:column;--blue:#007e9a;--line:#d9d9d4}
button,input,select{color:inherit;background:#fff;font:inherit;min-width:0;border:1px solid var(--line);padding:5px 9px;border-radius:3px}
button,select{cursor:pointer}button:hover,button:focus-visible,select:focus-visible{color:var(--blue);background:#ebf9fc}button:disabled{opacity:.4}header,nav,footer,.bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
header{padding:10px 20px;border-bottom:1px solid;font-size:14px}strong{font-weight:400;font-size:23px;letter-spacing:.1em}.grow{flex:1}.solid{background:#222;color:white}
main{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(450px,43%)}article,aside{min-width:0;min-height:0;display:flex;flex-direction:column}
article{background:#eeefed;border-right:1px solid var(--line)}nav,.bar,footer{padding:9px 14px;font-size:14px;background:white;border-bottom:1px solid var(--line)}
#paper{position:relative;flex:1;min-height:0}#source{width:100%;height:100%;display:block;touch-action:none;cursor:grab}#mini{position:absolute;bottom:12px;left:12px;width:15%;max-height:35%;object-fit:contain;cursor:crosshair;box-shadow:0 2px 8px #0002}
#zone{flex:1;max-width:100%}#items{flex:1;overflow:auto;scrollbar-width:thin;overflow-anchor:none}
.row,.legend{display:grid;grid-template-columns:54px minmax(0,1fr) 62px 62px 68px;gap:6px;align-items:center;padding:5px 12px;border-bottom:1px solid #ecece9}
.legend{font-size:13px;color:#686863;text-align:center;background:#fafaf9}
.row{min-height:65px;cursor:pointer}.row.active,.row:hover{background:#e7f7fb}
.row.done:not(.active){background:#f6f8f5}.row canvas{max-width:100%;width:49px}
.row button{font-size:23px;line-height:1.4;padding:2px;min-height:40px;overflow-wrap:anywhere}
.row button.chosen{color:#006e88;background:#d7f2f8;border-color:transparent}
.score{display:block;font:11px/1.1 system-ui;color:#536569;font-variant-numeric:tabular-nums}
.row button.empty{font-size:15px;color:#777}.context{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.context small{display:block;color:#777;font-size:12px;overflow:hidden;text-overflow:ellipsis}mark{background:#ade8f4;color:inherit;padding:1px 3px}
.row .value{font-size:19px;border:none;background:transparent;color:var(--blue)}.row input{width:100%;font-size:19px;border-color:var(--blue)}
#status{font-size:13px;color:var(--blue)}footer{border-top:1px solid var(--line);border-bottom:0;color:#666;line-height:1.6}#count{font-variant-numeric:tabular-nums;color:var(--blue)}
#meter{height:3px;background:#ddd}#meter div{height:100%;background:#00a3c7}
#location,#name{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#location{flex:1}article .bar{flex-wrap:nowrap}article .grow{display:none}
#name{max-width:32vw}#source{position:absolute;inset:0}
@media(max-width:1000px){header{padding:6px 10px;gap:5px}#name{display:none}nav,.bar,footer{padding:5px 8px;gap:4px;font-size:13px}main{grid-template-columns:minmax(0,1fr) minmax(372px,48%)}.row,.legend{grid-template-columns:42px minmax(0,1fr) 49px 49px 52px;gap:4px;padding:5px 7px}.row button{font-size:20px}}
@media(max-width:719px){header{padding:5px 9px;gap:5px}header strong{font-size:17px}header button,select,.bar button{font-size:13px;padding:4px}main{display:grid;grid-template-columns:100%;grid-template-rows:42% 58%}.row,.legend{grid-template-columns:40px minmax(0,1fr) 45px 45px 48px;padding:4px 6px;gap:4px}.bar,nav{padding:4px 7px;gap:4px;font-size:12px}#mini{height:50%;width:auto}#location{max-width:48%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}footer{display:none}.row button{font-size:19px}.row{min-height:54px}.context{font-size:14px}#name{display:none}#count{font-size:13px}article{border-right:0}#status{font-size:12px;max-height:2.2em;overflow:auto}}
@media(max-width:510px){header .grow{display:none}#count{margin-left:auto}header strong{margin-right:8px}header{display:grid;grid-template-columns:1fr auto auto auto auto}#count{grid-column:2/-1}#undo{grid-column:2}#location{max-width:none}article .bar button{padding:3px 5px}}
@media(max-height:560px){footer,#status{display:none}.bar,nav,.legend{padding-block:2px}}
</style>
<header><strong>对读</strong><span id="name"></span><span class="grow"></span><span id="count"></span><button id="undo">撤销</button><button id="load">导入</button><input hidden id="file" type="file" accept=".json"><button id="export">下载</button><button class="solid" id="save" title="在此浏览器保存进度　Ctrl+S">保存</button></header>
<div id="meter"><div></div></div><main>
<article><div class="bar"><span id="location"></span><span class="grow"></span><button id="zoomOut">−</button><button id="zoomIn">＋</button><button id="fit">整版</button><button id="focus">跟随字位</button></div>
<div id="paper"><canvas id="source"></canvas><canvas id="mini" width="200"></canvas></div>
<footer>滚轮缩放 · 拖动看原稿。<span id="exampleCredit" hidden>用例计数来自 <a href="https://github.com/hcts-hra/ecpo-data" target="_blank" rel="noopener">ECPO《晶报》</a>、<a href="https://doi.org/10.5281/zenodo.17952993" target="_blank" rel="noopener">C. Armand《申报》</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></span> <span id="shapeCredit" hidden>字形取自 <a target="_blank" rel="noopener" href="https://doi.org/10.11588/DATA/PVYWKB">K. Henke、M. Arnold《晶报》</a>训练集，经筛选、平均与量化 · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></span></footer></article>
<aside><nav><select id="zone" aria-label="选区"></select><select id="filter" aria-label="核对范围"><option value="open">待核</option><option value="question">？存疑</option><option value="bank">同版字样</option><option value="shape">晶报字形</option><option value="periodical">旧报用例</option><option value="diff">全部分歧</option><option value="gap">缺字</option><option value="done">已校</option><option value="same">一致</option><option value="all">全部</option></select><button id="defer" title="标为存疑并跳过" aria-label="标为存疑并跳过">？</button><button id="next">下一处</button></nav>
<div class="legend"><span>原字</span><span>上下文</span><span>浏览器</span><span>本机</span><span>校定</span></div>
<div id="items"></div><div class="bar" id="status" role="status"></div><footer>单击选字，双击改字。缺表示该侧无字，采用即略去。按 1 / 2 选字，按 ? 存疑并跳过。双低分字以「？」占位，其余待核保留候选。</footer></aside></main>
<script type="application/json" id="payload">${payload}</script><script>(${reviewApp.toString()})(${bothLow.toString()},${fitLine.toString()},${inkSlots.toString()},${bindDownloads.toString()})</script></html>`
}
function reviewApp(low,fitLine,inkSlots,bindDownloads){
 const $=id=>document.getElementById(id),{name,photo,sections,verified,suggestions,positions,previous,hints,examples,shapes}=JSON.parse($('payload').textContent)
 $('name').textContent=name
 const img=new Image(),items=$('items'),filter=$('filter'),zone=$('zone'),status=t=>$('status').textContent=t
 $('shapeCredit').hidden=!Object.keys(shapes).length
 $('exampleCredit').hidden=!Object.keys(examples).length
 const entries=[]
 sections.forEach((s,i)=>s.cells.forEach((c,j)=>entries.push({...c,i,j,id:entries.length})))
 function applyPositions(boxes){
  for(const [id,box] of Object.entries(boxes)){
   if(!/^\d+$/.test(id)||!entries[id]||!Array.isArray(box)||box.length!==4||!box.every(Number.isFinite)||box[2]<=box[0]||box[3]<=box[1])continue
   entries[id].box=box;entries[id].estimated=true
  }
 }
 function refit(){
  const groups=new Map()
  for(const e of entries){
   const key=e.i+'-'+e.line
   if(!groups.has(key))groups.set(key,[])
   groups.get(key).push(e)
  }
  const strip=document.createElement('canvas'),g=strip.getContext('2d',{willReadFrequently:true})
  function read(x,y,w,h){
   if(strip.width<w||strip.height<h){
    strip.width=w;strip.height=h
   }
   g.fillStyle='white';g.fillRect(0,0,w,h)
   g.drawImage(img,x,y,w,h,0,0,w,h)
   return g.getImageData(0,0,w,h).data
  }
  if(!img.naturalWidth)return
  try{
   for(const group of groups.values()){
    const section=sections[group[0].i]
    if(!fitLine(group,section,read,inkSlots))continue
    for(const e of group){
     if(!Object.hasOwn(positions,e.id)&&e.box!==section.cells[e.j].box)positions[e.id]=e.box
    }
   }
  }catch(err){console.warn('原图像素不可用，保留识别字位',err)}
  strip.width=0
  applyPositions(positions)
 }
 // Projection valleys can collapse a damaged glyph to a fraction of a pixel.
 // Keep its center and pad the preview only, preserving the original OCR boxes.
 for(const e of entries){
  const [x,y,r,b]=e.box,w=r-x,h=b-y
  if(Math.min(w,h)>=2||Math.max(w,h)<6)continue
  const pad=Math.min(20,Math.max(w,h)*.42)
  e.box=w<h?[(x+r)/2-pad,y,(x+r)/2+pad,b]:[x,(y+b)/2-pad,r,(y+b)/2+pad]
  e.estimated=true
 }
 const autoPass=e=>e.same&&!low(e)&&!['?','？'].includes(e.a)
 const total=entries.length,auto=entries.filter(autoPass).length
 let hash=2166136261
 for(const ch of JSON.stringify(sections,(k,v)=>k==='browserScore'||k==='localScore'?undefined:v))hash=Math.imul(hash^ch.charCodeAt(0),16777619)
 const key='duidu-pair-v1/'+name+'/'+(hash>>>0)
 let choices={},history=[],active,visible=[],cursor=0,editor=null,scale=1,manual=false,paintToken=0
 const has=e=>Object.hasOwn(choices,e.id),value=e=>has(e)?choices[e.id]:Object.hasOwn(verified,e.id)?verified[e.id]:autoPass(e)?e.a:null,open=e=>value(e)===null
 const question=e=>open(e)&&(has(e)||low(e))
 const proposal=e=>suggestions[e.id]||hints[e.id]?.ch
 const display=e=>value(e)??(question(e)?'？':suggestions[e.id]||e.b||e.a||'□')
 const rect=$('paper'),canvas=$('source'),mini=$('mini'),center=[0,0]
 function valid(a,allowDeferred=false){return a&&typeof a==='object'&&Object.entries(a).every(([k,v])=>/^\d+$/.test(k)&&entries[k]&&((allowDeferred&&v===null)||typeof v==='string'&&v.length<500))}
 function importReview(data){
  if(!data?.verified||!Object.keys(data.verified).length)return
  if(!Object.entries(data.verified).every(([k,v])=>/^\d+$/.test(k)&&entries[k]&&(v===null||typeof v==='string'&&v.length<500)))throw Error()
  if(data.suggestions&&!valid(data.suggestions))throw Error()
  if(data.positions&&Object.keys(data.positions).some(k=>!/^\d+$/.test(k)||!entries[k]))throw Error()
  Object.assign(verified,data.verified)
  Object.assign(suggestions,data.suggestions)
  if(data.positions){applyPositions(data.positions);Object.assign(positions,data.positions)}
 }
 function migrate(old){
  const result={}
  for(const [id,text] of Object.entries(old)){
   if(!Object.hasOwn(previous.move,id))throw Error('unmapped')
   result[previous.move[id]]=text
  }
  return result
 }
 let migrationFailed=false
 const reviewKey=key+'/review'
 try{
  const a=JSON.parse(localStorage.getItem(key))
  if(valid(a,true))choices=a
  else if(previous){
   const saved=JSON.parse(localStorage.getItem(previous.key))
   if(saved&&typeof saved==='object'){
    try{
     const migrated=migrate(saved)
     if(valid(migrated,true))choices=migrated
    }catch{migrationFailed=true}
   }
  }
  if(!Object.keys(verified).length)importReview(JSON.parse(localStorage.getItem(reviewKey)))
 }catch{}
 function persist(){
  try{localStorage.setItem(key,JSON.stringify(choices));status('已自动暂存。跨设备请下载进度文件。');return true}
  catch{status('浏览器无法保存，请从「下载」备份进度文件。');return false}
 }
 function count(){
  const left=sections.map(()=>0)
  entries.forEach(e=>{if(open(e))left[e.i]++})
  const n=left.reduce((a,b)=>a+b,0)
  $('count').textContent=Object.keys(verified).length||entries.some(e=>has(e)&&choices[e.id]===null)?'已核 '+(total-n)+'　待核 '+n+' / '+total:'自动通过 '+auto+'　已核 '+(total-n-auto)+'　待核 '+n+' / '+total
  filter.querySelector('[value=question]').textContent='？存疑 '+entries.filter(e=>question(e)&&(zone.value===''||e.i===Number(zone.value))).length
  const bank=filter.querySelector('[value=bank]')
  bank.textContent='同版字样 '+entries.filter(e=>hints[e.id]&&(zone.value===''||e.i===Number(zone.value))).length
  bank.hidden=!Object.keys(hints).length
  const shape=filter.querySelector('[value=shape]')
  shape.hidden=!Object.keys(shapes).length
  shape.textContent='晶报字形 '+entries.filter(e=>shapes[e.id]&&(zone.value===''||e.i===Number(zone.value))).length
  const paper=filter.querySelector('[value=periodical]')
  paper.hidden=!Object.keys(examples).length
  paper.textContent='旧报用例 '+entries.filter(e=>examples[e.id]&&(zone.value===''||e.i===Number(zone.value))).length
  $('meter').firstElementChild.style.width=100*(total-n)/Math.max(1,total)+'%'
  $('undo').disabled=!history.length
  zone.options[0].text='整版 · '+sections.length+' 框'
  sections.forEach((s,i)=>zone.options[i+1].text=(i+1)+'　'+s.label+'　'+left[i])
 }
 let previewBox
 function render(){
  if(!img.naturalWidth)return
  const w=rect.clientWidth,h=rect.clientHeight,dpr=Math.min(2,devicePixelRatio||1)
  canvas.width=w*dpr;canvas.height=h*dpr
  const g=canvas.getContext('2d')
  g.scale(dpr,dpr);g.translate(w/2,h/2);g.scale(scale,scale);g.translate(-center[0],-center[1])
  g.drawImage(img,0,0)
  const m=mini.getContext('2d'),ratio=mini.width/img.width
  m.drawImage(img,0,0,mini.width,mini.height)
  if(!active)return
  const [l,t,r,b]=previewBox||active.box
  g.fillStyle='rgba(0,177,224,.32)';g.fillRect(l,t,r-l,b-t)
  m.fillStyle='#009fc6';m.beginPath();m.arc((l+r)*ratio/2,(t+b)*ratio/2,5,0,7);m.fill()
 }
 function locate(e,ref){
  if(!e)return
  previewBox=ref?.box
  if(active!==e){
   items.querySelector('.active')?.classList.remove('active');active=e
   $('row'+e.id)?.classList.add('active')
  }
  const [l,t,r,b]=previewBox||e.box
  $('location').textContent=ref?.shape?'字形比对取样　'+sections[e.i].label:ref?'同版参照　'+sections[entries[ref.source].i].label:(e.i+1)+'　'+sections[e.i].label+' · 第 '+(e.line+1)+' 行'+(e.estimated?' · 估位':'')
  // Manual navigation lasts only while inspecting the paper.
  manual=false
  center[0]=(l+r)/2;center[1]=(t+b)/2
  const size=Math.min(rect.clientWidth*.26,rect.clientHeight*.32,128)
  scale=Math.min(7,Math.max(.025,size/Math.max(9,r-l,b-t)))
  cancelAnimationFrame(paintToken);paintToken=requestAnimationFrame(render)
 }
 function follow(){locate(active)}
 function zoom(f){manual=true;scale=Math.max(.025,Math.min(15,scale*f));render()}
 $('zoomIn').onclick=()=>zoom(1.4);$('zoomOut').onclick=()=>zoom(1/1.4)
 $('focus').onclick=follow
 $('fit').onclick=()=>{manual=true;center[0]=img.width/2;center[1]=img.height/2;scale=Math.min(rect.clientWidth/img.width,rect.clientHeight/img.height);render()}
 canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.12:1/1.12)}
 let pan
 canvas.onpointerdown=e=>{pan=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{if(!pan)return;manual=true;center[0]-=(e.clientX-pan[0])/scale;center[1]-=(e.clientY-pan[1])/scale;pan=[e.clientX,e.clientY];render()}
 canvas.onpointerup=canvas.onlostpointercapture=()=>pan=null
 mini.onclick=e=>{const r=mini.getBoundingClientRect();center[0]=(e.clientX-r.left)*img.width/r.width;center[1]=(e.clientY-r.top)*img.height/r.height;manual=true;render()}
 const resize=()=>active&&!manual?follow():render()
 if(window.ResizeObserver)new ResizeObserver(resize).observe(rect)
 else window.onresize=resize
 function context(e){
  const cells=sections[e.i].cells
  const info=document.createElement('small')
  info.textContent=sections[e.i].label+' · '+(e.line+1)+(e.estimated?' 估位':'')
  if(question(e)&&suggestions[e.id])info.textContent='上轮建议「'+suggestions[e.id]+'」 · '+info.textContent
  const hint=hints[e.id]
  if(hint){
   info.textContent='同版「'+hint.ch+'」 '+hint.similarity+'　·　'+info.textContent
   info.title='悬停看同版参照字'
   info.style.color='var(--blue)'
   info.onpointermove=ev=>{ev.stopPropagation();locate(e,hint)}
   info.onpointerleave=()=>locate(e)
  }
  const span=document.createElement('div');span.className='context';span.append(info)
  const mark=document.createElement('mark')
  mark.textContent=display(e)
  if(!mark.textContent)mark.textContent='∅'
  const text=(s,t)=>cells.slice(s,t).map((c,k)=>display(entries[e.id-e.j+s+k])).join('')
  span.append(text(Math.max(0,e.j-3),e.j),mark,text(e.j+1,e.j+5))
  const v=shapes[e.id]
  if(v){
   const note=document.createElement('small')
   note.textContent='晶报似「'+v.ch+'」 '+v.a.toFixed(2)+' / '+v.b.toFixed(2)
   note.title='与《晶报》字形的相似度 · 浏览器「'+e.a+'」'+v.a+'（'+v.na+' 枚） / 本机「'+e.b+'」'+v.b+'（'+v.nb+' 枚）。非置信度，仍请对照原图。'
   note.style.color='#006b7e'
   note.onpointermove=ev=>{ev.stopPropagation();locate(e,{shape:true,box:v.box})}
   note.onpointerleave=()=>locate(e)
   span.append(note)
  }
  const hit=examples[e.id]
  if(hit){
   const badge=document.createElement('small')
   badge.textContent='「'+hit.term+'」'+hit.label
   badge.style.color='#006b7e'
   badge.title='他版用例和出现次数，仅供参考。请对照原图。'
   span.append(badge)
  }
  return span
 }
 function thumb(e){
  const c=document.createElement('canvas');c.width=c.height=100
  const [l,t,r,b]=e.box,z=1.34*Math.max(r-l,b-t,8)
  const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,100,100)
  g.drawImage(img,(l+r-z)/2,(b+t-z)/2,z,z,0,0,100,100)
  return c
 }
 let clickTimer,delayed
 function flush(){if(delayed){clearTimeout(clickTimer);const f=delayed;delayed=null;f()}}
 function choose(e,text){
  const old=has(e)?choices[e.id]:undefined
  if(text===old)return
  history.push([e.id,old]);choices[e.id]=text;persist();count();update(e)
 }
 function update(e){
  const row=$('row'+e.id)
  if(!row)return
  row.classList.toggle('done',!open(e))
  if(row.querySelector('input'))return
  for(const btn of row.querySelectorAll('button[data-side]'))btn.classList.toggle('chosen',!open(e)&&value(e)===e[btn.dataset.side])
  const button=row.querySelector('.value'),hint=open(e)&&!question(e)&&proposal(e)
  button.textContent=open(e)?hint||(question(e)?'？':'改'):value(e)||'∅'
  button.title=hint?'校读建议 · 单击采用，双击修改':'编辑校定文字'
  button.style.color=hint||question(e)?'var(--blue)':''
  for(let i=Math.max(0,e.id-4);i<=Math.min(entries.length-1,e.id+3);i++){
   const target=$('row'+i)
   if(target&&entries[i].i===e.i)target.querySelector('.context').replaceWith(context(entries[i]))
  }
 }
 function edit(e,seed){
  if(editor)return
  if(delayed&&delayed.cell!==e)flush()
  clearTimeout(clickTimer);delayed=null
  locate(e)
  const row=$('row'+e.id),button=row?.querySelector('.value')
  if(!button)return
  const input=editor=document.createElement('input')
  input.setAttribute('aria-label','校定文字');input.value=seed??value(e)??(suggestions[e.id]||e.b||e.a);input.maxLength=160
  const initial=input.value
  button.replaceWith(input);input.focus();input.select()
  const close=save=>{
   if(editor!==input)return
   editor=null;input.replaceWith(button)
   if(save)choose(e,input.value.trim())
  }
  input.onkeydown=ev=>{
   if(ev.isComposing)return
   if(ev.key==='Escape'||ev.key==='Enter'){ev.preventDefault();ev.stopPropagation();close(ev.key==='Enter')}
  }
  input.onblur=()=>close(input.value!==initial)
 }
 function rowFor(e){
  const row=document.createElement('div');row.id='row'+e.id;row.className='row'
  row.append(thumb(e),context(e))
  row.onmouseenter=()=>locate(e)
  row.onpointermove=()=>{if(active!==e||manual)locate(e)}
  row.onclick=()=>locate(e)
  row.ondblclick=ev=>{ev.preventDefault();edit(e)}
  for(const side of ['a','b']){
   const btn=document.createElement('button')
   btn.textContent=e[side]||'缺';btn.dataset.side=side
   btn.disabled=!e.a&&!e.b
   btn.title=(side==='a'?'浏览器':'本机')+' · '+(e[side]?'单击采用，双击改字':'采用空缺，略去此位')
   const score=side==='a'?e.browserScore:e.localScore
   btn.title+=Number.isFinite(score)?' · 字分 '+score:' · 无逐字分数'
   if(Number.isFinite(score)){
    const note=document.createElement('small')
    note.textContent=String(Math.floor(score))
    note.className='score'
    btn.append(note)
   }
   if(!e[side])btn.className='empty'
   btn.onclick=ev=>{
    if(ev.detail>1)return
    flush();locate(e);delayed=()=>choose(e,e[side]);delayed.cell=e;clickTimer=setTimeout(flush,320)
   }
   btn.ondblclick=ev=>{ev.stopPropagation();edit(e,e[side])}
   row.append(btn)
  }
  const v=document.createElement('button');v.className='value';v.title='编辑校定文字';v.onclick=ev=>{
   if(!open(e)||question(e)||!proposal(e))return edit(e)
   if(ev.detail>1)return
   flush();locate(e);delayed=()=>choose(e,proposal(e));delayed.cell=e;clickTimer=setTimeout(flush,320)
  }
  row.append(v)
  return row
 }
 function more(){
  const end=Math.min(cursor+60,visible.length)
  for(;cursor<end;cursor++){const e=visible[cursor];items.append(rowFor(e));update(e)}
 }
 items.onscroll=()=>{if(items.scrollHeight-items.scrollTop-items.clientHeight<450)more()}
 function select(e){
  if(!e)return
  while(!$('row'+e.id)&&cursor<visible.length)more()
  locate(e);$('row'+e.id)?.scrollIntoView({block:'nearest'})
 }
 function list(){
  flush();count()
  visible=entries.filter(e=>(zone.value===''||e.i===Number(zone.value))&&({shape:!!shapes[e.id],periodical:!!examples[e.id],bank:!!hints[e.id],open:open(e),question:question(e),done:!open(e)&&(has(e)||Object.hasOwn(verified,e.id)),gap:!e.a||!e.b,diff:!e.same,same:e.same,all:true})[filter.value])
  items.replaceChildren();items.scrollTop=0;cursor=0;active=null;more()
  if(visible.length)select(visible[0])
  else{items.textContent='当前筛选下没有条目。';render()}
 }
 function advance(step=1,onlyOpen=false){
  flush()
  const pos=visible.indexOf(active)
  for(let i=1;i<=visible.length;i++){
   const e=visible[(pos+step*i+visible.length)%visible.length]
   if(!onlyOpen||open(e)){select(e);return}
  }
  if(onlyOpen){zone.value='';filter.value='open';list()}
 }
 $('defer').onclick=()=>{
  if(!active)return
  flush();choose(active,null);advance(1,true)
 }
 $('next').onclick=()=>advance(1,true)
 $('undo').onclick=()=>{
  flush()
  const h=history.pop();if(!h)return
  const [id,old]=h
  if(old===undefined)delete choices[id];else choices[id]=old
  count();persist();update(entries[id]);if(visible.includes(entries[id]))select(entries[id])
 }
 document.onkeydown=e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
   e.preventDefault();if(!e.repeat&&!e.isComposing)$('save').click();return
  }
  if(editor||e.isComposing||e.target.matches('select,input')||e.key==='Enter'&&e.target.matches('button'))return
  if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();$('undo').click();return}
  if(!active)return
  if(e.key==='?'||e.key==='？'){
   e.preventDefault();$('defer').click();return
  }
  if(['1','2','ArrowDown','ArrowUp','Enter'].includes(e.key))e.preventDefault()
  if(['1','2'].includes(e.key)&&(active.a||active.b)){flush();choose(active,e.key==='1'?active.a:active.b);advance(1,true)}
  else if(e.key==='Enter')edit(active)
  else if(e.key==='ArrowDown'||e.key==='ArrowUp')advance(e.key==='ArrowDown'?1:-1)
 }
 function download(str,suffix,type='text/plain'){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([str],{type:type+';charset=utf-8'}));a.download=name+suffix;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000)
 }
 $('save').onclick=()=>{
  editor?.blur();flush()
  if(!persist())return
  try{
   localStorage.setItem(key+'/cursor',JSON.stringify({id:active?.id,zone:zone.value,filter:filter.value}))
   status('已在此浏览器保存进度和位置。')
  }catch{status('已暂存校改，未能保存位置。')}
 }
 function resume(){
  let saved
  try{saved=JSON.parse(localStorage.getItem(key+'/cursor'))}catch{}
  if([...filter.options].some(o=>o.value===saved?.filter))filter.value=saved.filter
  if([...zone.options].some(o=>o.value===saved?.zone))zone.value=saved.zone
  list()
  if(visible.includes(entries[saved?.id]))select(entries[saved.id])
 }
 bindDownloads($('export'),()=>[
  {label:'校勘稿',format:'TXT',run:transcript},
  {label:'核对进度',format:'JSON',run(){
   flush();download(JSON.stringify({key,choices,sections,verified,suggestions,positions},null,2),'-进度.json','application/json')
  }},
  window.frameElement?.srcdoc&&{label:'离线核对页',format:'HTML',title:'另下载进度文件可携带本次校改',run:()=>download(window.frameElement.srcdoc,'-逐字核对.html','text/html')}
 ])
 function transcript(){
  flush()
  let prev=-1,line=-1,s=''
  for(const e of entries){
   if(prev!==e.i){s+='\n\n【'+sections[e.i].label+'】\n';prev=e.i}
   else if(line!==e.line)s+='\n'
   line=e.line
   s+=value(e)??(question(e)?'？':'〔'+(e.a||'缺')+'｜'+(e.b||'缺')+'〕')
  }
  download(s.trim()+'\n','-校稿.txt')
 }
 $('load').onclick=()=>$('file').click()
 $('file').onchange=async()=>{
  const f=$('file').files[0];if(!f)return
  try{
   const data=JSON.parse(await f.text())
   if(previous&&data.key===previous.key){
    data.choices=migrate(data.choices)
    delete data.verified
    data.key=key
   }
   if(data.key!==key||!valid(data.choices,true))throw Error()
   if(Object.keys(choices).length&&!confirm('用导入的进度替换当前校改？'))return
   importReview(data)
   if(data.verified&&Object.keys(data.verified).length){
    try{localStorage.setItem(reviewKey,JSON.stringify({verified,suggestions,positions}))}catch{
     status('复核层无法保存，下次请重新导入。')
    }
   }
   choices=data.choices;history=[];persist();count();list()
  }catch(e){status(e.message==='unmapped'?'旧稿有字位变动，未覆盖进度。请在旧页核对。':'请使用同一批识别结果的进度文件。')}
  finally{$('file').value=''}
 }
 zone.add(new Option('整版',''));sections.forEach((s,i)=>zone.add(new Option(s.label,i)))
 zone.onchange=filter.onchange=list
 if(Object.keys(suggestions).length)$('status').nextElementSibling.textContent='校定栏蓝字是校读建议。单击采用，双击修改。按 ? 存疑并跳过。双低分字以「？」占位，其余待核保留候选。'
 img.onload=()=>{refit();if(previous&&entries.some(question))filter.value='question';mini.height=Math.round(200*img.height/img.width);count();resume();status(migrationFailed?'旧稿有字位变动，未自动迁移，请保留旧稿。':'单击选字，双击修改。按 ? 暂留存疑，两边均低于 65 分才自动标「？」。')}
 img.src=photo
}
