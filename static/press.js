import {openCards} from './ad-desk.js'
import './vendor/polygon.js'
import {hierarchy,nestNew,moveRegion,reparent,ungroup,groupFor,splitRegion,partitionRows,cutRegions,removableHints,groupAt} from './region-tree.mjs'
import {imagePoint} from './glyph-geometry.mjs'
import {pickSticker,stickers} from './stickers.js'
import {pressJobs,coarseJobs} from './sh11-review.mjs'
import {areas,inkWindow,erase,stencil} from './restore.mjs'
import {openStudio} from './studio.js'
import {combine,containsCentre} from './selection.mjs'
import {paperLayout,outlinePath} from './paper-layout.mjs'
import {protectedRects,maskKey} from './ocr-mask.mjs'
import {readLocal} from './ovis.js'
import {fontSelect} from './match.js'
import {upright,corners} from './deskew.mjs'
import {roles,kinds,makeRow,inside,clampBox,parseRegions,annotations} from './regions.mjs'
import {blocks} from './news.mjs'
import {cut,detect,recognize,maskedColumn} from './press-ocr.js'
const $=id=>document.getElementById(id)
export function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
export function columns(p){return p.press?.regions.filter(a=>a.kind==='column')||[]}
export function arrange(p){
 if(!p.press)return
 const order=columns(p),protectedBoxes=p.press.regions.filter(a=>!['column','frame','group'].includes(a.kind))
 let next=p.proof.length+1
 const base=p.rows.filter(t=>!order.some(a=>(a.rows.length||a.mask)&&containsCentre(a,t.box)))
 const result=[]
 for(const [regionIndex,a] of order.entries()){
  const list=a.rows.length?a.rows.map(r=>{const row={...r,at:next,regionIndex,preserve:!!a.preserve,regionFont:a.regionFont};next+=r.text.length+1;return row}):base.filter(t=>containsCentre(a,t.box)&&!result.includes(t))
  const vertical=a.dir!=='h'
  if(!a.turn&&!list.some(r=>r.typeBlock!=null))list.sort((r,s)=>vertical?(a.dir==='v'?-1:1)*(r.box[0]-s.box[0])||r.box[1]-s.box[1]:r.box[1]-s.box[1]||r.box[0]-s.box[0])
  if(!a.rows.length)for(const r of list){r.regionIndex=regionIndex;r.preserve=!!a.preserve;r.regionFont=a.regionFont}
  result.push(...list)
 }
 const active=[...result,...base.filter(t=>!result.includes(t))]
 p.rows=active.filter(t=>t.preserve||!(t.cells?.length?t.cells:[t.box]).every(box=>protectedBoxes.some(a=>containsCentre(a,box))))
}
export function pageLayer(p,photo,canvas,forward,prepareType){
 if(!p.press){canvas.width=1;canvas.hidden=true;return}
 canvas.hidden=false
 if(!photo.complete||!photo.naturalWidth)return
 canvas.width=p.w;canvas.height=p.h
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),paths=areas(p.press,forward)
 ctx.drawImage(photo,0,0)
 const type=prepareType?.(ctx)
 if(p.press.keep){
  const mask=inkWindow(p.w,p.h,paths,p.rows,type)
  erase(canvas,mask)
  mask.width=0
 }else{
  ctx.globalCompositeOperation='destination-out'
  ctx.drawImage(stencil(p.w,p.h,{...paths,include:[]}),0,0)
  ctx.globalCompositeOperation='destination-over';ctx.fillStyle='white';ctx.fillRect(0,0,p.w,p.h)
  ctx.globalCompositeOperation='source-over'
 }
}
export function mountPress({getPage,save}){
 const dlg=$('pressEdit'),canvas=$('pressCanvas'),g=canvas.getContext('2d'),scroll=$('pressScroll')
 let p,img,regions,selected,kind,scale,drag,busy,past,future
 let action='',preview=false,nodes=[]
 const folded=new Set(),narrow=matchMedia('(max-width:980px)')
 function treeVisible(open){
  $('layoutTree').hidden=!open
  $('treeToggle').setAttribute('aria-expanded',String(open))
  if(dlg.open&&!narrow.matches)zoom()
 }
 $('treeToggle').onclick=()=>treeVisible($('layoutTree').hidden)
 $('treeClose').onclick=()=>treeVisible(false)
 narrow.onchange=()=>{if(dlg.open)treeVisible(!narrow.matches)}
 function labelFor(r){
  if(r.kind==='column')return (roles[r.role]||'正文')+(r.label?' · '+r.label:'')
  return r.label||kinds[r.kind]
 }
 function selectRegion(i){
  selected=i;refresh()
  if(i>=0)center(regions[i].box)
 }
 function insertRegion(a){
  // The outline shown during a drag is not yet in the tree.
  const where=nestNew(nodes,a)
  regions.splice(where??regions.length,0,a)
  selected=regions.indexOf(a)
  if(a.parent)folded.delete(a.parent)
 }
 function drawTree(){
  const current=nodes[selected],group=current?.item.kind==='group'
  $('treeRoot').setAttribute('aria-current',String(!current))
  $('pairBox').textContent=group?'此组双读':'此框双读'
  $('pairBox').disabled=!current||(!group&&current.item.kind!=='column')
  $('pressOCR').textContent=group?'识别此组':p.engine==='报刊'?'重新识别':'识别栏目'
  $('treeTotal').textContent=nodes.filter(n=>n.item.kind==='column').length+' 个文字框'
  $('treeDraw').setAttribute('aria-pressed',String(kind==='group'))
  const branches=nodes.filter(n=>n.children.length)
  $('treeFold').disabled=!branches.length
  $('treeFold').textContent=branches.some(n=>!folded.has(n.item.uid))?'折叠全部':'展开全部'
  $('treeChoice').hidden=!current
  $('startSplit').hidden=!!regions.length
  $('treeHint').textContent=group?'分组不参与识别。组内拖框可添加下级，拆组保留下级。':'切分保留原框为上级，按同层顺序逐组识读。'
  if(current){
   const parent=$('treeParent')
   parent.replaceChildren(new Option('整页',''))
   for(const n of nodes){
    if(n.item.kind!=='group'||n.index>=selected&&n.index<current.end)continue
    parent.add(new Option(n.number+'　'+labelFor(n.item),n.item.uid))
   }
   parent.value=current.item.parent||''
   $('pressUp').disabled=current.offset===0
   $('pressDown').disabled=current.offset===current.siblings.length-1
   $('pressRemove').textContent=group&&current.children.length?'拆组':'删除'
   $('pressRemove').title=group?'保留下级区域，提升一层':'移除这个区域'
   $('splitTools').hidden=group&&!!current.children.length
   $('mergeBox').disabled=group
   $('pressLabel').placeholder=group?'分组名称':'区域名称'
  }
  const order=$('pressOrder')
  let skip=-1
  const lines=[]
  for(const n of nodes){
   if(n.index<skip)continue
   const r=n.item,branch=r.kind==='group',open=!folded.has(r.uid)
   if(branch&&!open)skip=n.end
   const row=document.createElement('div')
   row.className='treeRow'+(branch?' branch':'')+(current&&n.index>selected&&n.index<current.end?' isChild':'')
   row.style.setProperty('--depth',n.depth)
   if(n.children.length){
    const toggle=document.createElement('button')
    toggle.className='treeFold';toggle.textContent=open?'▾':'▸'
    toggle.setAttribute('aria-expanded',String(open))
    toggle.setAttribute('aria-label',(open?'折叠':'展开')+n.number+' '+labelFor(r))
    toggle.onclick=()=>{
     if(open){folded.add(r.uid);if(selected>n.index&&selected<n.end)selected=n.index}
     else folded.delete(r.uid)
     refresh()
    }
    row.append(toggle)
   }else{
    const gap=document.createElement('span');gap.className='treeGap';gap.textContent=n.depth?'└':''
    row.append(gap)
   }
   const b=document.createElement('button'),number=document.createElement('b'),name=document.createElement('span'),count=document.createElement('small')
   b.className='treeSelect';b.dataset.index=n.index
   number.textContent=n.number;name.textContent=labelFor(r)
   b.title=n.number+'　'+name.textContent+(r.preserve?' · 保留原字':'')+(r.turn?' · '+r.turn+'°':'')
   count.textContent=branch?n.children.length+' 项':r.kind==='column'?lineCount(r):''
   b.setAttribute('aria-current',String(n.index===selected))
   b.onclick=()=>selectRegion(n.index)
   b.append(number,name,count);row.append(b);lines.push(row)
  }
  order.replaceChildren(...lines)
  const b=order.querySelector('[aria-current=true]')
  if(b){
   const dy=b.getBoundingClientRect().top-order.getBoundingClientRect().top
   if(dy<0||dy+b.offsetHeight>order.clientHeight)order.scrollTop+=dy
  }
 }
 function lineCount(r){return (r.preserve?'原字 ':'')+({v:'竖右',vl:'竖左',h:'横'}[r.dir]||'')+(r.rows.length?' '+r.rows.length+' 行':'')}
 $('treeRoot').onclick=()=>{tool('column');selectRegion(-1)}
 $('treeDraw').onclick=()=>{
  resetPath();shaping='rect';op='new';selected=-1;tool('group');refresh()
  if(narrow.matches)treeVisible(false)
  say('拖框编组。完整框住同级区域可一起纳入，空白处可先建分组。')
 }
 $('treeFold').onclick=()=>{
  const close=nodes.some(n=>n.children.length&&!folded.has(n.item.uid))
  folded.clear()
  if(close){
   for(const n of nodes)if(n.children.length)folded.add(n.item.uid)
   while(nodes[selected]?.parent)selected=nodes[selected].parent.index
  }
  refresh()
 }
 $('treeParent').onchange=e=>{
  const a=regions[selected],target=nodes.find(n=>n.item.uid===e.target.value)
  remember();reparent(regions,nodes[selected],target)
  selected=regions.indexOf(a);refresh()
 }
 $('wrapGroup').onclick=()=>{
  const a=regions[selected],group=groupFor(a)
  remember();a.parent=group.uid;a.auto=false;regions.splice(selected,0,group);refresh()
  $('pressLabel').focus()
 }

 const say=t=>$('pressMsg').textContent=t
 const copy=()=>structuredClone({regions,selected,keep:$('pressKeep').checked})
 function remember(){past.push(copy());if(past.length>32)past.shift();future=[]}
 function history(from,to){
  if(!from.length||busy||drag)return
  to.push(copy());const h=from.pop();regions=h.regions;selected=h.selected;$('pressKeep').checked=h.keep;refresh()
 }
 let path=[],pencil=null,cursor=null,shaping='rect',op='new'
 function resetPath(){
  path=[];pencil=cursor=null
  $('pathDone').disabled=true
 }
 function modeUI(){
  const column=!!regions[selected]&&!['frame','group'].includes(regions[selected].kind)
  if(!column)op='new'
  for(const b of $('shapeMode').children){
   const {shape,combine}=b.dataset
   if(combine)b.disabled=combine!=='new'&&!column
   b.setAttribute('aria-pressed',String(shape===shaping||combine===op))
  }
  $('pathDone').hidden=shaping==='rect'
  $('pathDone').disabled=path.length<3
 }
 function trace(){
  if(!path.length)return
  g.save()
  const d=1/scale
  g.beginPath()
  for(const pt of path)g.lineTo(...pt)
  if(cursor)g.lineTo(...cursor)
  g.strokeStyle=op==='subtract'?'#b43524':'#007d75'
  g.lineWidth=d*2;g.fillStyle=g.strokeStyle+'24';g.fill();g.stroke()
  g.beginPath();g.arc(...path[0],5*d,0,Math.PI*2);g.fillStyle='white';g.fill();g.stroke()
  g.restore()
 }
 function finishShape(){
  if(path.length<3)return say('至少需要三个点。')
  const a=regions[selected]
  try{
   const shape=combine(globalThis.polygonClipping,a,path,op)
   remember()
   if(op==='new'){
    insertRegion({...newBox(),...shape})
   }else{
    Object.assign(a,shape,{rows:[],auto:false})
    delete a.mask;delete a.transcript;delete a.reviewed;delete a.outline;delete a.rules;delete a.imported
   }
   resetPath();refresh();say('已更新选区。');queueBox(regions[selected])
  }catch(e){say(e.message);resetPath();paint()}
 }
 for(const b of $('shapeMode').children)b.onclick=()=>{
  if(b.id==='pathDone')return finishShape()
  if(path.length)return say('请先闭合选区，或按 Esc 放弃。')
  if(b.dataset.shape)shaping=b.dataset.shape
  if(b.dataset.combine)op=b.dataset.combine
  if(kind==='frame'||kind==='group')tool('keep');action='';modeUI()
  say(shaping==='lasso'?'点按画折线，按住拖动手绘。点起点、双击或回车闭合。退格撤点，Esc 取消。':op==='new'?'拖出新的矩形区域。':'拖出矩形，修改当前文字区。')
 }
 function pathStart(e){
  const pt=point(e)
  if(shaping==='lasso'&&path.length>=3&&(e.detail>1||Math.hypot(pt[0]-path[0][0],pt[1]-path[0][1])*scale<8))return finishShape()
  if(e.detail>1)return
  pencil={id:e.pointerId,start:pt}
  canvas.setPointerCapture(e.pointerId)
  path.push(pt);cursor=null;paint();modeUI()
 }
 function pathMove(e){
  const pt=point(e)
  if(!pencil){cursor=pt;paintDrag();return}
  if(shaping==='rect'){
   const [a,b]=pencil.start
   path=[[a,b],[pt[0],b],pt,[a,pt[1]]]
  }else if(Math.hypot(pt[0]-path.at(-1)[0],pt[1]-path.at(-1)[1])*scale>=2.5)path.push(pt)
  cursor=null;paintDrag();modeUI()
 }
 function pathKey(e){
  if(!path.length)return false
  if(e.key==='Escape'){resetPath();refresh();return true}
  if(e.key==='Enter'){finishShape();return true}
  if(e.key==='Backspace'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z')){
   path.pop();cursor=null;modeUI();paint();return true
  }
  return true
 }

 $('uprightPreview').onclick=()=>{
  const dlg=document.createElement('dialog'),c=$('uprightPreview'),copy=document.createElement('canvas')
  copy.width=c.width;copy.height=c.height;copy.getContext('2d').drawImage(c,0,0)
  copy.style.cssText='display:block;max-width:85vw;max-height:82dvh;cursor:zoom-out'
  dlg.setAttribute('aria-label','转正预览，点击关闭')
  dlg.append(copy);document.body.append(dlg);dlg.onclick=()=>dlg.close();dlg.onclose=()=>dlg.remove();dlg.showModal()
 }
 const pending=new Map()
 let timer,running=false
 for(const id of ['textRole','boxRole'])for(const [key,title] of Object.entries(roles))$(id).add(new Option(title,key))
 function newBox(){
  const a={kind,rows:[],label:'',dir:$('pressDir').value}
  if(kind==='column'){
   a.role=$('textRole').value
   if(a.dir==='h'&&$('newRTL').checked){a.rtl=true;a.preserve=true}
   const corner=$('cornerCut').value
   if(corner&&shaping==='rect'){
    a.outline=corners[corner];a.preserve=true
    a.turn=['bl','tr'].includes(corner)?45:-45
   }
  }
  return a
 }
 $('newRTL').onchange=()=>{selected=-1;tool('column');$('pressDir').value='h';refresh()}
 for(const id of ['textRole','cornerCut'])$(id).onchange=()=>{
  selected=-1;tool('column');resetPath();shaping='rect';op='new';refresh()
  say('拖框选取'+roles[$('textRole').value]+'。斜排按框内所选的半边识别。')
 }
 function highlight(row){
  center(row.box)
  paint()
  g.save();g.fillStyle='rgba(0,171,218,.32)'
  g.beginPath()
  for(const [l,t,r,b] of row.cells||[row.box])g.rect(l,t,r-l,b-t)
  g.fill();g.restore()
 }
 function editLine(a,i,text){
  const row=a.rows[i]
  if(!text||text===row.text)return
  remember()
  a.rows[i]=makeRow(text,row.box,row.cells,100)
  a.auto=false;a.imported=true;a.reviewed=true
  if(a.rows.length===1&&!a.turn)a.transcript=text
  $('letterText').value=a.rows.map(r=>r.text).join(' ')
  pending.delete(a)
  $('pressUndo').disabled=false;$('pressRedo').disabled=true
  say('已保存这一行。应用时保留校改。')
 }
 function showBox(a){
  const panel=$('readBox')
  panel.hidden=a?.kind!=='column'
  if(panel.hidden)return
  $('boxRole').value=a.role||'body';$('boxTurn').value=a.turn||0
  const preview=$('uprightPreview')
  preview.hidden=!a.turn
  if(a.turn){
   try{
    const c=upright(maskedColumn(img,a,[]).c,a.turn,a)
    preview.width=c.width;preview.height=c.height;preview.getContext('2d').drawImage(c,0,0)
   }catch(err){preview.hidden=true;say(err.message)}
  }
  const lines=$('readLines')
  const candidates=a.localReading?.split('\n')
  lines.replaceChildren(...a.rows.map((row,i)=>{
   const input=document.createElement('input')
   input.value=row.text;input.setAttribute('aria-label','校改第 '+(i+1)+' 行')
   input.title=row.text
   input.onmouseenter=input.onfocus=()=>highlight(row)
   input.onmouseleave=input.onblur=()=>paint()
   input.onchange=()=>{editLine(a,i,input.value.trim());input.value=input.title=a.rows[i].text}
   input.onkeydown=e=>{
    if(e.isComposing||e.key!=='Enter')return
    e.preventDefault()
    const next=lines.querySelectorAll('input')[i+(e.shiftKey?-1:1)]
    if(next){next.focus();next.select()}else input.blur()
   }
   if(candidates?.length!==a.rows.length||candidates[i]===row.text)return input
   const pair=document.createElement('div'),choice=document.createElement('button')
   choice.textContent=candidates[i];choice.title='采用本机这一行';choice.type='button'
   choice.onmouseenter=()=>highlight(row);choice.onmouseleave=paint
   choice.onclick=()=>{editLine(a,i,candidates[i]);refresh()}
   pair.append(input,choice)
   return pair
  }))
 }
 $('nextBox').onclick=()=>{
  for(let n=1;n<=regions.length;n++){
   const i=(selected+n)%regions.length
   if(regions[i].kind==='column'){selected=i;refresh();center(regions[i].box);return}
  }
 }
 $('boxRole').onchange=e=>{
  const a=regions[selected];remember();a.role=e.target.value;a.auto=false
  refresh();queueBox(a)
 }
 function turnBox(value){
  const a=regions[selected]
  if(!Number.isFinite(value)||value< -180||value>180){$('boxTurn').value=a.turn||0;return}
  remember();a.turn=value;a.auto=false;delete a.localReading
  if(value)a.preserve=true
  refresh();queueBox(a)
 }
 $('boxTurn').onchange=e=>turnBox(e.target.valueAsNumber)
 for(const b of dlg.querySelectorAll('[data-turn]'))b.onclick=()=>turnBox(Number(b.dataset.turn))
 $('readBoxNow').onclick=()=>applyLayout(false,regions[selected])
 function queueBox(a){
  if(!$('quickRead').checked||a?.kind!=='column'||a.transcript||a.reviewed||a.imported)return
  pending.set(a,true);say('已排队，可继续框选。')
  clearTimeout(timer);timer=setTimeout(flush,240)
 }
 async function flush(){
  if(!dlg.open){pending.clear();return}
  if(!pending.size||running)return
  if(busy||drag||path.length){timer=setTimeout(flush,200);return}
  const lang=$('pressLang').value,rects=protectedRects(regions)
  const jobs=[...pending.keys()].filter(a=>regions.includes(a)&&!a.imported&&!a.transcript)
  pending.clear()
  if(!jobs.length)return
  running=true
  const keys=jobs.map(a=>maskKey(a,rects,lang)),previous=jobs.map(a=>a.rows)
  try{
   const results=await recognize(img,regions,lang,msg=>{if(dlg.open&&regions.includes(jobs[0])&&!busy)say(msg+' · 可继续框选')},structuredClone(jobs))
   jobs.forEach((a,i)=>{
    if(busy&&regions.includes(a)&&!a.imported&&a.rows===previous[i]){pending.set(a,true);return}
    if(!dlg.open||!regions.includes(a)||a.imported||a.transcript||a.rows!==previous[i]||a.kind!=='column')return
    if(keys[i]!==maskKey(a,protectedRects(regions),$('pressLang').value)){queueBox(a);return}
    const {rows,rules}=results[i]
    a.rows=rows;a.rules=rules;a.mask=keys[i]
    const count=$('pressOrder').querySelector('[data-index="'+regions.indexOf(a)+'"] small')
    if(count)count.textContent=lineCount(a)
    if(a===regions[selected]&&!drag&&!$('readLines').contains(document.activeElement)){
     showBox(a)
     $('letterText').hidden=rows.length>1
     $('letterText').value=rows.map(r=>r.text).join(' ')
     say(rows.length?'识别完成。悬停定位，改字后按回车换行。':'未读出文字，请调整选框或方向。')
    }
   })
  }catch(e){if(dlg.open&&!busy)say('识别失败　'+e.message)}
  finally{running=false;if(pending.size)flush()}
 }
 dlg.addEventListener('close',()=>{clearTimeout(timer);pending.clear();cancelAnimationFrame(queuedPaint);queuedPaint=0})
 $('quickRead').onchange=()=>{if(!$('quickRead').checked)pending.clear()}

 function refresh(){
  const chosen=regions[selected]
  nodes=hierarchy(regions)
  regions=nodes.map(n=>n.item)
  selected=regions.indexOf(chosen)
  for(let n=nodes[selected]?.parent;n;n=n.parent)folded.delete(n.item.uid)
  modeUI()
  $('pressCopy').hidden=!p.press||!coarseJobs(p,$('pressLang').value,regions).length
  action=''
  const a=regions[selected]
  showBox(a)
  $('clearHints').disabled=!removableHints(nodes).size
  $('pressType').hidden=a?.kind==='group'
  if(a&&a.kind!=='group'){$('pressType').value=a.kind;tool(a.kind)}
  if(a?.kind==='group')tool('column')
  drawTree()
  $('letterTools').hidden=a?.kind!=='column'
  if(a?.kind==='column'){
   $('keepLetter').checked=!!a.preserve
   $('letterStyle').value=a.art||''
   $('letterFace').value=a.regionFont||''
   $('letterFace').hidden=!!a.preserve
   $('letterRTL').checked=!!a.rtl;$('letterRTL').disabled=a.dir!=='h'
   $('letterReading').textContent=a.localReading?(a.localReading.split('\n').length===a.rows.length?'点湖蓝色候选替换对应行。':a.localReading):''
   $('applyLetter').hidden=!a.localReading
   $('letterText').hidden=a.rows.length>1
   $('letterText').value=a.transcript||a.rows.map(r=>r.text).join(' ')
  }
  $('fineCut').hidden=$('pressTitle').hidden=a?.kind!=='column';$('pressItem').hidden=!a;$('pressLabel').value=a?.label||''
  if(a?.kind==='column'||a?.kind==='group'&&a.dir)$('pressDir').value=a.dir
  $('pressUndo').disabled=!past.length;$('pressRedo').disabled=!future.length
  paint()
 }
 function center([x,y,r,b]){
  const frame=scroll.getBoundingClientRect(),sheet=canvas.getBoundingClientRect()
  scroll.scrollBy({left:sheet.left-frame.left-scroll.clientLeft+(x+r)*sheet.width/(2*p.w)-scroll.clientWidth/2,
   top:sheet.top-frame.top-scroll.clientTop+(y+b)*sheet.height/(2*p.h)-scroll.clientHeight/2,behavior:'instant'})
 }
 let queuedPaint=0
 function paintDrag(){
  if(!queuedPaint)queuedPaint=requestAnimationFrame(paint)
 }
 function paint(){
  if(queuedPaint){cancelAnimationFrame(queuedPaint);queuedPaint=0}
  const d=canvas.width/p.w
  g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,p.w,p.h);g.drawImage(img,0,0,p.w,p.h)
  if(preview){
   const rects=protectedRects(regions)
   g.fillStyle='white';g.fillRect(0,0,p.w,p.h)
   for(const column of regions){
    if(column.kind!=='column')continue
    const {c}=maskedColumn(img,column,column.preserve?[]:rects)
    g.save();g.clip(outlinePath(column),'evenodd');g.drawImage(c,column.box[0],column.box[1]);g.restore()
    c.width=0
   }
   return
  }
  const unit=1/scale
  function drawRegion({box:[x,y,r,b],kind:k},i){
   const node=nodes[i],group=k==='group'
   const color=i===selected?'#ae3820':group?'#31657f':k==='column'?'#156969':'#875914'
   const path=outlinePath(regions[i])
   g.save()
   if(group)g.setLineDash([6*unit,3*unit])
   if(!group||i===selected){g.fillStyle=color+(i===selected?'20':'12');g.fill(path,'evenodd')}
   g.strokeStyle=color;g.lineWidth=(i===selected?2:1)*unit;g.stroke(path);g.restore()
   if(k==='rule'&&i!==selected||group&&node?.children.length&&i!==selected)return
   const number=node?.number||'+'
   g.font=12*unit+'px sans-serif'
   const width=g.measureText(number).width+8*unit
   const top=group&&y>18*unit?y-18*unit:y
   g.fillStyle=color;g.fillRect(x,top,width,18*unit)
   g.fillStyle='white';g.fillText(number,x+4*unit,top+13*unit)
   if(i===selected){g.fillStyle=color;g.fillRect(r-5*unit,b-5*unit,10*unit,10*unit)}
  }
  regions.forEach((r,i)=>{if(selected!==i)drawRegion(r,i)})
  if(regions[selected])drawRegion(regions[selected],selected)
  trace()
 }
 function zoom(amount){
  const sheet=canvas.getBoundingClientRect(),frame=scroll.getBoundingClientRect()
  const anchor=amount&&sheet.width&&sheet.height?imagePoint(sheet,p.w,p.h,{clientX:frame.left+scroll.clientWidth/2,clientY:frame.top+scroll.clientHeight/2}):null
  const fit=Math.max(.001,Math.min((scroll.clientWidth-22)/p.w,(scroll.clientHeight-22)/p.h))
  scale=amount?Math.min(Math.max(fit,4),Math.max(fit,scale*amount)):fit
  canvas.style.width=p.w*scale+'px';canvas.style.height=p.h*scale+'px';paint()
  if(anchor)center([...anchor,...anchor])
 }
 function tool(k){
  kind=k
  for(const b of $('pressKinds').children)b.setAttribute('aria-pressed',b.dataset.kind===k)
 }
 for(const [k,name] of Object.entries(kinds)){
  if(k==='group')continue
  $('pressType').add(new Option(name,k))
  const b=document.createElement('button');b.dataset.kind=k;b.textContent=name;b.onclick=()=>{resetPath();shaping='rect';op='new';selected=-1;tool(k);refresh();say('拖动框选'+name+'。选中框右下角可调整尺寸。')}
  $('pressKinds').append(b)
 }
 $('layoutBtn').onclick=async()=>{
  resetPath();shaping='rect';op='new'
  $('newRTL').checked=false;$('textRole').value='body';$('cornerCut').value=''
  preview=false;$('pressPreview').setAttribute('aria-pressed','false')
  p=getPage();img=new Image();img.src=p.url;await img.decode()
  regions=structuredClone(p.press?.regions||[]);selected=-1;past=[];future=[];busy=false;drag=null
  $('pressKeep').checked=p.press?.keep??true;$('pressDir').value=p.press?.dir||'v';$('pressLang').value=p.press?.lang||p.lang||'chi_tra'
  if(!p.press&&/^(jpn|ja[-_])/.test(p.ocrLanguage||p.lang||''))$('pressLang').value='jpn'
  if(!$('pressLang').value)$('pressLang').value='chi_sim'
  if(!p.press&&!$('pressLang').value.startsWith('chi')){
   const vertical=p.rows.filter(r=>r.box[3]-r.box[1]>r.box[2]-r.box[0]).length
   $('pressDir').value=$('pressLang').value==='jpn'&&(p.ocrLanguage==='jpn_vert'||vertical>p.rows.length/2)?'v':'h'
  }
  $('pressSave').textContent=p.engine==='报刊'?'识别并应用':'应用版面'
  $('pressOCR').textContent=p.engine==='报刊'?'重新识别':'识别栏目'
  canvas.width=p.w;canvas.height=p.h;tool('column')
  nodes=[];folded.clear();treeVisible(!narrow.matches)
  dlg.showModal();zoom();refresh()
  if(p.engine==='报刊'&&!p.press&&!regions.length){
   regions=paperLayout(p.paperSample,p.w,p.h)
   if(!regions.length)say('先选文本类型，再拖框。需要整版建议时点「智能分区」。')
   else{
    $('pressDir').value=regions.find(r=>r.kind==='column'&&!r.preserve)?.dir||'h';refresh()
    say('示范分区，可调整。点「智能分区」比较自动结果，撤销可恢复。')
   }
  }
  else say('拖动框选，单击选中。可导入 ALTO、PAGE、hOCR、IIIF、网页热点或矩形 JSON。')
 }
 $('pressPreview').onclick=()=>{
  preview=!preview;$('pressPreview').setAttribute('aria-pressed',String(preview))
  say(preview?'仅显示送入 OCR 的文字区。再次点击返回分区。':'单击调整分区。')
  paint()
 }
 const readCards=async(boxes,status)=>{
  const lang=$('pressLang').value
  const jobs=new Set()
  for(const box of boxes){
   const [x,y,r,b]=box
   const columns=regions.filter(a=>{
    const [l,t,u,d]=a.box
    return a.kind==='column'&&Math.max(l,x)<Math.min(u,r)&&Math.max(t,y)<Math.min(d,b)
   })
   for(const a of columns)jobs.add(a)
   if(!columns.length)jobs.add({box,kind:'column',dir:$('pressDir').value,rows:[]})
  }
  const ordered=[...jobs],{parts,collect}=pressJobs(p,lang,ordered)
  const results=collect(await recognize(img,regions,lang,status,parts))
  return ordered.map((a,i)=>({...a,rows:a.rows?.length?a.rows:results[i].rows}))
 }
 const cards=rubber=>openCards({p,img,regions,selection:regions[selected],rubber,download,read:readCards}).catch(err=>say(err.message))
 $('adCards').onclick=()=>cards(false)
 $('dustRub').onclick=()=>cards(true)
 $('pointSticker').onclick=()=>pickSticker(img,download)
 $('cutSticker').onclick=()=>stickers(img,regions,regions[selected],download,say)
 $('artRegion').onclick=()=>{
  const a=regions[selected]
  openStudio({photo:img,name:p.name,press:{regions,lang:$('pressLang').value},box:a?.kind==='column'?a.box:null,download,
   attach:({box,outline,text,cells,dir,label})=>{
    remember()
    const data={box,outline,dir,label,kind:'column',rows:[makeRow(text,box,cells)],auto:false,preserve:true,transcript:text,imported:true}
    const i=regions.findIndex(item=>item.transcript&&JSON.stringify([item.box,item.outline])===JSON.stringify([box,outline]))
    if(i<0)insertRegion(data)
    else{selected=i;regions[i]={...data,uid:regions[i].uid,parent:regions[i].parent}}
    refresh()
   }
  })
 }
 $('pressMore').onclick=()=>zoom(1.3);$('pressLess').onclick=()=>zoom(.77);$('pressFit').onclick=()=>zoom()
 window.addEventListener('resize',()=>{
  if(dlg.open&&p&&!drag&&!path.length)zoom()
 })
 const point=e=>{
  return imagePoint(canvas.getBoundingClientRect(),p.w,p.h,e)
 }
 for(const [id,hint] of [['splitX','在选区内点击左右分栏的位置。'],['splitY','在选区内点击上下分栏的位置。'],['mergeBox','点击要合并的相邻区域。']]){
  $(id).onclick=()=>{action=id;say(hint);if(narrow.matches)treeVisible(false)}
 }
 for(const id of ['pageSplitX','pageSplitY'])$(id).onclick=()=>{
  if(regions.length)return
  action=id
  if(narrow.matches)treeVisible(false)
  say('在原图上点一下确定切线，Esc 取消。')
 }
 const hit=([x,y])=>{
  const inside=r=>g.isPointInPath(outlinePath(r),x,y,'evenodd')
  const leaf=regions.findLastIndex(r=>r.kind!=='group'&&inside(r))
  return leaf>=0?leaf:regions.findLastIndex(inside)
 }
 function subdivide(a,parts){
  const lost=!partitionRows(a,parts)
  if(lost&&(a.reviewed||a.transcript||a.imported)&&!confirm('切线穿过已有校改，部分行需要重新识别。继续切分？'))return
  remember()
  const group=splitRegion(regions,nodes[selected],parts)
  if(!group.label)group.label=a.kind==='column'?roles[a.role]||'正文':'分组'
  selected=regions.indexOf(group)
  refresh()
  for(const part of parts)if(!part.rows.length)queueBox(part)
  say('已保留上级，新增 '+parts.length+' 个下级区域。'+(lost?'原行跨区，需核对重识结果。':''))
 }
 canvas.ondblclick=e=>{
  if(preview||busy)return
  if(shaping==='lasso'){
   if(path.length>=3)finishShape()
   else{resetPath();refresh()}
   return
  }
  selected=hit(point(e));refresh()
 }
 canvas.onpointerdown=e=>{
  if(preview||drag||busy||e.button!==0)return
  if(!action&&(shaping==='lasso'||op!=='new'))return pathStart(e)
  if(e.detail>1)return
  const [x,y]=point(e).map(Math.round),a=regions[selected],box=a?.box
  if(action==='pageSplitX'||action==='pageSplitY'){
   const across=action==='pageSplitX'
   action=''
   if((across?Math.min(x,p.w-x):Math.min(y,p.h-y))<5)return say('切线离边缘太近。')
   const boxes=across?[[0,0,x,p.h],[x,0,p.w,p.h]]:[[0,0,p.w,y],[0,y,p.w,p.h]]
   remember()
   tool('column')
   const dir=$('pressDir').value
   regions=boxes.map((box,i)=>({kind:'column',dir,box,rows:[],label:(across?['左区','右区']:['上区','下区'])[i]}))
   if(across&&dir==='v')regions.reverse()
   selected=0;refresh()
   regions.forEach(queueBox)
   say('已划分整页。选中任一区域可继续切分。')
   return
  }
  if(action&&a){
   if(action==='mergeBox'&&(a.polygons||a.outline)){action='';say('不规则区域请用叠加调整边界。');return}
   const op=action;action=''
   const [l,t,r,b]=box
   if(op==='mergeBox'){
    const index=hit([x,y]),other=regions[index]
    if(other?.polygons||other?.outline){say('不规则区域请用叠加调整边界。');return}
    if(!other||index===selected||other.kind==='rule'||other.kind==='group'){say('请选择另一个区块。');return}
    if(a.parent!==other.parent)return say('只能合并同级区域，请先调整上级。')
    const [u,v,m,n]=other.box
    const joined=[Math.min(l,u),Math.min(t,v),Math.max(r,m),Math.max(b,n)]
    if(regions.some(z=>z!==a&&z!==other&&z.parent===a.parent&&z.kind!=='rule'&&inside(z.box,joined))){say('合并范围内还有其他板块，请先调整边界。');return}
    remember();delete a.polygons;delete a.outline;a.box=joined;a.auto=false;a.rows=[];delete a.transcript;delete a.imported;delete a.reviewed;delete a.localReading
    regions.splice(index,1);selected=regions.indexOf(a)
   }else{
    const along=op==='splitX'
    if(!inside([x,y,x,y],box)||(along?Math.min(x-l,r-x):Math.min(y-t,b-y))<5){say('切分位置离边界太近。');return}
    const parts=along?[[l,t,x,b],[x,t,r,b]]:[[l,t,r,y],[l,y,r,b]]
    if(along&&a.dir==='v')parts.reverse()
    try{
     const next=parts.map(box=>{
      const [x,y,r,b]=box
      const part=a.polygons||a.outline?combine(globalThis.polygonClipping,a,[[x,y],[r,y],[r,b],[x,b]],'intersect'):{box}
      return {...a,parent:undefined,uid:undefined,kind:a.kind==='group'?'column':a.kind,transcript:undefined,outline:undefined,mask:undefined,rules:undefined,reviewed:false,localReading:undefined,imported:false,auto:false,...part,rows:[]}
     })
     return subdivide(a,next)
    }catch(err){say(err.message);return}
   }
   refresh();say('范围已调整，请重新识别栏目。');return
  }
  const resize=!e.shiftKey&&box&&Math.hypot(x-box[2],y-box[3])*scale<13
  const move=!resize&&box&&a.kind!=='group'&&g.isPointInPath(outlinePath(a),x,y,'evenodd')&&!e.shiftKey
  drag={before:copy(),start:[x,y],resize,move,box,id:e.pointerId}
  canvas.setPointerCapture(e.pointerId)
 }
 canvas.onpointermove=e=>{
  if(pencil||path.length)return pathMove(e)
  moveBox(e)
 }
 function moveBox(e){
  if(!drag||drag.id!==e.pointerId)return
  const [x,y]=point(e),[a,b]=drag.start,[l,t,r,v]=drag.box||[]
  if(!drag.changed&&Math.hypot(x-a,y-b)*scale<4)return
  const dx=Math.min(p.w-r,Math.max(-l,x-a)),dy=Math.min(p.h-v,Math.max(-t,y-b))
  const box=clampBox(drag.resize?[l,t,x,y]:drag.move?[l+dx,t+dy,r+dx,v+dy]:[Math.min(x,a),Math.min(y,b),Math.max(x,a),Math.max(y,b)],p.w,p.h)
  if(!box){
   if(drag.changed&&e.type==='pointerup'){
    regions=drag.before.regions;selected=drag.before.selected;drag.changed=false
   }
   return
  }
  if(!drag.changed&&!drag.resize&&!drag.move){
   selected=regions.length;regions.push(newBox())
  }
  if(drag.changed&&box.every((v,i)=>v===regions[selected].box[i]))return
  drag.changed=true;regions[selected].box=box;paintDrag()
 }
 canvas.onpointerup=e=>{
  if(pencil){
   if(pencil.id!==e.pointerId)return
   pathMove(e)
   pencil=null
   if(shaping==='rect'){if(path.length>=3)finishShape();else{resetPath();paint()}}
   else if(path.length>=3&&Math.hypot(path.at(-1)[0]-path[0][0],path.at(-1)[1]-path[0][1])*scale<5)finishShape()
   return
  }
  if(!drag||drag.id!==e.pointerId)return
  moveBox(e)
  if(drag.changed){
   if(!drag.move&&!drag.resize)insertRegion(regions.pop())
   regions[selected].auto=false;delete regions[selected].localReading
   past.push(drag.before);if(past.length>32)past.shift();future=[]
   if(regions[selected].transcript)regions[selected].rows=[makeRow(regions[selected].transcript,regions[selected].box)]
   else if(regions[selected].rows.length){delete regions[selected].reviewed;delete regions[selected].imported;regions[selected].rows=[];say('范围变化，请重新识别本栏。')}
  }else selected=hit(point(e))
  const changed=drag.changed;drag=null;refresh()
  if(changed)queueBox(regions[selected])
 }
 canvas.onpointercancel=canvas.onlostpointercapture=()=>{
  if(pencil){resetPath();paint()}
  if(drag){regions=drag.before.regions;selected=drag.before.selected;drag=null;refresh()}
 }
 $('pressUndo').onclick=()=>history(past,future);$('pressRedo').onclick=()=>history(future,past)
 $('pressType').onchange=e=>{
  const a=regions[selected]
  if(!a)return
  remember();a.kind=e.target.value;a.rows=[]
  delete a.transcript;delete a.imported;delete a.mask
  delete a.reviewed;a.preserve=false;a.art='';a.rtl=false;delete a.turn;delete a.role
  if(a.auto)a.label=''
  a.auto=false
  if(a.kind==='column')a.dir=$('pressDir').value
  refresh()
 }
 fontSelect($('letterFace'),'all',[new Option('本栏字体 · 跟随校勘台','')])
 $('keepLetter').onchange=e=>{
  const a=regions[selected];remember();a.preserve=e.target.checked||!!a.turn;a.auto=false;refresh()
 }
 $('letterFace').onchange=e=>{
  const a=regions[selected];remember();a.regionFont=e.target.value;a.auto=false;refresh()
 }
 $('letterText').onchange=e=>{
  const a=regions[selected],text=e.target.value.trim()
  if(!text)return
  remember();a.auto=false;a.imported=true;a.transcript=text;a.rows=[makeRow(text,a.box,a.rows.length===1?a.rows[0].cells:null)]
  refresh();say('已记录题字。应用版面后可在校勘台继续改字。')
 }
 for(const id of ['letterStyle','letterRTL'])$(id).onchange=()=>{
  const a=regions[selected];remember();delete a.localReading;a.auto=false;a.art=$('letterStyle').value;a.rtl=$('letterRTL').checked
  if(a.art||a.rtl)a.preserve=true
  if(!a.transcript&&!a.reviewed){delete a.imported;delete a.mask;a.rows=[];queueBox(a)}
  refresh();say('只处理识别副本，原图不变。可预览字形或单栏识别。')
 }
 $('showLetter').onclick=()=>{
  preview=!preview;$('pressPreview').setAttribute('aria-pressed',String(preview))
  if(preview){
   const a=regions[selected],w=a.box[2]-a.box[0],h=a.box[3]-a.box[1]
   scale=Math.min(4,Math.max(scale,Math.min(scroll.clientWidth*.85/w,scroll.clientHeight*.85/h)))
   canvas.style.width=p.w*scale+'px';canvas.style.height=p.h*scale+'px';center(a.box)
  }
  paint()
 }
 $('letterOvis').onclick=async()=>{
  const a=regions[selected],original=JSON.stringify([a.box,a.turn,a.dir,a.outline,a.polygons,a.art,a.rtl])
  $('letterOvis').disabled=true;say('正在本机识读选区…')
  try{
   let input=cut(img,a.box,3000)
   if(a.art){
    const outline=a.art==='hollow'
    const c=outline?input:maskedColumn(img,a,[]).c
    const pad=outline?20:12
    input=document.createElement('canvas');input.width=c.width+2*pad;input.height=c.height+2*pad
    const ctx=input.getContext('2d')
    ctx.fillStyle='white';ctx.fillRect(0,0,input.width,input.height);ctx.drawImage(c,pad,pad)
   }
   if(a.turn||!a.art&&(a.outline||a.polygons))input=upright(maskedColumn(img,a,[]).c,a.turn,a)
   const lines=await readLocal(input)
   if(!regions.includes(a)||!dlg.open||original!==JSON.stringify([a.box,a.turn,a.dir,a.outline,a.polygons,a.art,a.rtl]))return
   a.localReading=lines.map(s=>a.rtl?Array.from(s).reverse().join(''):s).join('\n')
   refresh();say('本机候选尚未采用，请与原图核对。')
  }catch(e){say(e.message)}finally{$('letterOvis').disabled=false}
 }
 $('applyLetter').onclick=()=>{
  const a=regions[selected],lines=a.localReading.split('\n')
  if(lines.length>1&&lines.length===a.rows.length){
   remember();a.rows=a.rows.map((r,i)=>makeRow(lines[i],r.box,r.cells,0))
   delete a.transcript;a.reviewed=true;a.imported=true;a.auto=false;refresh()
   say('已按行采用本机候选，请核对字形。')
  }else{$('letterText').value=lines.join(' ');$('letterText').onchange()}
 }

 $('fineCut').onclick=()=>{
  const a=regions[selected]
  if(a?.kind!=='column')return say('请先选中一个文字栏目。')
  const [l,t]=a.box,{c}=maskedColumn(img,a,a.preserve?[]:protectedRects(regions))
  const z=Math.min(1,1500/Math.max(c.width,c.height)),sample=cut(c,[0,0,c.width,c.height],1500)
  const {width:w,height:h}=sample
  const result=blocks(sample.getContext('2d').getImageData(0,0,w,h).data,w,h,a.dir==='h'?'h':'v')
  const parts=cutRegions(result,item=>{
   const [x,y,r,b]=item.box.map((v,i)=>Math.round(v/z)+(i%2?t:l))
   let geo
   try{geo=combine(globalThis.polygonClipping,a,[[x,y],[r,y],[r,b],[x,b]],'intersect')}
   catch{return}
   const body=item.kind==='column'?{role:a.role,turn:a.turn,preserve:a.preserve,art:a.art,regionFont:a.regionFont,rtl:a.rtl}:{}
   return {...geo,...body,kind:item.kind,dir:item.dir==='v'?a.dir:item.dir,label:item.label||'',rows:[],auto:false}
  },a.dir)
  if(parts.filter(p=>p.kind==='column').length<2)return say('没有找到可靠的分隔，请用左右或上下切分。')
  subdivide(a,parts)
 }
 $('pressTitle').onclick=async()=>{
  const a=regions[selected]
  if(busy||a?.kind!=='column')return
  busy=true
  const controls=Array.from(dlg.querySelectorAll('button,select,input')).filter(el=>!el.disabled)
  controls.forEach(el=>el.disabled=true)
  try{
   const [result]=await recognize(img,regions,$('pressLang').value,say,[a])
   const title=result.rows[0]?.text.trim()
   if(!title)return say('未识别到标题，请直接输入。')
   remember();a.label=title.slice(0,100);a.auto=false
   say('已提取首行，可直接修订栏目名。')
  }catch(e){say(e.message)}
  finally{busy=false;controls.forEach(el=>el.disabled=false);refresh()}
 }
 $('pressLabel').onchange=e=>{if(regions[selected]){remember();regions[selected].auto=false;regions[selected].label=e.target.value;refresh()}}
 $('pressLang').onchange=()=>{
  refresh()
  if(!/^(chi|jpn)/.test($('pressLang').value)&&!regions.some(a=>a.kind==='column'))$('pressDir').value='h'
 }
 $('pressDir').onchange=e=>{
  if(e.target.value!=='h')$('newRTL').checked=false
  const a=regions[selected]
  if(a?.kind==='column'){remember();a.auto=false;a.dir=e.target.value;delete a.localReading;refresh();queueBox(a)}
 }
 for(const [id,shift] of [['pressUp',-1],['pressDown',1]])$(id).onclick=()=>{
  const a=regions[selected]
  remember();moveRegion(regions,nodes[selected],shift);selected=regions.indexOf(a);refresh()
 }
 $('pressRemove').onclick=()=>{
  if(selected<0)return
  remember()
  const group=regions[selected].kind==='group'
  ungroup(regions,nodes[selected])
  selected=-1;tool('column');refresh()
  say(group?'已移除分组，下级区域保留。':'已移除区域。')
 }
 dlg.addEventListener('click',e=>{
  if(path.length&&!['pressCanvas','pathDone','pressCancel','pressMore','pressLess','pressFit'].includes(e.target.id)){
   e.stopImmediatePropagation();e.preventDefault();say('先闭合当前选区，或按 Esc 取消。')
  }
 },true)
 dlg.onkeydown=e=>{
  if(pathKey(e)){e.preventDefault();return}
  if(e.target.matches('input,select,textarea')||busy)return
  if(action&&e.key==='Escape'){e.preventDefault();action='';say('已取消。');return}
  if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();$(e.shiftKey||e.key.toLowerCase()==='y'?'pressRedo':'pressUndo').click()}
  if(e.key==='Delete')$('pressRemove').click()
 }
 function analyse(){
  const c=document.createElement('canvas')
  const z=Math.min(1,1800/Math.max(p.w,p.h)),w=c.width=Math.round(p.w*z),h=c.height=Math.round(p.h*z)
  c.getContext('2d',{willReadFrequently:true}).drawImage(img,0,0,w,h)
  const hints=removableHints(nodes)
  const manual=regions.filter(r=>!hints.has(r))
  const g=c.getContext('2d')
  g.save();g.scale(w/p.w,h/p.h);g.fillStyle='white'
  for(const box of protectedRects(manual))g.fill(outlinePath({box,polygons:box[4]}),'evenodd')
  g.restore()
  const result=blocks(g.getImageData(0,0,w,h).data,w,h)
  remember()
  $('pressDir').value=result.dir
  const combined=cutRegions(result,item=>{
   const r={...item,auto:true,label:item.label||'',rows:[],
    box:item.box.map((v,i)=>Math.round(v*(i%2?p.h/h:p.w/w)))}
   if(!manual.some(a=>!a.polygons&&!a.outline&&!['rule','group'].includes(a.kind)&&(inside(r.box,a.box)||inside(a.box,r.box))))return r
  })
  const groups=nodes.filter(n=>n.item.kind==='group'&&!hints.has(n.item))
  for(const a of combined)if(!a.parent)a.parent=groupAt(groups,a.box)?.item.uid
  for(const a of manual)combined.splice(regions.indexOf(a),0,a)
  regions=combined
  selected=-1;refresh()
  const n=regions.filter(r=>r.kind==='column').length,m=regions.filter(r=>r.kind==='image'||r.kind==='heading').length
  say('文字区 '+n+'　图像及报头 '+m+'　'+(result.dir==='h'?'横排':'竖排右起')+'。单击调整，确认后识别栏目。')
 }
 $('clearHints').onclick=()=>{
  const hints=removableHints(nodes)
  remember();regions=regions.filter(r=>!hints.has(r))
  selected=-1;tool('column');refresh();say('已撤下未识别的建议框。可撤销。')
 }
 $('pressAuto').onclick=()=>{
  if(p.engine==='报刊')return analyse()
  remember()
  const candidates=detect(img,p.rows,$('pressDir').value==='v')
  const has=regions.some(r=>r.kind==='column')
  for(const r of candidates){
   if(r.kind==='column'){if(has)continue;r.dir=$('pressDir').value}
   if(!regions.some(a=>a.kind===r.kind&&inside(r.box,a.box)))insertRegion(r)
  }
  $('pressKeep').checked=true;selected=-1;refresh()
  say('已增加 '+(regions.length-past.at(-1).regions.length)+' 个建议框。请检查插图范围，删去误框后再识别。')
 }
 $('pressImport').onclick=()=>$('markFile').click()
 $('markFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return
  try{
   const a=parseRegions(await file.text(),p.w,p.h,Number(p.page||p.id)-1)
   for(const item of a)if(item.rows.length)item.imported=true
   remember()
   const replace=regions.length&&regions.every(r=>r.auto&&!r.rows.length)&&a.length>0
   if(replace)regions=a
   else regions.push(...a)
   selected=-1;refresh();say('已导入 '+a.length+' 个框。'+(replace?'已替换自动建议，可撤销。':''))
  }catch(err){say(err.message)}
 }
 $('pressExport').onclick=()=>download(new Blob([JSON.stringify(annotations(regions,p.w,p.h,p.key),null,2)],{type:'application/json'}),p.name+'-'+p.id+'-版面.json')
 async function applyLayout(apply,one,copy=false){
  if(busy)return
  const lang=$('pressLang').value,rects=protectedRects(regions)
  const part=!apply&&!one&&regions[selected]?.kind==='group'?nodes[selected]:null
  const text=(part?regions.slice(part.index+1,part.end):regions).filter(a=>a.kind==='column')
  if(one)pending.delete(one)
  else if(part)text.forEach(a=>pending.delete(a))
  else pending.clear()
  const news=p.engine==='报刊'
  if(!text.length&&(!apply||news&&!regions.length)){
   say('请先框选要识别的栏目。');return
  }
  const output=copy?structuredClone(regions):regions
  const jobs=copy?coarseJobs(p,lang,output):one?[one]:text.filter(a=>!a.reviewed&&!a.transcript&&(!apply||news&&(!a.rows.length||!a.imported&&a.mask!==maskKey(a,rects,lang))))
  if(part&&!jobs.length)return say('此组的文字框均已校改，无需重读。')
  if(copy&&!jobs.length)return say('没有需要细分的旧栏目。')
  if(copy){
   const template=paperLayout(p.paperSample,p.w,p.h)
   for(const job of jobs)job.box=template.find(t=>t.label===job.label).box
  }
  busy=true
  const controls=Array.from(dlg.querySelectorAll('button,select,input')).filter(el=>!el.disabled)
  controls.forEach(el=>el.disabled=true)
  try{
   if(jobs.length){
    const {parts,collect}=pressJobs(p,lang,jobs)
    const results=collect(await recognize(img,regions,lang,msg=>{say(msg);$('pressSave').textContent=msg},parts))
    if(!copy)remember()
    let total=0
    jobs.forEach((a,i)=>{
     const {rows,rules}=results[i]
     if(copy&&!rows.length)return
     if((a.transcript||a.reviewed)&&(!rows.length||rows.every(r=>r.text==='□')))return
     delete a.transcript;delete a.reviewed;delete a.imported;a.rows=rows;a.rules=rules;a.mask=maskKey(a,rects,lang)
     total+=rows.length
    })
    say('已识别 '+jobs.length+' 栏，共 '+total+' 行。')
   }
   if(apply)await save({regions:output,keep:$('pressKeep').checked,dir:$('pressDir').value,lang},copy)
  }catch(err){say('处理失败　'+err.message)}
  finally{$('pressSave').textContent=news?'识别并应用':'应用版面';busy=false;controls.forEach(el=>el.disabled=false);refresh()}
 }
 $('pressOCR').onclick=()=>applyLayout(false)
 $('pressCopy').onclick=()=>applyLayout(true,null,true)
 const pairLine=document.createElement('div')
 pairLine.className='pressLine'
 pairLine.innerHTML='<button id="pairPage">整版双读</button><button id="pairBox">此框双读</button>'
 $('pressOCR').parentElement.after(pairLine)
 const reopen=document.createElement('button')
 reopen.hidden=true;reopen.textContent='继续上次双读'
 pairLine.after(reopen)
 dlg.addEventListener('close',()=>{reopen.hidden=true;reopen.onclick=null})
 async function compare(one){
  if(busy||drag||path.length||running||pending.size)return say('请等待当前选区处理完毕。')
  busy=true
  const controls=[...dlg.querySelectorAll('button,select,input')].filter(el=>!el.disabled)
  controls.forEach(el=>el.disabled=true)
  try{
   const {runPair}=await import('./pair-desk.js')
   reopen.onclick=await runPair({img,p,regions,selected,end:nodes[selected]?.end,language:$('pressLang').value,say,one})
   reopen.hidden=false
  }catch(err){say(err.message)}
  finally{busy=false;controls.forEach(el=>el.disabled=false);refresh()}
 }
 $('pairPage').onclick=()=>compare(false)
 $('pairBox').onclick=()=>compare(true)
 dlg.oncancel=e=>{if(busy||path.length){e.preventDefault();resetPath();paint()}}
 $('pressCancel').onclick=()=>dlg.close()
 $('pressSave').onclick=()=>applyLayout(true)
}
