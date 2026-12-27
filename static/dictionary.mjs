// A term is the original spelling, not the preferred label of its authority.
const keyName='duidu/dictionary-v1'
const wikiOrigin='https://ww-wiki.fluorescentmice.fun/'
const positive=['确认','订正']
const actions=[...positive,'摘录','跳过','驳回','审定','退回','移除','关联']
const clean=s=>s.trim().toLowerCase()
const valid=(s,n)=>typeof s==='string'&&s.length<=n
export function parseWordbook(raw){
 const data=JSON.parse(raw)
 if(!Array.isArray(data)||!data.every(e=>e&&actions.includes(e.action)&&valid(e.uid,80)&&
    valid(e.form,160)&&e.form.trim()&&valid(e.authority,512)&&valid(e.page,1024)&&
    valid(e.label,1024)&&valid(e.seen,160)&&valid(e.context,512)&&
    Number.isSafeInteger(e.line)&&e.line>=0&&Number.isSafeInteger(e.offset)&&e.offset>=0&&Number.isSafeInteger(e.time)))
  throw Error('词典格式不符合要求')
 return data
}
export function mergeEvents(a,b){
 return [...new Map([...b,...a].map(e=>[e.uid,e])).values()].sort((a,b)=>a.time-b.time)
}
export function wordbook(log){
 const entries=new Map()
 for(const e of log){
  if(e.action==='移除'){entries.delete(e.form);continue}
  if(!entries.has(e.form)&&!positive.includes(e.action)&&e.action!=='摘录')continue
  const term=entries.get(e.form)||{form:e.form,authority:'',approved:false,uses:new Map(),sources:new Map(),errors:new Set()}
  const location=JSON.stringify([e.page,e.line,e.offset])
  if(e.action==='摘录'){
   term.sources.set(location,e)
   if(!term.authority)term.authority=e.authority
  }
  if(positive.includes(e.action)){
   term.uses.set(location,e)
   if(e.seen!==e.form)term.errors.add(e.seen)
   if(!term.authority)term.authority=e.authority
  }
  if(e.action==='驳回'){
   term.uses.delete(location)
   term.errors=new Set([...term.uses.values()].filter(v=>v.seen!==e.form).map(v=>v.seen))
  }
  if(e.action==='关联')term.authority=e.authority
  if(e.action==='审定'&&term.uses.size>=3)term.approved=true
  if(e.action==='退回'||term.uses.size<3)term.approved=false
  term.state=term.approved?'已审定':term.uses.size>=3?'待审定':'临时'
  entries.set(e.form,term)
 }
 return entries
}
export function searchWiki(rows,query){
 const q=clean(query)
 if(!q)return []
 const hits=[]
 for(const row of rows){
  const names=[row.name,...row.aliases,row.id].map(clean)
  const rank=names.indexOf(q)
  if(rank<0&&!names.some(a=>a.includes(q)))continue
  hits.push([rank===0?0:rank>0?1:2,row])
 }
 return hits.sort((a,b)=>a[0]-b[0]).map(h=>h[1])
}
export function wordHits(rows,terms){
 const hits=[]
 for(const term of terms){
  for(const spelling of new Set([term.form,...term.errors])){
   if(!spelling)continue
   rows.forEach(({value},line)=>{
    for(let i=value.indexOf(spelling);i>=0;i=value.indexOf(spelling,i+spelling.length))
     hits.push({line,offset:i,seen:spelling,term})
   })
  }
 }
 return hits.sort((a,b)=>a.line-b.line||a.offset-b.offset||b.seen.length-a.seen.length)
}
// Optional, and only after a user confirms a changed character in the editor.
export function rememberCorrection({row,line,at,original,page,label}){
 if(localStorage.getItem(keyName+'/learn')!=='yes'||original<0)return
 const seen=Array.from(row.text)[original],chars=Array.from(row.value),form=chars[at]
 if(!seen?.trim()||!form?.trim()||seen===form||form==='□')return
 const log=parseWordbook(localStorage.getItem(keyName)||'[]')
 const term=wordbook(log).get(form)
 const offset=chars.slice(0,at).join('').length
 const location=JSON.stringify([page,line,offset])
 if(term?.uses.has(location))return
 const event={uid:crypto.randomUUID(),time:Date.now(),page,label:label.slice(0,1024),line,offset,seen,form,
  authority:term?.authority||'',action:'订正',context:chars.slice(Math.max(0,at-12),at+13).join('')}
 const data=JSON.stringify([...log,event])
 parseWordbook(data)
 localStorage.setItem(keyName,data)
 if(term?.uses.size===2)return '「'+form+'」已确认 3 处，可在词典中审定。'
}
let cachedIndex
export function savedWords(seeds=[]){
 const excerpts=parseWordbook(JSON.stringify(seeds)).filter(e=>e.action==='摘录')
 return mergeEvents(parseWordbook(localStorage.getItem(keyName)||'[]'),excerpts)
}
export async function openWordbook({rows,index,at,pageKey,title,field,apply,source,image,bounds,seeds=[]}){
 const wiki=source||(cachedIndex??=await fetch('./wiki-terms.json').then(r=>{if(!r.ok)throw Error('规范词表加载失败');return r.json()}))
 if(document.getElementById('wordDesk'))return
 const byId=new Map(wiki.rows.map(t=>[t.id,t]))
 const dialog=document.createElement('dialog')
 dialog.id='wordDesk'
 dialog.innerHTML=`
 <style>
 #wordDesk{width:min(860px,96vw);background:var(--paper,#f9f7ef);max-height:90dvh;overflow:auto;font:16px/1.6 var(--serif)}
 #wordDesk .wdFlex{display:flex;align-items:center;flex-wrap:wrap;gap:5px 10px}
 #wordDesk .wdFlex b{margin-right:auto}
 #wordDesk .wdBody{padding:16px 22px;display:grid;gap:12px}
 #wordDesk .wdCols{display:grid;grid-template-columns:1fr 1fr;gap:20px}
 #wordDesk .wdCols>div{min-width:0}
 #wordDesk input:not([type=file],[type=checkbox]){font:18px var(--serif);color:inherit;width:100%;background:none;border:0;border-bottom:1px solid var(--rule);border-radius:0;padding:6px 0}
 #wordDesk input:focus{outline:0;border-color:var(--ink)}
 #wordDesk input::selection{background:#e4be81;color:#111}
 #wordDesk :is(small,label){color:var(--gray);font-size:14px}
 #wordDesk .wdList{overflow:auto;max-height:170px;overflow-wrap:anywhere}
 #wordDesk .wdList>div{border-bottom:1px solid var(--rule);padding:4px 0}
 #wordDesk button{font:inherit;padding:3px 5px}
 #wordDesk :is(a,button[data-on]){color:var(--inkAccent,#8b431d);text-decoration:none}
 #wordDesk button[data-on]{font-weight:bold}
 #wordDesk button:hover{color:var(--paper,#fff)}
 #wordDesk button:disabled{opacity:.4}
 #wordDesk .wdSection{border-top:1px solid var(--rule);padding-top:10px}
 #wordDesk .wdAct{background:var(--ink);color:var(--paper,#fff);padding:5px 12px}
 #wordDesk [hidden]{display:none!important}
 @media(max-width:630px){#wordDesk .wdCols{display:block}#wordDesk .wdBody{padding:12px}}
 </style>
 <div class="row"><h3 style="margin-right:auto">校勘词典</h3><button id="wdExport" title="下载校勘词典 JSON">下载</button><button id="wdImport">合并词典</button><input id="wdFile" type="file" accept=".json" hidden><button id="wdClose">关闭</button></div>
 <div class="wdBody">
  <div><div class="wdFlex"><b id="wdLine"></b><button id="wdPrev">上一行</button><button id="wdNext">下一行</button></div>
   <input readonly id="wdClip" aria-label="在行内选取原书用词">
   <div class="wdFlex" style="margin-top:8px"><canvas id="wdSample" hidden style="max-width:100%"></canvas><small id="wdRange">在上方拖选一处原文。确认仅作用于此处。</small></div></div>
  <div class="wdCols"><div>
   <label>原书写法<input id="wdForm" maxlength="160" placeholder="保留原字，误识处可改正"></label>
   <div class="wdFlex" style="margin:10px 0"><button id="wdConfirm" class="wdAct">确认并收词</button><button id="wdSkip">跳过</button><button id="wdReject">驳回</button></div>
   <div id="wdRef" class="wdFlex"></div><small id="wdStatus" role="status"></small>
  </div><div>
   <label>W&amp;W Wiki 规范词条<input id="wdQuery" placeholder="检索规范名、异名或编号"></label>
   <div class="wdList" id="wdMatches"></div>
  </div></div>
  <div class="wdSection"><div class="wdFlex"><b id="wdCount">本页复现</b><small>点击定位，校改须逐处确认</small></div><div id="wdHits" class="wdList wdFlex"></div></div>
  <div class="wdSection"><div class="wdFlex"><b id="wdTotal"></b><small>不同位置确认 3 次后待审定</small></div>
   <input id="wdFilter" placeholder="筛选词典 · 原书写法、误识、规范名或审定状态">
   <div id="wdTerms" class="wdList"></div></div>
  <label><input id="wdLearn" type="checkbox"> 回车确认单字订正时，自动记入临时词典</label>
  <details><summary>校勘记录</summary><div id="wdLog" class="wdList"></div></details>
  <small id="wdInfo"></small>
 </div>`
 const el=id=>dialog.querySelector('#wd'+id)
 const button=(parent,text,action)=>{
  const b=document.createElement('button')
  b.textContent=text;b.onclick=action;parent.append(b);return b
 }
 function node(parent,text='',tag='div'){
  const n=document.createElement(tag)
  n.textContent=text;parent.append(n);return n
 }
 function link(parent,t){
  if(!t?.href.startsWith('#/'))return
  const a=node(parent,t.name+' ↗','a')
  a.href=wikiOrigin+t.href;a.target='_blank';a.rel='noopener noreferrer';a.title=t.id
 }
 // Editorial excerpts can suggest terms, but never count as confirmations.
 const read=()=>savedWords(seeds)
 let log=read(),terms=wordbook(log),line=Math.max(0,index),offset=0,seen='',authority=''
 const clip=el('Clip'),form=el('Form'),query=el('Query'),status=el('Status')
 const current=()=>rows[line]?.value||''
 function write(items){
  try{
   const latest=mergeEvents(read(),items)
   const data=JSON.stringify(latest)
   parseWordbook(data)
   localStorage.setItem(keyName,data)
   log=latest;terms=wordbook(log)
   return true
  }catch{status.textContent='未保存，请检查词典格式或浏览器空间。';return false}
 }
 function record(action,word=form.value.trim(),id=authority){
  if(!word||!seen&&['确认','订正','跳过','驳回'].includes(action))return false
  return write([{action,uid:crypto.randomUUID(),page:pageKey,label:title.slice(0,1024),line,offset,
   seen,form:word,authority:id,time:Date.now(),context:current().slice(Math.max(0,offset-12),offset+seen.length+12)}])
 }
 function matches(){
  const list=el('Matches')
  list.replaceChildren()
  const hits=searchWiki(wiki.rows,query.value)
  for(const t of hits.slice(0,40)){
   const row=node(list);row.className='wdFlex'
   const b=button(row,t.name,()=>{authority=t.id;matches()})
   if(authority===t.id)b.dataset.on=''
   const names=[...t.aliases].sort((a,b)=>Number(clean(b)===clean(query.value))-Number(clean(a)===clean(query.value)))
   node(row,[t.kind,...names.slice(0,3)].join(' · '),'small')
   link(row,t);if(row.lastChild.tagName==='A'){row.lastChild.textContent='查看 ↗';row.lastChild.setAttribute('aria-label','查看 '+t.name)}
  }
  if(!hits.length)list.textContent='可先收词，稍后关联规范词。'
  const ref=el('Ref');ref.replaceChildren()
  if(authority){
   node(ref,'已选规范名','small');link(ref,byId.get(authority))
   if(!byId.has(authority))node(ref,authority+'（本版未列）','small')
   button(ref,'取消关联',()=>{authority='';matches()})
  }
  const existing=terms.get(form.value.trim())
  if(existing&&existing.authority!==authority)button(ref,'更新词条关联',()=>{
   if(record('关联')){status.textContent='已更新本机关联';render()}
  })
 }
 function setForm(){
  const w=form.value.trim()
  query.value=w;authority=terms.get(w)?.authority||''
  el('Confirm').disabled=!w||!seen
  el('Confirm').textContent=w===seen?'确认并收词':'订正此处并收词'
  el('Skip').disabled=el('Reject').disabled=!w||!seen
  status.textContent=''
  matches()
 }
 function sample(){
  const canvas=el('Sample')
  canvas.hidden=true
  if(!image?.naturalWidth||!seen||!rows[line])return
  const start=Array.from(current().slice(0,offset)).length
  const boxes=bounds(rows[line]).slice(start,start+Array.from(seen).length)
  if(!boxes.length)return
  const x=Math.min(...boxes.map(b=>b[0])),y=Math.min(...boxes.map(b=>b[1]))
  const w=Math.max(...boxes.map(b=>b[2]))-x,h=Math.max(...boxes.map(b=>b[3]))-y
  if(!w||!h)return
  const scale=Math.min(2,480/w,138/h)
  canvas.width=(w*scale+12)*2;canvas.height=(h*scale+12)*2
  canvas.style.width=canvas.width/2+'px'
  const ctx=canvas.getContext('2d')
  ctx.drawImage(image,x-6/scale,y-6/scale,w+12/scale,h+12/scale,0,0,canvas.width,canvas.height)
  canvas.hidden=false
 }
 function locate(i,start=0,spelling='',word=spelling){
  line=i;offset=start;seen=spelling
  const text=current()
  clip.value=text;clip.setSelectionRange(start,start+spelling.length)
  el('Line').textContent='第 '+(line+1)+' 行 / '+rows.length+'　·　拖选原文'
  el('Range').textContent=seen?'已选「'+seen+'」 · 第 '+(Array.from(text.slice(0,offset)).length+1)+' 字起':'请先在上方拖选词语。'
  el('Prev').disabled=!line;el('Next').disabled=line>=rows.length-1
  form.value=word;setForm();sample()
 }
 function selectRange(){
  const value=clip.value.slice(clip.selectionStart,clip.selectionEnd)
  if(value.trim()&&value.length<=160)locate(line,clip.selectionStart,value)
  else locate(line)
 }
 clip.onpointerup=()=>setTimeout(selectRange,0)
 clip.onkeyup=selectRange
 el('Prev').onclick=()=>locate(line-1);el('Next').onclick=()=>locate(line+1)
 form.oninput=setForm;query.oninput=matches
 function render(){
  const hits=wordHits(rows,terms.values()),list=el('Hits')
  list.replaceChildren()
  el('Count').textContent='本页复现 · '+hits.length
  for(const hit of hits){
   const {line:i,offset:start,seen:s,term:t}=hit
   const b=button(list,(i+1)+'　'+s+(t.form===s?'':' → '+t.form),()=>locate(i,start,s,t.form))
   b.title=t.state+' · '+currentContext(i,start,s)
   if(t.approved)b.dataset.on=''
  }
  const book=el('Terms'),q=clean(el('Filter').value)
  book.replaceChildren()
  el('Total').textContent='本机词典 · '+terms.size
  const ranked=[...terms.values()].sort((a,b)=>Number(b.state==='待审定')-Number(a.state==='待审定'))
  for(const t of ranked){
   const ref=byId.get(t.authority)
   if(!clean([t.form,...t.errors,t.state,ref?.name,t.authority].join(' ')).includes(q))continue
   const row=node(book);row.className='wdFlex'
   button(row,t.form,()=>{form.value=t.form;setForm()})
   node(row,t.state+' · '+t.uses.size+' 处'+(t.sources.size?' · 摘录 '+t.sources.size:''),'small')
   link(row,ref)
   if(t.errors.size)node(row,'误识 '+[...t.errors].join('、'),'small')
   function action(label){
    if(record(label,t.form,t.authority)){render();matches();status.textContent='已'+label+'「'+t.form+'」'}
   }
   if(t.approved)button(row,'退回',()=>action('退回'))
   else if(t.uses.size>=3)button(row,'审定',()=>action('审定')).dataset.on=''
   button(row,'用例',()=>{
    if(row.querySelector('div')){row.querySelector('div').remove();return}
    const box=node(row);box.style.width='100%'
    for(const e of t.sources.values())node(box,'摘录 · '+e.label+' · 行 '+(e.line+1)+'　'+e.context)
    for(const e of t.uses.values())node(box,e.label+' · 行 '+(e.line+1)+'　'+e.context)
   })
   button(row,'移除',()=>{if(confirm('从本机词典移除「'+t.form+'」？保留校勘记录。'))action('移除')})
  }
  const history=el('Log');history.replaceChildren()
  for(const e of log.slice(-150).reverse())
   node(history,new Date(e.time).toLocaleDateString()+'　'+e.label+' · 行 '+(e.line+1)+'　'+e.action+'　'+(e.action==='订正'?e.seen+' → ':'')+e.form)
 }
 const currentContext=(i,n,s)=>rows[i].value.slice(Math.max(0,n-8),n+s.length+8)
 el('Filter').oninput=render
 el('Confirm').onclick=()=>{
  const w=form.value.trim(),ref=terms.get(w)?.authority
  if(ref&&ref!==authority){status.textContent='请先更新或恢复已有的词条关联。';return}
  const text=current(),fix=seen!==w
  if(!seen||!w||text.slice(offset,offset+seen.length)!==seen)return
  if(!record(fix?'订正':'确认'))return
  apply(line,Array.from(text.slice(0,offset)).length,fix?text.slice(0,offset)+w+text.slice(offset+seen.length):null)
  locate(line,offset,w);render()
  const t=terms.get(w)
  status.textContent=(fix?'已订正此处 · ':'')+t.state+' · 已确认 '+t.uses.size+' 处'
 }
 for(const [id,label] of [['Skip','跳过'],['Reject','驳回']]){
  el(id).onclick=()=>{if(record(label)){render();status.textContent='已'+label+'，未改正文。'}}
 }
 el('Export').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(read(),null,2)],{type:'application/json'}))
  a.download='对读校勘词典.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 el('Import').onclick=()=>el('File').click()
 el('File').onchange=async e=>{
  try{
   const [file]=e.target.files
   if(file&&write(parseWordbook(await file.text()))){render();setForm();status.textContent='词典已合并'}
  }catch{status.textContent='未能读取词典，请检查导出的 JSON。'}
  e.target.value=''
 }
 el('Info').textContent='本机保存，下载含书名与用例。规范名仅供关联，不替换原文。W&W Wiki · '+wiki.rows.length+' 条 · '+wiki.version
 el('Learn').checked=localStorage.getItem(keyName+'/learn')==='yes'
 el('Learn').onchange=e=>localStorage.setItem(keyName+'/learn',e.target.checked?'yes':'no')
 el('Close').onclick=()=>dialog.close()
 dialog.onclose=()=>dialog.remove()
 document.body.append(dialog)
 const start=field.selectionStart,end=field.selectionEnd,selected=field.value.slice(start,end)
 const pos=Array.from(current()).slice(0,Math.max(0,at)).join('').length
 function found(h){return h.line===line&&h.offset<=pos&&pos<h.offset+h.seen.length}
 const known=wordHits([{value:current()}],terms.values()).map(h=>({...h,line})).find(found)
 if(selected.trim()&&selected.length<=160&&Array.from(selected).length>1)locate(line,start,selected)
 else if(known)locate(line,known.offset,known.seen,known.term.form)
 else{
  let best=''
  for(const row of wiki.rows)for(const s of [row.name,...row.aliases]){
   if(s.length<=best.length||s.length<2||s.length>160)continue
   const i=current().lastIndexOf(s,pos)
   if(i>=0&&pos<i+s.length)best=s
  }
  locate(line,best?current().lastIndexOf(best,pos):pos,best||Array.from(current())[Math.max(0,at)]||'')
 }
 render();dialog.showModal()
}
