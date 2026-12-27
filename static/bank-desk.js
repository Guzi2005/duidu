import {scanPage,pageItems,analyze,stamp} from './bank-source.mjs'

const el=(tag,label,cls)=>{
 const n=document.createElement(tag)
 if(label!=null)n.textContent=label
 if(cls)n.className=cls
 return n
}
function button(label,fn){
 const b=el('button',label)
 b.type='button';b.onclick=fn
 return b
}
export function mountBank({get,edit,redraw,download,notice}){
 const open=document.getElementById('bankBtn'),dlg=el('dialog')
 dlg.id='typeBank';dlg.setAttribute('aria-label','同版集字')
 document.body.append(dlg)
 const summary=el('span','','bankSummary'),head=el('div',null,'bankHead'),tabs=el('div',null,'bankTabs')
 const list=el('div',null,'bankList'),context=el('canvas'),left=el('div',null,'bankPhoto')
 const foot=el('div',null,'bankFoot'),label=el('span'),main=el('div',null,'bankMain')
 const right=el('div',null,'bankRight'),info=el('small'),query=el('input')
 query.type='search';query.placeholder='查本版字样';query.setAttribute('aria-label',query.placeholder)
 left.append(context,label);right.append(tabs,list);main.append(left,right)
 const toggle=button('优样嵌字',()=>{
  enabled=!enabled
  try{localStorage.setItem(key,enabled?'1':'0')}catch{notice('本次切换仅在当前页面有效')}
  reflect();redraw()
 })
 const refresh=button('重新集字',()=>start(true))
 const save=button('导出字库',exportBank)
 head.append(el('strong','同版集字'),summary,button('关闭',()=>dlg.close()))
 foot.append(info,refresh,save,toggle)
 dlg.append(head,main,foot)
 let base,key,job=0,enabled=false,model,loading=false,focus,mode=0,changed=false,task
 function start(force=false){
  if(!loading)task=collect(force)
  return task
 }
 const choices=['纠错建议','优样嵌字','集字盘'].map((text,i)=>button(text,()=>{query.value='';mode=i;render()}))
 tabs.append(...choices,query)
 query.oninput=render
 function clear(){
  model=null;focus=null;list.replaceChildren();context.width=0;label.textContent=''
 }
 function reset(){
  const s=get()
  open.hidden=!s.base.press
  if(base===s.base)return
  job++;base=s.base;key=s.key+'/bank';task=null
  clear();loading=false;enabled=false;changed=false;query.value=''
  try{enabled=localStorage.getItem(key)==='1'}catch{}
  reflect()
 }
 function reflect(){
  const on=enabled&&!!model
  open.classList.toggle('on',on)
  open.textContent=loading?'集字中':on?'集字 ✓':'集字'
  toggle.disabled=!model||!model.donors.length||loading
  toggle.textContent=on?'停用优样嵌字':'启用优样嵌字'
  toggle.className=on?'on':'solid'
  toggle.setAttribute('aria-pressed',String(on))
  save.disabled=!model||loading||changed
  refresh.disabled=loading
  for(const b of [...choices,query])b.disabled=!model||loading
 }
 function show(e){
  if(!model||!e||!dlg.open)return
  focus=e
  const {img,items}=model,t=items[e.id],[l,y,r,b]=e.box
  const W=context.clientWidth,H=context.clientHeight
  if(!W||!H)return
  const z=Math.min(W/((r-l)*5),H/((b-y)*7),5)
  const x=Math.min(0,Math.max(W-img.width*z,W/2-(l+r)/2*z))
  const top=Math.min(0,Math.max(H-img.height*z,H/2-(y+b)/2*z))
  const d=devicePixelRatio||1;context.width=W*d;context.height=H*d
  const g=context.getContext('2d');g.scale(d,d)
  g.drawImage(img,x,top,img.width*z,img.height*z)
  g.fillStyle='rgba(0,178,215,.33)';g.fillRect(x+l*z,top+y*z,(r-l)*z,(b-y)*z)
  label.textContent='第 '+(t.line+1)+' 行　第 '+(t.j+1)+' 字　·　印迹质量 '+e.quality+' / 100'
 }
 new ResizeObserver(()=>show(focus)).observe(context)
 function valid(e){
  const {items,rows,values}=model,t=items[e.id]
  return rows[t.line].value===values[t.line]
 }
 function picture(e,raw=false){
  const t=model.items[e.id],c=el('canvas'),[x,y,r,b]=e.box
  c.width=82;c.height=82
  const g=c.getContext('2d'),z=78/Math.max(r-x,b-y),w=(r-x)*z,h=(b-y)*z
  if(raw)g.drawImage(model.img,x,y,r-x,b-y,41-w/2,41-h/2,w,h)
  else g.drawImage(tile(e),41-w/2,41-h/2,w,h)
  const btn=button('',()=>show(e))
  btn.append(c,el('small',t.ch+' · '+e.quality))
  btn.title='查看「'+t.ch+'」原位，印迹质量 '+e.quality
  btn.onmouseenter=btn.onfocus=()=>show(e)
  return btn
 }
 function amend(e,row,value){
  const t=model.items[e.id],r=model.rows[t.line]
  if(Array.from(value).length!==1||!value.trim()||Array.from(r.value)[t.j]!==t.ch)return
  edit(t,value)
  changed=true;reflect()
  row.replaceChildren(picture(e,true),el('span',t.ch+' → '+value+'　已校定，关闭后可撤销'))
  info.textContent='本行已更新。重新集字可刷新建议和嵌字。'
 }
 function entry(e){
  const t=model.items[e.id],row=el('div',null,'bankEntry'),r=model.rows[t.line]
  const donor=e.donor==null?null:model.out[e.donor]
  const match=e.match==null?null:model.out[e.match]
  const use=e.suggest?match:donor
  row.dataset.id=String(e.id)
  row.onmouseenter=()=>show(e)
  const text=el('div',null,'bankText'),chars=Array.from(r.value)
  text.append(chars.slice(Math.max(0,t.j-4),t.j).join(''),el('mark',chars[t.j]),chars.slice(t.j+1,t.j+5).join(''))
  text.append(el('small',e.suggest?'相似度 '+e.similarity.toFixed(3)+'　支持 '+e.support+' 枚':donor?'原印 '+e.quality+' → 优样 '+donor.quality:'第 '+(t.line+1)+' 行　质量 '+e.quality))
  row.append(picture(e,true),text)
  if(use)row.append(picture(use))
  const custom=button('改字',()=>input())
  function input(){
   if(row.querySelector('input'))return
   const box=el('input')
   box.value=t.ch;box.setAttribute('aria-label','修改本字')
   const cancel=()=>box.replaceWith(custom)
   box.onkeydown=ev=>{
    if(ev.isComposing)return
    if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();cancel()}
    if(ev.key==='Enter'){ev.preventDefault();box.blur()}
   }
   box.onblur=()=>{
    if(!box.isConnected)return
    const v=box.value.trim()
    if(Array.from(v).length!==1||v===t.ch)cancel()
    else amend(e,row,v)
   }
   custom.replaceWith(box);box.select()
  }
  row.ondblclick=event=>{if(!event.target.closest('input'))input()}
  if(e.suggest){
   const ch=model.items[match.id].ch
   const adopt=button('采用「'+ch+'」',()=>amend(e,row,ch))
   adopt.className='bankAdopt';row.append(adopt)
  }
  row.append(custom)
  return row
 }
 // Show every impression of a character together, ordered by print quality.
 function tray(series){
  const group=el('div',null,'bankSeries')
  const strip=el('div',null,'bankStrip'),detail=el('div')
  const first=model.items[series[0].id]
  strip.append(el('strong',first.ch),el('small',series.length+' 枚'))
  for(const e of series.sort((a,b)=>Number(b.endorsed)-Number(a.endorsed)||b.quality-a.quality)){
   const b=picture(e,true)
   if(!e.endorsed){
    b.querySelector('small').textContent='待证 · '+e.quality
    b.title+='，字码尚未得到同字印迹支持'
   }
   b.onclick=()=>{
    show(e)
    if(!valid(e))return
    if(detail.firstChild?.dataset.id===String(e.id))detail.replaceChildren()
    else detail.replaceChildren(entry(e))
   }
   strip.append(b)
  }
  group.append(strip,detail)
  return group
 }
 function render(){
  if(!model)return
  const q=query.value.trim(),{all,items,tips,donors}=model
  choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(!q&&mode===i)))
  const shown=(q?all.filter(e=>q.includes(items[e.id].ch)):[tips,donors,all][mode]).filter(e=>valid(e)&&(!e.suggest||valid(model.out[e.match]))&&(e.donor==null||valid(model.out[e.donor])))
  list.replaceChildren();list.scrollTop=0
  if(!shown.length){list.append(el('p',q?'未找到对应字样。':'没有符合条件的字位。'));return}
  const grouped=!!q||mode===2
  const series=new Map()
  if(grouped)for(const e of shown){
   const ch=items[e.id].ch
   if(!series.has(ch))series.set(ch,[])
   series.get(ch).push(e)
  }
  const output=grouped?[...series.values()].sort((a,b)=>b.length-a.length):shown
  let i=0
  const more=button('显示更多',append)
  function append(){
   more.remove()
   const end=Math.min(output.length,i+(grouped?24:80))
   while(i<end)list.append(grouped?tray(output[i++]):entry(output[i++]))
   if(i<output.length)list.append(more)
  }
  append();show(grouped?output[0][0]:shown[0])
 }
 async function collect(force=false){
  if(loading||!base.press)return
  const s=get()
  if(!s.columns.length||!base.rows.length){
   summary.textContent='请先在版面中框选并识别正文。';return
  }
  if(model&&!force&&!changed&&model.rows.every((r,i)=>r.value===model.values[i]&&model.checked[i]===[...r.checked].join(','))){
   reflect();show(focus);return
  }
  const token=++job
  loading=true;clear();reflect();redraw()
  summary.textContent='正在按字格采样、比对本版印迹…';info.textContent='处理在本机进行，可关闭窗口继续校读。'
  try{
   const img=new Image();img.src=base.url;await img.decode()
   if(job!==token)return
   const plans=s.plans()
   if(!plans?.size)throw Error('暂无适合的正文。请先识别中文报刊，再试集字。')
   const items=pageItems(base.rows,s.columns,plans)
   const rows=base.rows,values=rows.map(r=>r.value),checked=rows.map(r=>[...r.checked].join(','))
   const scan=scanPage(img,base.press)
   const out=await analyze(scan,items)
   if(job!==token)return
   if(rows.some((r,i)=>r.value!==values[i]||checked[i]!==[...r.checked].join(',')))throw Error('校勘稿有变化，请重新集字。')
   const all=out.filter(Boolean)
   if(!all.length)throw Error('未找到可用的汉字印迹。保留原图、标题和无可靠字框的行已略过。')
   const tips=all.filter(e=>e.suggest).sort((a,b)=>b.support-a.support||b.gap-a.gap)
   const donors=all.filter(e=>e.donor!=null).sort((a,b)=>out[b.donor].quality-b.quality-out[a.donor].quality+a.quality)
   const lookup=new Map()
   for(const e of donors){
    const t=items[e.id],row=rows[t.line]
    if(!lookup.has(row))lookup.set(row,new Map())
    lookup.get(row).set(t.j,e)
   }
   all.sort((a,b)=>items[a.id].ch.localeCompare(items[b.id].ch,'zh')||b.quality-a.quality)
   model={items,out,all,donors,tips,img,scan,lookup,rows,values,checked,tiles:new Map()}
   changed=false
   summary.textContent=all.length+' 枚　'+new Set(all.map(e=>items[e.id].ch)).size+' 字　·　'+tips.length+' 条建议　·　'+donors.length+' 处可借'
   info.textContent='悬停看原位，双击改字。质量分衡量墨迹，嵌字仅用于自动字体。'
   mode=tips.length?0:donors.length?1:2
   if(!donors.length)enabled=false
   query.value='';render()
  }catch(err){
   if(job===token){summary.textContent=err.message;info.textContent='';if(!dlg.open)notice(err.message)}
  }finally{if(job===token){loading=false;reflect();redraw()}}
 }
 open.onclick=()=>{dlg.showModal();start()}
 function tile(e){
  if(!model.tiles.has(e.id))model.tiles.set(e.id,stamp(model.scan,e))
  return model.tiles.get(e.id)
 }
 function renderStamp(row,j,ch,box,light){
  if(!enabled||!model)return ''
  const target=model.lookup.get(row.sourceRow||row)?.get(j)
  if(!target||!valid(target))return ''
  const donor=model.out[target.donor]
  if(!valid(donor)||model.items[donor.id].ch!==ch)return ''
  const [l,t,r,b]=box,canvas=tile(donor)
  donor.url??=canvas.toDataURL()
  return '<image class="glyph" aria-label="'+ch+'" data-stamp="'+donor.id+'" x="'+l+'" y="'+t+'" width="'+(r-l)+'" height="'+(b-t)+'" preserveAspectRatio="none" '+(light?'style="filter:invert(1)" ':'')+'href="'+donor.url+'"/>'
 }
 function paint(ctx,img){
  if(!model)return
  ctx.drawImage(tile(model.out[Number(img.dataset.stamp)]),...['x','y','width','height'].map(k=>Number(img.getAttribute(k))))
 }
 function exportBank(){
  if(!model||changed)return
  const {items,out}=model
  const entries=out.filter(Boolean).map(({id,box,quality,donor,match,similarity,gap,suggest,support})=>({
   ...items[id],id,box,quality,endorsed:out[id].endorsed,donor,match,similarity,gap,suggest,support,ink:tile(out[id]).toDataURL()
  }))
  download(new Blob([JSON.stringify({version:1,name:base.name,width:base.w,height:base.h,entries})],{type:'application/json'}),base.name+'-同版字库.json')
 }
 return {reset,restore:()=>{if(enabled)start()},ready:()=>enabled?task:null,renderStamp,paint}
}
