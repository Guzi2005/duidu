// This function is also embedded in portable double-reader HTML.
export function bindDownloads(trigger,choices){
 trigger.setAttribute('aria-haspopup','dialog')
 trigger.setAttribute('aria-expanded','false')
 trigger.onclick=()=>{
  const panel=document.createElement('dialog')
  panel.setAttribute('aria-label','下载')
  panel.className='duiduDownloads'
  panel.innerHTML='<style>dialog.duiduDownloads{position:fixed;inset:auto;margin:0;width:min(266px,calc(100vw - 16px));max-width:none;max-height:calc(100dvh - 16px);overflow:auto;border:1px solid var(--rule,#bbb);padding:5px;box-sizing:border-box;background:var(--paper,#fff);color:inherit;font:inherit;box-shadow:0 5px 18px #0002}dialog.duiduDownloads::backdrop{background:transparent}dialog.duiduDownloads button{display:flex;align-items:center;justify-content:space-between;width:100%;font:inherit;color:inherit;border:0;border-radius:0;background:none;cursor:pointer;text-align:left;gap:12px;padding:9px 12px}dialog.duiduDownloads button:hover:not(:disabled),dialog.duiduDownloads button:focus-visible{background:#8882}dialog.duiduDownloads button:focus-visible{outline:1px solid;outline-offset:-1px}dialog.duiduDownloads small{color:inherit;opacity:.68;font:12px/1.5 system-ui;white-space:nowrap}dialog.duiduDownloads button:disabled{opacity:.45;cursor:default}dialog.duiduDownloads button.separate{border-top:1px solid var(--rule,#ccc)}</style>'
  for(const {label,format,run,disabled,separate,title} of choices().filter(Boolean)){
   const b=document.createElement('button'),tag=document.createElement('small')
   b.type='button';b.textContent=label;tag.textContent=format;b.append(tag)
   if(title)b.title=title
   if(separate)b.className='separate'
   b.disabled=!!disabled
   b.onclick=()=>{panel.close();run()}
   panel.append(b)
  }
  const place=()=>{
   const box=trigger.getBoundingClientRect()
   panel.style.left=Math.max(8,Math.min(innerWidth-8,box.right)-panel.offsetWidth)+'px'
   const y=box.bottom+5+panel.offsetHeight<=innerHeight-8?box.bottom+5:Math.min(box.top-5,innerHeight-8)-panel.offsetHeight
   panel.style.top=Math.max(8,y)+'px'
  }
  panel.onclose=()=>{
   trigger.setAttribute('aria-expanded','false')
   window.removeEventListener('resize',place);panel.remove()
  }
  panel.onclick=e=>{
   const b=panel.getBoundingClientRect()
   if(e.target===panel&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))panel.close()
  }
  panel.onkeydown=e=>{
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){panel.close();return}
   e.stopPropagation()
   if(!['ArrowDown','ArrowUp'].includes(e.key))return
   e.preventDefault()
   const buttons=[...panel.querySelectorAll('button:enabled')]
   buttons[(buttons.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus()
  }
  document.body.append(panel);trigger.setAttribute('aria-expanded','true')
  panel.showModal();place();window.addEventListener('resize',place)
 }
}

export function downloadText(name,content,type='text/plain'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}

// Keep draft keys and the last file version compatible with older readers.
// Only an explicit save moves the resume point.
export function deskProgress({book,batch,storeKey,status,notify,storage}){
 const key='duidu/resume/1/'+book
 const db=()=>storage??localStorage
 let last
 try{last=JSON.parse(db().getItem(key))}catch{}
 function read(){
  const p=batch[last?.index]
  if(!p||last.key!==storeKey(p)||!Number.isInteger(last.index))return null
  const r=p.rows[last.row]
  const char=Number.isInteger(last.char)&&last.char>=0&&last.char<Array.from(r?.value??'').length?last.char:-1
  return {index:last.index,row:r&&Number.isInteger(last.row)?last.row:-1,char}
 }
 function persist(index,position){
  const p=batch[index],id=storeKey(p)
  try{
   const edits=p.rows.map(r=>[r.at,r.value,[...r.checked]])
   db().setItem(id,JSON.stringify({edits,saved:p.saved}))
  }catch{
   status.textContent='暂存失败'
   notify('无法保存进度，请用「下载」备份校勘稿。')
   return false
  }
  if(position){
   const r=position.row
   const marker={key:id,index,row:p.rows.indexOf(r?.sourceRow??r),char:position.char}
   try{db().setItem(key,JSON.stringify(marker));last=marker}
   catch{
    status.textContent='仅暂存校改'
    notify('校改已暂存，未能保存阅读位置。')
    return false
   }
   status.textContent='进度已保存'
   notify('已在此浏览器保存进度 · 第 '+(index+1)+' 页')
  }else status.textContent='已自动暂存'
  return true
 }
 return {read,persist}
}
