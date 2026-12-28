import {suggestCrop} from './auto-crop.mjs'
import {previewCrop} from './press-bank.mjs'
import {loadShapes,contrast} from './print-shape.mjs'
import {cropStore,editCrop} from './bank-crop.mjs'
import {cropEdges,cropKey,editPatch} from './crop-data.mjs'
import {loadCounts,evidence} from './periodical.mjs'
import {localPlans} from './inlay.mjs'
import {inlayDesk,exportDecisions} from './inlay-desk.js'
import {reviewBank} from './bank-review.mjs'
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
 const repair=button('修字框',()=>fix(focus))
 repair.className='bankCrop';repair.hidden=true
 repair.title='调整取样范围或擦除邻字 · R'
 left.append(context,label,repair)
 let crops
 function fix(e,queue=[]){
  if(loading||!model||!e)return
  if(changed||!valid(e)){info.textContent='校勘稿已改，请先重新集字。';return}
  const previous=mode,q=query.value,scroll=list.scrollTop,current=base
  async function refreshCrops(last){
   if(base!==current)return
   await start(true)
   if(!model||base!==current)return
   mode=previous;query.value=q;render()
   list.scrollTop=scroll
   show(model.out[last.id])
  }
  let dirty=false
  function openCrop(sample,i){
   if(base!==current)return
   const next=queue[i+1]
   editCrop({model,e:sample,press:base.press,store:crops,next:!!next,finish:(why)=>{
    if(why==='apply'||why==='next'){
     dirty=true
     lastBatch?.delete(cropKey(model.items[sample.id]))
    }
    if(why==='next'||why==='skip')openCrop(next,i+1)
    else if(dirty)refreshCrops(sample)
   }})
  }
  openCrop(e,queue.indexOf(e))
 }
 dlg.addEventListener('keydown',ev=>{
  if(repair.hidden||ev.target.tagName==='SELECT'||ev.target.tagName==='INPUT'||ev.ctrlKey||ev.altKey||ev.metaKey)return
  if(ev.key.toLowerCase()==='r'){ev.preventDefault();ev.stopPropagation();fix(focus)}
 })
 right.append(tabs,list);main.append(left,right)
 const toggle=button('优样嵌字',()=>{
  enabled=!enabled
  saveMode()
  reflect();redraw()
 })
 const refresh=button('重新集字',()=>start(true))
 const save=button('下载字库',exportBank)
 head.append(el('strong','同版集字'),summary,button('关闭',()=>dlg.close()))
 const select=el('label',null,'fuseCheck'),check=el('input')
 check.type='checkbox'
 select.append(check,'仅用已核，自动择样')
 foot.append(info,select,refresh,save,toggle)
 function saveMode(){
  try{localStorage.setItem(key,enabled?(fusion?'2':'1'):'0')}catch{notice('本次切换仅在当前页面有效')}
 }
 check.onchange=()=>{
  fusion=check.checked
  if(enabled)saveMode()
  reflect();redraw()
 }
 dlg.append(head,main,foot)
 let fusion=false,base,key,job=0,enabled=false,model,loading=false,focus,mode=0,changed=false,task
 function start(force=false){
  if(!loading)task=collect(force)
  return task
 }
 const choices=['纠错建议','优样嵌字','集字盘','同字融合','修框','原位嵌字'].map((text,i)=>button(text,()=>{query.value='';mode=i;render()}))
 tabs.append(...choices,query)
 query.oninput=render
 function clear(){
  repair.hidden=true;lastView=null;model=null;focus=null;list.replaceChildren();context.width=0;label.textContent=''
 }
 function reset(){
  const s=get()
  open.hidden=!s.base.press
  if(base===s.base)return
  lastBatch=null;onlyPlans=false
  job++;base=s.base;key=s.key+'/bank';crops=cropStore(key);task=null
  clear();loading=false;enabled=false;changed=false;query.value=''
  fusion=false
  try{const mode=localStorage.getItem(key);fusion=mode==='2';enabled=fusion||mode==='1'}catch{}
  reflect()
 }
 function reflect(){
  const on=enabled&&!!model
  open.classList.toggle('on',on)
  open.textContent=loading?'集字中':on?'集字 ✓':'集字'
  check.checked=fusion;check.disabled=loading||!model
  const inlay=mode===5
  const view=inlay&&model?.replay||model
  const local=inlay&&view&&!model.whole
  const waiting=local&&!view.review.repairs.results
  if(model)summary.textContent=inlay?'原位嵌字　·　'+(local?(view.review.repairs.baseline?'旧版同号':'局部修补'):'整字替换')+'　·　已核 '+view.review.approved.size+' 枚':model.summary
  const {fused,single,original}=waiting?{}:view?.review.count(local?localPlans(view):undefined)||{}
  select.hidden=toggle.hidden=inlay
  save.textContent=inlay?'下载决定':'下载字库'
  const stats=(local?'多枚修补 ':'融合 ')+fused+' · 单枚 '+single+' · 原印 '+original
  if(waiting)info.textContent='计算中…'
  else if(view&&inlay&&!changed)info.textContent=stats+'　悬停原印可对照，下载原位稿不会改写扫描图。'
  else if(model&&mode===3&&!changed)info.textContent='已核自动择样　'+stats
  else if(model&&mode===4&&!changed)info.textContent='右键任意字样或按 R 修框，保存后按新范围重新比对。'
  else if(model&&!changed)info.textContent=fusion?'已核自动择样　'+stats:'悬停定位，双击改字。单枚模式允许未核候选。'
  toggle.disabled=!model||loading||(!on&&(!model.donors.length||fusion&&!(fused+single)))
  toggle.textContent=(on?'停用':'启用')+(fusion?'已核嵌字':'优样嵌字')
  toggle.className=on?'on':'solid'
  toggle.setAttribute('aria-pressed',String(on))
  save.disabled=!model||loading||changed||!!waiting
  refresh.disabled=loading
  for(const b of [...choices,query])b.disabled=!model||loading
 }
 let lastView
 function show(e,preview=false,view=model,plan=null){
  if(!model||!e||!dlg.open)return
  focus=e;lastView=[e,preview,view,plan];repair.hidden=view!==model
  const {img,items}=view,t=items[e.id],[l,y,r,b]=preview?e.plan.box:e.box
  const W=context.clientWidth,H=context.clientHeight
  if(!W||!H)return
  const z=Math.min(W/((r-l)*5),H/((b-y)*7),5)
  const x=Math.min(0,Math.max(W-img.width*z,W/2-(l+r)/2*z))
  const top=Math.min(0,Math.max(H-img.height*z,H/2-(y+b)/2*z))
  const d=devicePixelRatio||1;context.width=W*d;context.height=H*d
  const g=context.getContext('2d');g.scale(d,d)
  g.drawImage(img,x,top,img.width*z,img.height*z)
  if(plan?.pixels){
   const patch=el('canvas')
   patch.width=r-l;patch.height=b-y
   patch.getContext('2d').putImageData(plan.pixels,0,0)
   g.drawImage(patch,x+l*z,top+y*z,(r-l)*z,(b-y)*z)
  }
  g.fillStyle='rgba(0,178,215,.25)';g.fillRect(x+l*z,top+y*z,(r-l)*z,(b-y)*z)
  if(mode===5){
   label.textContent=t.ch+'　№ '+e.id+'　'+(plan?({original:'保留原印',single:model.whole?'单枚嵌回':'单枚修补',fused:model.whole?'融合嵌回':'多枚修补'})[plan.mode]:'原印')+'　'+l+'，'+y
   return
  }
  label.textContent='第 '+(t.line+1)+' 行　第 '+(t.j+1)+' 字　·　'+(preview?'建议框 '+e.plan.quality:'印迹质量 '+e.quality)+' / 100'+(e.crop?' · 手修':'')
 }
 new ResizeObserver(()=>{if(lastView)show(...lastView)}).observe(context)
 function valid(e){
  const {items,rows,values}=model,t=items[e.id]
  return rows[t.line].value===values[t.line]
 }
 function picture(e,raw=false){
  const t=model.items[e.id],c=el('canvas'),[x,y,r,b]=e.box
  c.width=82;c.height=82
  const g=c.getContext('2d'),z=78/Math.max(r-x,b-y),w=(r-x)*z,h=(b-y)*z
  if(raw&&!e.crop)g.drawImage(model.img,x,y,r-x,b-y,41-w/2,41-h/2,w,h)
  else g.drawImage(tile(e),41-w/2,41-h/2,w,h)
  const btn=button('',()=>show(e))
  btn.append(c,el('small',t.ch+' · '+e.quality))
  btn.title='查看「'+t.ch+'」原位，印迹质量 '+e.quality
  btn.title+=' · 右键或按 R 修框'
  btn.oncontextmenu=ev=>{ev.preventDefault();fix(e)}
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
 function entry(e,cross){
  const t=model.items[e.id],row=el('div',null,'bankEntry'),r=model.rows[t.line]
  const donor=e.donor==null?null:model.out[e.donor]
  const ref=cross?.view||model
  const match=e.match==null?null:ref.out[e.match]
  const use=e.suggest?match:donor
  row.dataset.id=String(e.id)
  row.onmouseenter=()=>show(e)
  const text=el('div',null,'bankText'),chars=Array.from(r.value)
  text.append(chars.slice(Math.max(0,t.j-4),t.j).join(''),el('mark',chars[t.j]),chars.slice(t.j+1,t.j+5).join(''))
  text.append(el('small',e.suggest?'相似度 '+e.similarity.toFixed(3)+'　支持 '+e.support+' 枚':donor?'原印 '+e.quality+' → 优样 '+donor.quality:'第 '+(t.line+1)+' 行　质量 '+e.quality))
  if(cross)text.append(el('small','大字 № '+match.id+' · 与次选差 '+cross.large.gap.toFixed(2),'bankExample'))
  if(!cross&&e.suggest&&model.counts){
   const ex=evidence(model.counts,chars[t.j-1],chars[t.j+1],t.ch,model.items[match.id].ch)
   if(ex){
    const note=el('small','旧报「'+ex.term+'」'+ex.label,'bankExample')
    note.title='其他版次的用例计数，仅供参考 · ECPO《晶报》与 Cécile Armand《申报》 · CC BY 4.0'
    text.append(note)
   }
  }
  if(e.visual){
   const v=e.visual,note=el('small','晶报似「'+v.ch+'」 '+v.a+' / '+v.b,'bankExample')
   note.title='原字 / 建议字与《晶报》字形的相似度，仅供参考 · K. Henke、M. Arnold，平均字形 · CC BY-SA 4.0'
   text.append(note)
  }
  row.append(picture(e,true),text)
  if(cross){
   const thumb=button('',()=>show(match,false,ref)),canvas=el('canvas')
   const [x,y,r,b]=match.box
   canvas.width=82;canvas.height=82
   const z=78/Math.max(r-x,b-y),w=(r-x)*z,h=(b-y)*z
   canvas.getContext('2d').drawImage(ref.img,x,y,r-x,b-y,41-w/2,41-h/2,w,h)
   thumb.append(canvas,el('small','大字 · '+cross.large.ch))
   thumb.onmouseenter=thumb.onfocus=()=>show(match,false,ref)
   thumb.onmouseleave=()=>show(e)
   row.append(thumb)
  }else if(use)row.append(picture(use))
  const custom=button('改字',()=>input())
  function input(){
   if(row.querySelector('input'))return
   const box=el('input')
   box.value=t.ch;box.setAttribute('aria-label','修改本字')
   const cancel=()=>{box.onblur=null;box.replaceWith(custom)}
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
   const ch=ref.items[match.id].ch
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
 function fusionGroup(g){
  const {items,out,review}=model
  const area=el('section',null,'fuseSeries')
  area.dataset.ch=g.ch
  function draw(){
   const head=el('div',null,'fuseHead'),strip=el('div',null,'bankStrip fuseStrip'),views=el('div',null,'fuseViews')
   const ids=[...g.ids].sort((a,b)=>out[b].quality-out[a].quality)
   const pending=ids.filter(id=>review.status(id)==='pending')
   const ok=button(pending.length?'核准余下 '+pending.length+' 枚':'撤回本组核准',()=>{
    if(pending.length)mark(pending,1)
    else mark(ids.filter(id=>review.approved.has(id)),0)
   })
   function mark(ids,v){
    if(changed){info.textContent='校勘稿已改，请先重新集字。';return}
    review.set(ids,v)
    if(!enabled&&v===1)fusion=true
    const scroll=list.scrollTop
    draw();reflect();if(enabled)redraw()
    list.scrollTop=scroll
   }
   head.append(el('strong',g.ch),el('small',g.targets.length+' 处可借 · '+ids.length+' 枚原印'),ok)
   for(const id of ids){
    const e=out[id],b=picture(e,true),state=review.status(id)
    const word=state==='confirmed'?'已核':state==='excluded'?'排除':'待核'
    b.querySelector('small').textContent=word+' '+e.quality
    b.dataset.state=state;b.dataset.sample=id
    b.title='「'+g.ch+'」'+word+' · 单击'+(state==='pending'?'排除':state==='excluded'?'核准':'撤回')
    b.setAttribute('aria-label',b.title)
    b.onclick=()=>mark([id],state==='pending'?-1:state==='excluded'?1:0)
    strip.append(b)
   }
   const ready=g.targets.filter(e=>review.usable(e,true))
   const results=ready.filter(e=>review.merged(e))
   const rows=ready.length?[...results,...ready.filter(e=>!review.merged(e))]:g.targets
   let index=0
   function showRow(){
    const e=rows[index],merge=review.merged(e)
    views.replaceChildren()
    const slot=(id,title)=>{
     const b=picture(out[id],true)
     b.querySelector('small').textContent=title
     return b
    }
    views.append(slot(e.id,'原位'),slot(e.donor,'单枚'))
    if(merge){
     const frame=el('div',null,'fuseTile')
     frame.append(merge.canvas,el('small',merge.sources.length+' 枚融合'))
     views.append(frame)
     for(const id of merge.sources.slice(1))views.append(slot(id,'参照'))
     const single=review.singleOnly.has(e.id)
     const pick=button(single?'恢复自动择样':'此处保留单枚',()=>{
      review.preferSingle(e.id);showRow();reflect()
      if(enabled&&fusion)redraw()
     })
     pick.className='fusePick';pick.setAttribute('aria-pressed',String(single))
     views.append(pick)
    }else views.append(el('small',ready.length?'独立参照不足或分歧大，自动评估单枚。':'请先核准原位和供字。'))
    if(rows.length>1)views.append(button((index+1)+' / '+rows.length+'　›',()=>{index=(index+1)%rows.length;showRow()}))
   }
   showRow()
   area.replaceChildren(head,strip,views)
  }
  draw()
  return area
 }
 let onlyPlans=false,lastBatch=null
 async function applyPlans(entries,undo=false){
  if(loading||!model||!entries.length)return
  if(changed||entries.some(e=>!valid(e))){info.textContent='校勘稿已变，请重新集字。';return}
  const current=base,q=query.value,scroll=list.scrollTop
  const updates=entries.map(e=>[model.items[e.id],undo?null:{auto:e.box,box:e.plan.box,removed:[]}])
  try{crops.setMany(updates)}
  catch{info.textContent='浏览器未保存，请检查本地存储空间。';return}
  lastBatch=undo?null:new Set(updates.map(([t])=>cropKey(t)))
  await start(true)
  if(!model||base!==current)return
  mode=4;query.value=q;render()
  list.scrollTop=scroll
  info.textContent=(undo?'撤回':'已采用')+entries.length+' 枚。只调整取样，字样仍需核准。'
 }
 function cropList(q){
  list.replaceChildren();list.scrollTop=0
  const all=model.all.filter(e=>!q||q.includes(model.items[e.id].ch))
  const plans=all.filter(e=>e.plan)
  const bar=el('div',null,'cropBar'),picked=new Set()
  const batch=lastBatch?model.all.filter(e=>e.crop&&lastBatch.has(cropKey(model.items[e.id]))):[]
  const flip=button(onlyPlans?'全部 '+all.length:'仅看建议 '+plans.length,()=>{onlyPlans=!onlyPlans;cropList(q)})
  const apply=button('采用所选',()=>applyPlans([...picked]))
  apply.className='solid';apply.disabled=true
  bar.append(flip,apply)
  if(batch.length)bar.append(button('撤回上批 '+batch.length,()=>applyPlans(batch,true)))
  bar.append(el('small','已修 '+all.filter(e=>e.crop).length+' 枚'))
  const data=onlyPlans?plans:all
  const gain=e=>e.plan?e.plan.quality-e.quality:-100
  data.sort((a,b)=>gain(b)-gain(a)||Number(!!b.crop)-Number(!!a.crop)||b.edge.score-a.edge.score)
  list.append(bar,el('p',!data.length?'暂无对应字样。':plans.length?'左为原样，右为建议。勾选后统一采用，点图可逐枚微调。':'按触边程度排序，点图可连续修框。'))
  const strip=el('div',null,'bankStrip cropGrid')
  let i=0
  const more=button('显示更多',append)
  function append(){
   more.remove()
   const end=Math.min(i+90,data.length)
   while(i<end){
    const e=data[i++],b=picture(e,!e.plan)
    b.dataset.crop=e.id;b.onclick=()=>fix(e,data)
    b.title='修字框 · '+b.title
    const ch=model.items[e.id].ch
    if(e.plan){
     const unit=el('div',null,'cropPair'),cb=el('input'),pair=el('span')
     cb.type='checkbox';cb.setAttribute('aria-label','采用「'+ch+'」建议框')
     cb.onchange=()=>{
      if(cb.checked)picked.add(e)
      else picked.delete(e)
      apply.disabled=!picked.size
      apply.textContent='采用所选'+(picked.size?' '+picked.size:'')
     }
     const patch=editPatch(model.raw,e.plan.box,[],model.scan.width)
     const after=stamp(model.scan,previewCrop(patch))
     after.onmouseenter=()=>show(e,true)
     after.onmouseleave=()=>show(e)
     pair.append(b.querySelector('canvas'),'→',after)
     b.replaceChildren(pair,el('small',ch+' · '+e.plan.reason+' '+e.quality+' → '+e.plan.quality))
     unit.onmouseenter=()=>show(e)
     cb.onfocus=()=>show(e,true)
     unit.append(cb,b);strip.append(unit)
    }else{
     b.querySelector('small').textContent=ch+' · '+(e.crop?'手修':e.edge.label||'未触边')
     strip.append(b)
    }
   }
   if(i<data.length)list.append(more)
  }
  list.append(strip);append();show(data[0])
 }
 function render(){
  if(!model)return
  reflect()
  const q=query.value.trim(),{all,items,tips,donors}=model
  choices.forEach((b,i)=>b.setAttribute('aria-pressed',String((!q||mode>=3)&&mode===i)))
  if(mode===5){
   context.width=0;repair.hidden=true;lastView=null;label.textContent=''
   if(model.all.length)show(model.all[0])
   if(changed){list.replaceChildren(el('p','校勘稿已改，请先重新集字。'));return}
   const snapshot=model
   inlayDesk({model,base,q,list,el,button,show,download,
    hintEntry:(h,view)=>entry({...model.out[h.id],suggest:true,match:h.large.id,similarity:h.large.score,support:h.corroborated?2:1},{...h,view}),
    current:()=>snapshot===model&&!changed&&mode===5,
    refresh:reset=>{if(reset)query.value='';render();if(enabled&&fusion)redraw()},
    goReview:()=>choices[3].click()})
   return
  }
  if(mode===4){cropList(q);return}
  if(mode===3){
   list.replaceChildren();list.scrollTop=0
   const groups=model.review.order.filter(g=>!q||q.includes(g.ch))
   if(changed){list.append(el('p','校勘稿已改，请先重新集字。'));return}
   if(!groups.length){list.append(el('p','没有可借的同字印迹。'));return}
   list.append(el('p','逐枚看原图，先点错字或串字排除，再核准余下字样。每处用 3 至 7 枚同字融合，原位不参与。点击已排除的字可单独核准。'))
   for(const g of groups)list.append(fusionGroup(g))
   show(groups[0].targets[0]);return
  }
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
   crops.restore(items,img,base.press)
   const words=/chi/.test(base.press.lang)?loadCounts():null
   const rows=base.rows,values=rows.map(r=>r.value),checked=rows.map(r=>[...r.checked].join(','))
   const scan=scanPage(img,base.press)
   const [out,counts,index]=await Promise.all([analyze(scan,items,true),words,words?loadShapes():null])
   if(job!==token)return
   if(rows.some((r,i)=>r.value!==values[i]||checked[i]!==[...r.checked].join(',')))throw Error('校勘稿有变化，请重新集字。')
   const all=out.filter(Boolean)
   if(!all.length)throw Error('未找到可用的汉字印迹。保留原图、标题和无可靠字框的行已略过。')
   const raw={...scanPage(img,base.press,true),left:0,top:0}
   for(const e of all){
    e.edge=cropEdges(raw,e)
    e.plan=suggestCrop(raw,e,items[e.id].box)
    if(e.suggest&&e.match!=null){
     const [l,t,r,b]=e.box,ref=e.crop?{gray:e.crop.gray,width:r-l,height:b-t}:scan
     e.visual=contrast(ref,e.crop?undefined:e.box,items[e.id].ch,items[e.match].ch,index)
    }
   }
   const tips=all.filter(e=>e.suggest).sort((a,b)=>b.support-a.support||b.gap-a.gap)
   const donors=all.filter(e=>e.donor!=null).sort((a,b)=>out[b.donor].quality-b.quality-out[a.donor].quality+a.quality)
   const lookup=new Map()
   for(const e of donors){
    const t=items[e.id],row=rows[t.line]
    if(!lookup.has(row))lookup.set(row,new Map())
    lookup.get(row).set(t.j,e)
   }
   all.sort((a,b)=>items[a.id].ch.localeCompare(items[b.id].ch,'zh')||b.quality-a.quality)
   model={press:base.press,items,out,counts,raw,all,donors,tips,img,scan,lookup,rows,values,checked,tiles:new Map()}
   model.review=reviewBank(model,key,notice)
   changed=false
   model.summary=all.length+' 枚　'+new Set(all.map(e=>items[e.id].ch)).size+' 字　·　'+tips.length+' 条建议　·　'+donors.length+' 处可借'
   info.textContent=''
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
  if(!valid(donor)||model.items[donor.id].ch!==ch||!model.review.usable(target,fusion))return ''
  const pick=fusion&&model.review.plans().get(target.id)
  const merge=pick?.mode==='fused'&&model.review.merged(target)
  const sample=pick?.mode==='original'?target:donor
  if(merge&&!merge.sources.every(id=>valid(model.out[id])))return ''
  const [l,t,r,b]=box,canvas=merge?merge.canvas:tile(sample)
  const src=merge||sample
  src.url??=canvas.toDataURL()
  return '<image class="glyph" aria-label="'+ch+'" data-stamp="'+sample.id+'"'+(merge?' data-fused="'+target.id+'"':'')+' x="'+l+'" y="'+t+'" width="'+(r-l)+'" height="'+(b-t)+'" preserveAspectRatio="none" '+(light?'style="filter:invert(1)" ':'')+'href="'+src.url+'"/>'
 }
 function paint(ctx,img){
  if(!model)return
  const fused=img.dataset.fused
  const canvas=fused==null?tile(model.out[Number(img.dataset.stamp)]):model.review.merged(model.out[Number(fused)]).canvas
  ctx.drawImage(canvas,...['x','y','width','height'].map(k=>Number(img.getAttribute(k))))
 }
 function exportBank(){
  if(!model||changed)return
  if(mode===5){
   const report=exportDecisions(model)
   download(new Blob([JSON.stringify(report)],{type:'application/json'}),base.name+'-嵌字决定.json')
   return
  }
  const {items,out,review}=model
  function result(e){
   if(e.donor==null)return
   const m=review.merged(e)
   if(m)return {sources:m.sources,fits:m.fits,ink:m.canvas.toDataURL()}
  }
  function reference({crop,...t}){
   return crop?{...t,crop:{auto:crop.auto,removed:crop.removed}}:t
  }
  const entries=out.filter(Boolean).map(({id,box,quality,donor,match,similarity,gap,suggest,support})=>({
   ...reference(items[id]),id,box,quality,cropSuggestion:out[id].plan||undefined,visualHint:out[id].visual,review:review.status(id),singleOnly:review.singleOnly.has(id),keep:review.keep.has(id),decision:review.plans().get(id)?.mode,fusion:result(out[id]),endorsed:out[id].endorsed,donor,match,similarity,gap,suggest,support,ink:tile(out[id]).toDataURL()
  }))
  download(new Blob([JSON.stringify({version:3,mode:enabled?(fusion?'verified':'single'):'off',name:base.name,width:base.w,height:base.h,entries})],{type:'application/json'}),base.name+'-同版字库.json')
 }
 return {reset,restore:()=>{if(enabled)start()},ready:()=>enabled?task:null,renderStamp,paint}
}
