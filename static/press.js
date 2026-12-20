import './vendor/polygon.js'
import {combine} from './selection.mjs'
import {paperLayout,outlinePath} from './paper-layout.mjs'
import {protectedRects,maskKey} from './ocr-mask.mjs'
import {kinds,inside,clampBox,parseRegions,annotations} from './regions.mjs'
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
 const order=columns(p),protectedBoxes=p.press.regions.filter(a=>!['column','frame'].includes(a.kind))
 let next=p.proof.length+1
 const base=p.rows.filter(t=>!order.some(a=>(a.rows.length||a.mask)&&inside(t.box,a.box)))
 const result=[]
 for(const a of order){
  const list=a.rows.length?a.rows.map(r=>{const row={...r,at:next};next+=r.text.length+1;return row}):base.filter(t=>inside(t.box,a.box)&&!result.includes(t))
  const vertical=a.dir!=='h'
  list.sort((r,s)=>vertical?(a.dir==='v'?-1:1)*(r.box[0]-s.box[0])||r.box[1]-s.box[1]:r.box[1]-s.box[1]||r.box[0]-s.box[0])
  result.push(...list)
 }
 const active=[...result,...base.filter(t=>!result.includes(t))]
 p.rows=active.filter(t=>!(t.cells?.length?t.cells:[t.box]).every(box=>protectedBoxes.some(a=>inside(box,a.box))))
}
export function pageLayer(p,photo,canvas,project){
 if(!p.press){canvas.width=1;canvas.hidden=true;return}
 canvas.hidden=false
 if(!photo.complete||!photo.naturalWidth)return
 canvas.width=p.w;canvas.height=p.h
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='white';ctx.fillRect(0,0,p.w,p.h)
 if(p.press.keep){
  ctx.drawImage(photo,0,0)
  for(const r of p.rows)for(const [x,y,u,v] of r.projected||[r.box])ctx.fillRect(x,y,u-x,v-y)
 }
 const protectedAreas=protectedRects(p.press.regions)
 const lines=columns(p).flatMap(a=>a.mask===maskKey(a,protectedAreas,p.press.lang)?a.rules||[]:[])
 for(const box of [...protectedAreas,...lines]){
  const [x,y,u,v]=project(box)
  ctx.drawImage(photo,x,y,u-x,v-y,x,y,u-x,v-y)
 }
}
export function mountPress({getPage,save}){
 const dlg=$('pressEdit'),canvas=$('pressCanvas'),g=canvas.getContext('2d'),scroll=$('pressScroll')
 let p,img,regions,selected,kind,scale,drag,busy,past,future
 let action='',preview=false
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
  const column=regions[selected]?.kind==='column'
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
    selected=regions.length
    regions.push({...shape,kind:'column',rows:[],label:'',dir:$('pressDir').value})
   }else{
    Object.assign(a,shape,{rows:[],auto:false})
    delete a.mask;delete a.outline;delete a.rules;delete a.imported
   }
   resetPath();refresh();say('已更新文字区。可继续增减选区，或查看 OCR 预览。')
  }catch(e){say(e.message);resetPath();paint()}
 }
 for(const b of $('shapeMode').children)b.onclick=()=>{
  if(b.id==='pathDone')return finishShape()
  if(path.length)return say('请先闭合选区，或按 Esc 放弃。')
  if(b.dataset.shape)shaping=b.dataset.shape
  if(b.dataset.combine)op=b.dataset.combine
  tool('column');action='';modeUI()
  say(shaping==='lasso'?'点按画折线，按住拖动手绘。点起点、双击或回车闭合。退格撤点，Esc 取消。':op==='new'?'拖出新的矩形文字区。':'拖出矩形，修改当前文字区。')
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
  if(!pencil){cursor=pt;paint();return}
  if(shaping==='rect'){
   const [a,b]=pencil.start
   path=[[a,b],[pt[0],b],pt,[a,pt[1]]]
  }else if(Math.hypot(pt[0]-path.at(-1)[0],pt[1]-path.at(-1)[1])*scale>=2.5)path.push(pt)
  cursor=null;paint();modeUI()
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

 function refresh(){
  modeUI()
  action=''
  const a=regions[selected]
  $('pressOrder').replaceChildren(...regions.map((r,i)=>{
   const b=document.createElement('button')
   b.textContent=(i+1)+'　'+(r.label||kinds[r.kind])+(r.kind==='column'?'　'+({v:'竖右',vl:'竖左',h:'横'}[r.dir])+(r.rows.length?'　'+r.rows.length+' 行':''):'')
   b.setAttribute('aria-current',i===selected);b.onclick=()=>{selected=i;refresh();center(r.box)}
   return b
  }))
  if(a)$('pressType').value=a.kind
  $('pressTitle').hidden=a?.kind!=='column';$('pressItem').hidden=!a;$('pressLabel').value=a?.label||''
  if(a?.kind==='column')$('pressDir').value=a.dir
  $('pressUp').disabled=selected<=0;$('pressDown').disabled=selected>=regions.length-1
  $('pressUndo').disabled=!past.length;$('pressRedo').disabled=!future.length
  $('pressOrder').children[selected]?.scrollIntoView({block:'nearest'})
  paint()
 }
 function center([x,y,r,b]){
  scroll.scrollTo({left:(x+r)*scale/2-scroll.clientWidth/2,top:(y+b)*scale/2-scroll.clientHeight/2,behavior:'smooth'})
 }
 function paint(){
  const d=canvas.width/p.w
  g.setTransform(d,0,0,d,0,0);g.drawImage(img,0,0)
  if(preview){
   const rects=protectedRects(regions)
   g.fillStyle='white';g.fillRect(0,0,p.w,p.h)
   for(const column of regions){
    if(column.kind!=='column')continue
    const {c}=maskedColumn(img,column,rects)
    g.drawImage(c,column.box[0],column.box[1])
    c.width=0
   }
   return
  }
  const unit=1/scale
  regions.forEach(({box:[x,y,r,b],kind:k},i)=>{
   const color=i===selected?'#ae3820':k==='column'?'#156969':'#875914'
   g.fillStyle=color+(i===selected?'25':'12');g.fill(outlinePath(regions[i]),'evenodd')
   g.strokeStyle=color;g.lineWidth=(i===selected?2:1)*unit;g.stroke(outlinePath(regions[i]))
   if(k==='rule'&&i!==selected)return
   g.fillStyle=color;g.fillRect(x,y,22*unit,18*unit)
   g.font=12*unit+'px sans-serif';g.fillStyle='white';g.fillText(i+1,x+4*unit,y+13*unit)
   if(i===selected){g.fillStyle=color;g.fillRect(r-5*unit,b-5*unit,10*unit,10*unit)}
  })
  trace()
 }
 function zoom(amount){
  const fit=Math.min((scroll.clientWidth-22)/p.w,(scroll.clientHeight-22)/p.h)
  scale=amount?Math.min(Math.max(fit,4),Math.max(fit,scale*amount)):fit
  canvas.style.width=p.w*scale+'px';canvas.style.height=p.h*scale+'px';paint()
 }
 function tool(k){
  kind=k
  for(const b of $('pressKinds').children)b.setAttribute('aria-pressed',b.dataset.kind===k)
 }
 for(const [k,name] of Object.entries(kinds)){
  $('pressType').add(new Option(name,k))
  const b=document.createElement('button');b.dataset.kind=k;b.textContent=name;b.onclick=()=>{resetPath();shaping='rect';op='new';selected=-1;tool(k);refresh();say('拖动框选'+name+'。选中框右下角可调整尺寸。')}
  $('pressKinds').append(b)
 }
 $('layoutBtn').onclick=async()=>{
  resetPath();shaping='rect';op='new'
  preview=false;$('pressPreview').setAttribute('aria-pressed','false')
  p=getPage();img=new Image();img.src=p.url;await img.decode()
  regions=structuredClone(p.press?.regions||[]);selected=-1;past=[];future=[];busy=false;drag=null
  $('pressKeep').checked=p.press?.keep??true;$('pressDir').value=p.press?.dir||'v';$('pressLang').value=p.press?.lang||p.lang||'chi_tra'
  if(!$('pressLang').value)$('pressLang').value='chi_sim'
  if(!p.press&&!$('pressLang').value.startsWith('chi'))$('pressDir').value='h'
  $('pressSave').textContent=p.engine==='报刊'?'识别并应用':'应用版面'
  $('pressOCR').textContent=p.engine==='报刊'?'重新识别':'识别栏目'
  canvas.width=p.w;canvas.height=p.h;tool('column')
  dlg.showModal();zoom();refresh()
  if(p.engine==='报刊'&&!p.press&&!regions.length){
   regions=paperLayout(p.paperSample,p.w,p.h)
   if(!regions.length)analyse()
   else{
    $('pressDir').value='h';refresh()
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
 $('pressMore').onclick=()=>zoom(1.3);$('pressLess').onclick=()=>zoom(.77);$('pressFit').onclick=()=>zoom()
 const point=e=>{
  const rect=canvas.getBoundingClientRect()
  return [Math.round((e.clientX-rect.left)*p.w/rect.width),Math.round((e.clientY-rect.top)*p.h/rect.height)].map((v,i)=>Math.min(i?p.h:p.w,Math.max(0,v)))
 }
 for(const [id,hint] of [['splitX','在选区内点击左右分栏的位置。'],['splitY','在选区内点击上下分栏的位置。'],['mergeBox','点击要合并的相邻区域。']]){
  $(id).onclick=()=>{action=id;say(hint)}
 }
 const hit=([x,y])=>regions.findLastIndex(a=>g.isPointInPath(outlinePath(a),x,y,'evenodd'))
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
  const [x,y]=point(e),a=regions[selected],box=a?.box
  if(action&&a){
   if(a.polygons||a.outline){action='';say('不规则文字区请用叠加或减去调整边界。');return}
   const op=action;action=''
   const [l,t,r,b]=box
   if(op==='mergeBox'){
    const index=hit([x,y]),other=regions[index]
    if(other?.polygons||other?.outline){say('不规则文字区请用叠加调整边界。');return}
    if(!other||index===selected||other.kind==='rule'){say('请选择另一个区块。');return}
    const [u,v,m,n]=other.box
    const joined=[Math.min(l,u),Math.min(t,v),Math.max(r,m),Math.max(b,n)]
    if(regions.some(z=>z!==a&&z!==other&&z.kind!=='rule'&&inside(z.box,joined))){say('合并范围内还有其他板块，请先调整边界。');return}
    remember();delete a.polygons;delete a.outline;a.box=joined;a.auto=false;a.rows=[]
    regions.splice(index,1);selected=regions.indexOf(a)
   }else{
    const along=op==='splitX'
    if(!inside([x,y,x,y],box)||(along?Math.min(x-l,r-x):Math.min(y-t,b-y))<5){say('切分位置离边界太近。');return}
    const parts=along?[[l,t,x,b],[x,t,r,b]]:[[l,t,r,y],[l,y,r,b]]
    if(along&&a.dir==='v')parts.reverse()
    remember()
    regions.splice(selected,1,...parts.map(box=>({...a,uid:undefined,polygons:undefined,outline:undefined,auto:false,box,rows:[]})))
   }
   refresh();say('范围已调整，请重新识别栏目。');return
  }
  const resize=box&&Math.hypot(x-box[2],y-box[3])*scale<13
  const move=!resize&&box&&g.isPointInPath(outlinePath(a),x,y,'evenodd')&&!e.shiftKey
  drag={before:copy(),start:[x,y],resize,move,box,id:e.pointerId}
  canvas.setPointerCapture(e.pointerId)
 }
 canvas.onpointermove=e=>{
  if(pencil||path.length)return pathMove(e)
  if(!drag||drag.id!==e.pointerId)return
  const [x,y]=point(e),[a,b]=drag.start,[l,t,r,v]=drag.box||[]
  if(!drag.changed&&Math.hypot(x-a,y-b)*scale<4)return
  const dx=Math.min(p.w-r,Math.max(-l,x-a)),dy=Math.min(p.h-v,Math.max(-t,y-b))
  const box=clampBox(drag.resize?[l,t,x,y]:drag.move?[l+dx,t+dy,r+dx,v+dy]:[Math.min(x,a),Math.min(y,b),Math.max(x,a),Math.max(y,b)],p.w,p.h)
  if(!box)return
  if(!drag.changed&&!drag.resize&&!drag.move){
   selected=regions.length;regions.push({kind,label:'',dir:$('pressDir').value,rows:[]})
  }
  drag.changed=true;regions[selected].box=box;paint()
 }
 canvas.onpointerup=e=>{
  if(pencil){
   pencil=null
   if(shaping==='rect'){if(path.length>=3)finishShape();else{resetPath();paint()}}
   else if(path.length>=3&&Math.hypot(path.at(-1)[0]-path[0][0],path.at(-1)[1]-path[0][1])*scale<5)finishShape()
   return
  }
  if(!drag||drag.id!==e.pointerId)return
  if(drag.changed){
   regions[selected].auto=false
   past.push(drag.before);if(past.length>32)past.shift();future=[]
   if(regions[selected].rows.length){regions[selected].rows=[];say('范围变化，请重新识别本栏。')}
  }else selected=hit(point(e))
  drag=null;refresh()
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
  if(a.auto)a.label=''
  a.auto=false
  if(a.kind==='column')a.dir=$('pressDir').value
  refresh()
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
  if(!$('pressLang').value.startsWith('chi')&&!regions.some(a=>a.kind==='column'))$('pressDir').value='h'
 }
 $('pressDir').onchange=e=>{if(regions[selected]?.kind==='column'){remember();regions[selected].auto=false;regions[selected].dir=e.target.value;refresh()}}
 for(const [id,shift] of [['pressUp',-1],['pressDown',1]])$(id).onclick=()=>{
  remember();const a=regions.splice(selected,1)[0];a.auto=false;selected+=shift;regions.splice(selected,0,a);refresh()
 }
 $('pressRemove').onclick=()=>{if(selected>=0){remember();regions.splice(selected,1);selected=-1;refresh()}}
 dlg.addEventListener('click',e=>{
  if(path.length&&!['pressCanvas','pathDone','pressCancel','pressMore','pressLess','pressFit'].includes(e.target.id)){
   e.stopImmediatePropagation();e.preventDefault();say('先闭合当前选区，或按 Esc 取消。')
  }
 },true)
 dlg.onkeydown=e=>{
  if(pathKey(e)){e.preventDefault();return}
  if(e.target.matches('input,select')||busy)return
  if(action&&e.key==='Escape'){e.preventDefault();action='';say('已取消。');return}
  if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();$(e.shiftKey||e.key.toLowerCase()==='y'?'pressRedo':'pressUndo').click()}
  if(e.key==='Delete')$('pressRemove').click()
 }
 function analyse(){
  const c=document.createElement('canvas')
  const z=Math.min(1,1800/Math.max(p.w,p.h)),w=c.width=Math.round(p.w*z),h=c.height=Math.round(p.h*z)
  c.getContext('2d',{willReadFrequently:true}).drawImage(img,0,0,w,h)
  const result=blocks(c.getContext('2d').getImageData(0,0,w,h).data,w,h)
  remember()
  $('pressDir').value=result.dir
  const manual=regions.filter(r=>!r.auto||r.rows.length)
  const next=[...result.regions,...result.rules].map(a=>({...a,auto:true,label:a.label||'',rows:[],
   box:a.box.map((v,i)=>Math.round(v*(i%2?p.h/h:p.w/w)))}))
  const combined=next.filter(r=>!manual.some(a=>a.kind!=='rule'&&(inside(r.box,a.box)||inside(a.box,r.box))))
  for(const a of manual)combined.splice(regions.indexOf(a),0,a)
  regions=combined
  selected=-1;refresh()
  const n=regions.filter(r=>r.kind==='column').length,m=regions.filter(r=>r.kind==='image'||r.kind==='heading').length
  say('文字区 '+n+'　图像及报头 '+m+'　'+(result.dir==='h'?'横排':'竖排右起')+'。单击调整，确认后识别栏目。')
 }
 $('pressAuto').onclick=()=>{
  if(p.engine==='报刊')return analyse()
  remember()
  const candidates=detect(img,p.rows,$('pressDir').value==='v')
  const has=regions.some(r=>r.kind==='column')
  for(const r of candidates){
   if(r.kind==='column'){if(has)continue;r.dir=$('pressDir').value}
   if(!regions.some(a=>a.kind===r.kind&&inside(r.box,a.box)))regions.push(r)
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
   remember();regions.push(...a);selected=-1;refresh();say('已导入 '+a.length+' 个框。')
  }catch(err){say(err.message)}
 }
 $('pressExport').onclick=()=>download(new Blob([JSON.stringify(annotations(regions,p.w,p.h,p.key),null,2)],{type:'application/json'}),p.name+'-'+p.id+'-版面.json')
 async function applyLayout(apply){
  if(busy)return
  const lang=$('pressLang').value,rects=protectedRects(regions)
  const text=regions.filter(a=>a.kind==='column')
  const news=p.engine==='报刊'
  if(!text.length&&(!apply||news&&!regions.length)){
   say('请先框选要识别的栏目。');return
  }
  const jobs=text.filter(a=>!apply||news&&(!a.rows.length||!a.imported&&a.mask!==maskKey(a,rects,lang)))
  busy=true
  const controls=Array.from(dlg.querySelectorAll('button,select,input')).filter(el=>!el.disabled)
  controls.forEach(el=>el.disabled=true)
  try{
   if(jobs.length){
    const results=await recognize(img,regions,lang,msg=>{say(msg);$('pressSave').textContent=msg},jobs)
    remember()
    let total=0
    jobs.forEach((a,i)=>{
     const {rows,rules}=results[i]
     delete a.imported;a.rows=rows;a.rules=rules;a.mask=maskKey(a,rects,lang)
     total+=rows.length
    })
    say('已识别 '+jobs.length+' 栏，共 '+total+' 行。')
   }
   if(apply)await save({regions,keep:$('pressKeep').checked,dir:$('pressDir').value,lang})
  }catch(err){say('处理失败　'+err.message)}
  finally{$('pressSave').textContent=news?'识别并应用':'应用版面';busy=false;controls.forEach(el=>el.disabled=false);refresh()}
 }
 $('pressOCR').onclick=()=>applyLayout(false)
 dlg.oncancel=e=>{if(busy||path.length){e.preventDefault();resetPath();paint()}}
 $('pressCancel').onclick=()=>dlg.close()
 $('pressSave').onclick=()=>applyLayout(true)
}
