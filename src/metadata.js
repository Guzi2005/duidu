import {bindDownloads} from './desk-files.mjs'
const $=id=>document.getElementById(id)
const localBooks=/*PRIVATE*/null
let data=[],list=[],current,idx=0,records={},timer,expanded=false,mode='width',scale=1,drag
const names={all:'全部书目',conflict:'著录冲突',proof:'有原页',proposal:'有建议值',core:'核心缺项',pending:'待核验',hold:'存疑',done:'已核完',edited:'有反馈'}
const hash=s=>{let h=0;for(const c of s)h=(h*31+c.codePointAt(0))|0;return h}
const key=localBooks?'duidu.feedback.20261220':'duidu/metadata/v1/'
const rec=x=>records[x.id]||{fields:{},comment:'',status:'pending'}
function decision(x,k){return rec(x).fields[k]||recommend(x,k)}
function keys(x){return fields.filter(k=>k==='题名'||x.current[k]||x.proposed[k]||rec(x).fields[k]||['责任者','出版社','出版时间','书号'].includes(k))}
function signature(x){return hash(JSON.stringify([x.current,x.proposed,x.text]))}
function start(rows,id){
 data=rows;records={}
 for(const x of rows){
  x.current.题名??=x.title
  x.core??=!x.current.责任者||!x.current.出版社||!x.current.出版时间
  x.signature=signature(x)
  try{const r=JSON.parse(localStorage.getItem(key+'/'+x.id));if(r&&r.signature===x.signature)records[x.id]=r
  else if(!r&&localBooks){const old=JSON.parse(localStorage.getItem(key)||'{}')[x.id];if(old)records[x.id]=old}}catch{}
 }
 $('start').hidden=true;document.querySelector('nav').hidden=false
 $('filter').value='all';$('search').value='';refresh(id)
}
function save(){
 const r=rec(current)
 r.signature=current.signature
 try{localStorage.setItem(key+'/'+current.id,JSON.stringify(r));$('saved').textContent='已暂存'}catch{$('saved').textContent='请导出备份'}
 progress()
}
function update(fn){const r=rec(current);r.status='pending';fn(r);r.updated=new Date().toISOString();records[current.id]=r;save()}
function show(i){
 clearTarget();idx=i;current=list[i];$('pos').textContent=(current?i+1:0)+' / '+list.length
 $('prev').disabled=!i;$('next').disabled=i>=list.length-1
 document.querySelector('main').hidden=!current
 for(const b of ['copy','export'])$(b).disabled=!current
 if(!current){progress();say('无匹配书目，请调整筛选');return}
 $('books').selectedIndex=i
 try{localStorage.setItem(key+'.last',current.id)}catch{}
 $('meta').textContent=current.id+'　·　'+current.status;$('title').textContent=current.title
 $('note').textContent=current.note;$('comment').value=rec(current).comment;$('details').scrollTop=0;$('saved').textContent=''
 $('images').replaceChildren(...current.proof.map((p,j)=>new Option(current.pageLabels?.[j]||'原图 '+(j+1),j)))
 $('images').hidden=current.proof.length<2
 $('tools').hidden=$('scan').hidden=!current.proof.length;$('blank').hidden=!!current.proof.length
 $('page').textContent=current.pdf?'PDF '+current.pdf:'原页'
 $('refs').replaceChildren();$('blank').replaceChildren()
 $('ocr').open=false;$('ocr').hidden=!current.proof.length||!current.text;$('draft').textContent=current.text||''
 if(current.proof.length){imagePage();$('refs').append('滚轮缩放 · 拖动平移　')}
 else{$('blank').style.whiteSpace='pre-wrap';$('blank').textContent=current.text||(current.sources.length?'打开公开书目比对':'未附原页。可在右侧补充著录，或暂存待查。')}
 for(let u of current.sources){let a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noreferrer';a.textContent=new URL(u).hostname+' ↗';$(current.proof.length?'refs':'blank').append(a)}
 draw();progress()
}
function draw(){
 const box=$('fields')
 box.innerHTML='<div class="field"><span>字段</span><span>已有著录</span><span>建议值</span><span>决定</span></div>'
 $('more').textContent=expanded?'收起空项':'全部字段'
 for(const k of expanded?fields:keys(current)){
  const old=current.current[k],v=current.proposed[k],f=decision(current,k)
  const row=document.createElement('div')
  row.className='field'+(old&&v&&old!==v?' diff':'')
  row.innerHTML='<span></span><span></span><span></span><select></select>'
  box.append(row)
  const [name,before,after,pick]=row.children
  name.textContent=k;before.textContent=old||'—';after.textContent=v||'—'
  pick.setAttribute('aria-label',k+'决定')
  for(const t of ['采纳','保留','改填','存疑'])if(v||t!=='采纳')pick.add(new Option(t,t))
  pick.value=f.action;pick.className=f.action==='存疑'?'hold':f.action==='采纳'?'accept':''
  const locateField=()=>{
   if(!current.proof.length)return
   const hit=locate(current,k)||(old&&locate(current,k,old))
   if(!hit){clearTarget();return}
   $('mark').hidden=true
   target=hit
   if($('images').selectedIndex!==hit.page){
    $('images').selectedIndex=hit.page
    img.src=current.proof[hit.page]
   }else if(img.complete)point(true)
  }
  row.onmouseenter=locateField
  row.onpointerdown=e=>{if(e.pointerType==='touch')locateField()}
  row.onfocusin=locateField
  row.ondblclick=e=>{
   if(e.target.closest('select,input'))return
   window.getSelection()?.removeAllRanges()
   const input=row.querySelector('input')
   if(input){input.select();return}
   editValue(e.target===before?old:v||old,e.target===before?before:after)
  }
  function editValue(initial,cell){
   let original=rec(current).fields[k],status=rec(current).status
   const input=document.createElement('input')
   input.value=initial||''
   input.placeholder='核定的'+k
   input.setAttribute('aria-label',k+'改填')
   const apply=()=>update(r=>r.fields[k]={action:'改填',value:input.value})
   input.oninput=apply
   input.onfocus=()=>{if(f.action==='改填'||rec(current).fields[k]?.action==='改填'){original=rec(current).fields[k];status=rec(current).status}}
   input.onkeydown=e=>{
    if(e.isComposing)return
    if(e.key==='Escape'){
     e.preventDefault()
     if(rec(current).fields[k]!==original)update(r=>{
      r.status=status
      if(original)r.fields[k]=original
      else delete r.fields[k]
     })
     draw()
    }
    if(e.key==='Enter'){e.preventDefault();if(input.value.trim())apply();input.blur()}
   }
   if(cell){
    cell.hidden=true
    input.style.gridColumn='auto'
    row.insertBefore(input,cell)
   }else row.insertBefore(input,pick.nextSibling)
   if(f.action!=='改填'){
    pick.value='改填';pick.className=''
    input.focus();input.select()
   }
   input.onblur=()=>{
    if(cell){
     cell.hidden=false
     input.style.gridColumn=''
     row.insertBefore(input,pick.nextSibling)
    }
    if(input.isConnected&&rec(current).fields[k]===original&&original?.action!=='改填'){
     pick.value=f.action;pick.className=f.action==='采纳'?'accept':f.action==='存疑'?'hold':''
     input.remove()
    }
   }
  }
  pick.onchange=()=>{
   const action=pick.value
   update(r=>r.fields[k]={action,value:action==='采纳'?v:action==='改填'?v||old||'':old||''})
   draw();if(action==='改填')box.querySelectorAll('.field')[rowIndex].querySelector('input').select()
  }
  const rowIndex=box.children.length-1
  if(f.action==='改填')editValue(f.value)
  const quote=current.quotes?.[k]
  if(quote||current.conflicts?.[k]||f.action==='存疑'){
   const note=document.createElement('small')
   note.textContent=[current.conflicts?.[k]?.join(' / '),quote,f.action==='存疑'&&f.reason!==current.note?f.reason:''].filter(Boolean).join('　')
   if(note.textContent)row.append(note)
  }
 }
}
$('more').onclick=()=>{expanded=!expanded;draw()}
$('comment').oninput=()=>update(r=>r.comment=$('comment').value)
$('hold').onclick=()=>{update(r=>r.status='hold');say('已暂存，可在存疑组继续核对')}
$('done').onclick=()=>{
 const choices=keys(current).map(k=>decision(current,k))
 if(choices.some(f=>f.action==='改填'&&!f.value.trim()))return say('改填内容为空，请补齐或选保留')
 const hold=choices.some(f=>f.action==='存疑'),id=list[idx+1]?.id
 update(r=>{r.status=hold?'hold':'done';for(const k of keys(current))r.fields[k]=decision(current,k)})
 if(id)refresh(id)
 else if(!match(current,$('filter').value))refresh()
 if(hold||!id)say(hold?'已保留存疑项，未替换原值':'已到本组末尾，可导出核验结果')
}
function say(s){$('msg').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('msg').textContent='',3200)}
function match(x,k){return ({all:true,conflict:x.status==='冲突',proof:x.proof.length,proposal:Object.keys(x.proposed).length,core:x.core,edited:!!records[x.id]})[k]??rec(x).status===k}
function progress(){let n=data.filter(x=>match(x,'done')).length;$('progress').textContent='已核 '+n+' / '+data.length+'　存疑 '+data.filter(x=>match(x,'hold')).length;
for(let o of $('filter').options)o.textContent=names[o.value]+' · '+data.filter(x=>match(x,o.value)).length;
if(current){$('state').textContent=names[rec(current).status];$('hold').className=rec(current).status==='hold'?'on':'';let o=$('books').selectedOptions[0];if(o&&o.value===current.id)o.textContent=caption(current)}}
function caption(x){return (rec(x).status==='done'?'✓ ':rec(x).status==='hold'?'? ':'')+x.title}
function refresh(id){let s=$('search').value.trim().toLowerCase().replaceAll('-','');list=data.filter(x=>match(x,$('filter').value)&&JSON.stringify([x.id,x.title,x.current,x.proposed]).toLowerCase().replaceAll('-','').includes(s));$('books').replaceChildren(...list.map(x=>new Option(caption(x),x.id)));show(Math.max(0,list.findIndex(x=>x.id===id)))}
$('next').onclick=()=>show(idx+1);$('prev').onclick=()=>show(idx-1);$('filter').onchange=()=>refresh();$('search').oninput=()=>refresh();$('books').onchange=()=>show($('books').selectedIndex)

const view=$('view'),img=$('scan')
let target
function clearTarget(){target=null;$('mark').hidden=true}
function point(center=false){
 if(!target||!img.naturalWidth||img.hidden)return
 const [l,t,r,b]=target.box
 const sx=img.offsetWidth/img.naturalWidth,sy=img.offsetHeight/img.naturalHeight
 const mark=$('mark')
 Object.assign(mark.style,{left:l*sx+'px',top:t*sy+'px',width:(r-l)*sx+'px',height:(b-t)*sy+'px'})
 mark.hidden=false
 if(center)view.scrollTo((l+r)*sx/2-view.clientWidth/2,(t+b)*sy/2-view.clientHeight/2)
}
function imagePage(){clearTarget();mode='width';img.src=current.proof[$('images').selectedIndex];view.scrollTo(0,0)}
function resize(){if(!img.naturalWidth||img.hidden)return;let w=view.clientWidth-18;if(mode==='fit')w=Math.min(w,(view.clientHeight-12)*img.naturalWidth/img.naturalHeight);if(mode)scale=w/img.naturalWidth;img.style.width=img.naturalWidth*scale+'px';$('zoom').textContent=Math.round(100*scale)+'%';point()}
function zoom(f,x=view.clientWidth/2,y=view.clientHeight/2){let a=img.getBoundingClientRect(),b=view.getBoundingClientRect(),u=(b.left+x-a.left)/a.width,v=(b.top+y-a.top)/a.height;mode='';scale=Math.max(.05,Math.min(6,scale*f));resize();view.scrollTo(u*img.offsetWidth-x,v*img.offsetHeight-y)}
$('images').onchange=imagePage;img.onload=()=>{resize();point(true)};$('plus').onclick=()=>zoom(1.25);$('minus').onclick=()=>zoom(.8);for(let k of ['width','fit'])$(k).onclick=()=>{mode=k;resize();view.scrollTo(0,0)}
view.onwheel=e=>{if(img.hidden||e.ctrlKey)return;e.preventDefault();let r=view.getBoundingClientRect();zoom(e.deltaY<0?1.15:1/1.15,e.clientX-r.left,e.clientY-r.top)}
view.onpointerdown=e=>{if(img.hidden||e.button)return;view.setPointerCapture(e.pointerId);drag=[e.clientX+view.scrollLeft,e.clientY+view.scrollTop]}
view.onpointermove=e=>{if(drag)view.scrollTo(drag[0]-e.clientX,drag[1]-e.clientY)};view.onlostpointercapture=()=>drag=null

function feedback(x){
 const fields=Object.fromEntries(keys(x).map(k=>[k,decision(x,k)]))
 const confirmed={...x.current}
 if(rec(x).status==='done')for(const [k,f] of Object.entries(fields))if(['采纳','改填'].includes(f.action))confirmed[k]=f.value
 return {id:x.id,title:x.title,current:x.current,proposed:x.proposed,quotes:x.quotes,sources:x.sources,pdf:x.pdf,note:x.note,...rec(x),fields,confirmed}
}
function download(type,entries){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,type,entries},null,2)],{type:'application/json'}))
 a.download='对读-'+type+'-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
bindDownloads($('export'),()=>[
 {label:'核验结果',format:'JSON',run:()=>download('核验',data.map(feedback))},
 {label:'给 AI 的本书资料',format:'JSON',title:'仅下载本书的文字和字段，不联网发送',run:downloadAI}
])
function downloadAI(){download('提取',[{...feedback(current),text:current.text||'',instructions:'仅依据 text 原文，按已有结构返回含 entries 的 JSON。保留 id、title、current。填写 proposed 与逐字段原文 quotes，缺项留空。区分译本、原作、整套与分卷、版次与印次。不要返回 fields、confirmed 或 status。允许字段 '+fields.join('、')}]);say('已导出本书文字与字段，未上传。可将 AI 返回的 JSON 导入核对。')}
$('copy').onclick=async()=>{const x=feedback(current),s=[x.title+'（'+x.id+'） '+names[x.status],...Object.entries(x.fields).filter(([k,f])=>f.action!=='保留'||current.proposed[k]).map(([k,f])=>k+'　'+f.action+' '+f.value),x.comment].join('\n');try{await navigator.clipboard.writeText(s);say('已复制本书反馈')}catch{prompt('复制这段反馈',s)}}
function ocrBook(id,title,text,proof=[],pageLabels=[]){
 const info=extract(text)
 return {id,title,current:{},text,proof,pageLabels,sources:[],pdf:'',...info,status:'识别稿',note:'已按原文预填。题名、卷次和印刷时间请对照原页。'}
}
async function fromShelf(id,index){
 const batch=await shelf('get',id)
 if(!batch?.length)throw Error('本机书架中未找到此文献')
 const pages=new URLSearchParams(location.search).get('pages')
 const indices=pages?[...new Set(pages.split(',').map(Number).map(n=>n-1))]:[index]
 if(indices.some(i=>!batch[i]))throw Error('书架页序超出范围')
 const selected=indices.map(i=>batch[i])
 const x=ocrBook(id+'-'+selected.map(p=>p.id).join('_'),selected[0].name,selected.map(corrected).join('\n'),selected.map(p=>URL.createObjectURL(p.image)),selected.map((p,j)=>'第 '+(p.page||indices[j]+1)+' 页'))
 x.current.题名=''
 x.lines=selected.map(p=>p.rows.map(r=>({text:r.text,box:r.box})))
 x.pdf=selected.every(p=>p.page)?selected.map(p=>p.page).join('、'):''
 if(batch.length>1){
 const button=document.createElement('button')
 button.textContent='选页'
 button.onclick=()=>{
 const s=prompt('输入本批中同一册的扉页、版权页序号（1 至 '+batch.length+'），用逗号分隔。切换后按新组合单独存稿。',indices.map(i=>i+1).join(','))
 if(!s)return
 const a=s.split(/[,，]/).map(Number)
 if(a.some(n=>!Number.isInteger(n)||!batch[n-1]))return say('页序超出范围')
 location.href='/metadata?pages='+a.join(',')+'#'+encodeURIComponent(id)
 }
 $('tools').prepend(button)
 }
 try{
  const last=JSON.parse(sessionStorage.getItem('duidu/import-v1'))?.rows.find(b=>b.id===x.id&&b.text===x.text)
  if(last)Object.assign(x,{proposed:last.proposed,quotes:last.quotes,review:last.review,note:last.note})
 }catch{}
 start([x])
}
function corrected(p){
 let text=p.proof||''
 try{
 const draft=JSON.parse(localStorage.getItem('duidu/2/'+p.key+'/'+hash(text)))
 for(const [at,value] of (draft?.edits||[]).sort((a,b)=>b[0]-a[0])){
  const row=p.rows.find(r=>r.at===at)
  if(row&&text.slice(at,at+row.text.length)===row.text)text=text.slice(0,at)+value+text.slice(at+row.text.length)
 }
 }catch{}
 return text
}
function remember(rows,id){
 if(!localBooks){
  try{
   const minimal=rows.map(({proof,pageLabels,lines,...rest})=>({...rest,proof:[]}))
   sessionStorage.setItem('duidu/import-v1',JSON.stringify({rows:minimal,id}))
  }catch{say('本批过大，离开前请导出核验文件')}
 }
 start(rows,id)
}
function readInput(s){
 if(!s.trim())throw Error('请先粘贴文字或选择文件')
 if(!/^[\s]*[\[{]/.test(s)){const x=ocrBook(crypto.randomUUID(),'粘贴的版权页',s);x.current.题名='';remember([x],x.id);return}
 const payload=JSON.parse(s),rows=parseRecords(payload)
 const existing=new Map(data.map(x=>[x.id,x]))
 const restore=payload.type==='核验'||payload.version===1&&!payload.type&&payload.entries.every(r=>r.fields&&r.status)
 const drafts=new Map()
 for(const [i,x] of rows.entries()){
  const old=existing.get(x.id)
  if(old){
   x.lines=old.lines;x.proof=old.proof;x.pdf=old.pdf;x.text=old.text||x.text;x.current=old.current;x.title=old.title
   if(!x.sources.length)x.sources=old.sources
   x.proposed={...old.proposed,...x.proposed}
   if(restore)Object.assign(x,old,{proposed:x.proposed})
   else{
    x.quotes={...old.quotes,...x.quotes}
    x.review=[...new Set([...(old.review||[]),...x.review])]
    x.conflicts=old.conflicts
    x.note=[old.note,x.note].filter(Boolean).join('　')
    x.verified=(old.verified||[]).filter(k=>old.proposed[k]===x.proposed[k])
   }
  }
  if(restore){
   const r=payload.entries[i]
   if(!['hold','pending','done'].includes(r.status)||typeof r.comment!=='string'||!r.fields||typeof r.fields!=='object'||Array.isArray(r.fields))throw Error('核验格式不符')
   const values={}
   for(const [k,f] of Object.entries(r.fields)){
    if(!fields.includes(k)||!['采纳','保留','改填','存疑'].includes(f.action)||typeof f.value!=='string'||f.action==='采纳'&&f.value!==x.proposed[k])throw Error('决定与建议不符，请检查 '+k)
    values[k]={action:f.action,value:f.action==='保留'?x.current[k]||'':f.value}
   }
   drafts.set(x.id,{status:r.status,comment:r.comment,fields:values})
  }
 }
 if(restore&&rows.some(x=>records[x.id]||localStorage.getItem(key+'/'+x.id))&&!confirm('同编号书目已有反馈，继续将替换这些草稿。建议先导出备份。'))return
 for(const x of rows){
  x.current.题名??=x.title
  existing.set(x.id,x)
  if(!restore&&records[x.id]){
   const r=records[x.id]
   const kept=Object.fromEntries(Object.entries(r.fields).filter(([k,f])=>f.action!=='采纳'||f.value===x.proposed[k]))
   localStorage.setItem(key+'/'+x.id,JSON.stringify({...r,status:'pending',fields:kept,signature:signature(x)}))
  }
  if(restore)localStorage.setItem(key+'/'+x.id,JSON.stringify({...drafts.get(x.id),signature:hash(JSON.stringify([x.current,x.proposed,x.text]))}))
 }
 remember([...existing.values()],rows[0].id)
}
function input(){ $('error').textContent='';$('input').showModal() }
$('open').onclick=$('paste').onclick=input
$('close').onclick=()=>$('input').close()
$('parse').onclick=()=>{try{readInput($('raw').value);$('input').close()}catch(e){$('error').textContent=e.message}}
$('json').onclick=$('upload').onclick=()=>$('file').click()
$('file').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;readInput(await f.text());$('input').close()}catch(e){if(!$('input').open)input();$('error').textContent=e.message}finally{e.target.value=''}}
for(const [k,v] of Object.entries(names))$('filter').add(new Option(v,k))
window.onresize=resize
for(const b of ['copy','export'])$(b).disabled=true
if(localBooks){
 let last;try{last=localStorage.getItem(key+'.last')}catch{}
 $('home').hidden=true;start(localBooks,last)
}else if(location.hash){
 fromShelf(decodeURIComponent(location.hash.slice(1)),Number(new URLSearchParams(location.search).get('i'))||0).catch(e=>say(e.message))
}else{
 try{
  const recent=JSON.parse(sessionStorage.getItem('duidu/import-v1'))
  if(recent){
   const resume=document.createElement('button')
   resume.textContent='继续本标签页上次导入（'+recent.rows.length+' 条）'
   resume.onclick=()=>start(recent.rows,recent.id)
   $('start').insertBefore(resume,$('shelf'))
  }
 }catch{}
 shelf('get').then(items=>{
 for(const x of items.filter(x=>x.engine!=='报刊').sort((a,b)=>b.time-a.time)){
 const b=document.createElement('button');b.textContent=x.name+'　'+x.count+' 页';b.onclick=()=>location.href='/metadata?i=0#'+encodeURIComponent(x.id);$('shelf').append(b)
 }
 if(!$('shelf').children.length)$('shelf').textContent='尚无文献，可先识别版权页或粘贴文字。'
 }).catch(()=>say('无法读取书架，可粘贴文字'))
}
