import {kinds,inside,clampBox,parseRegions,annotations} from './regions.mjs'
import {cut,detect,recognize} from './press-ocr.js'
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
 const base=p.rows.filter(t=>!order.some(a=>a.rows.length&&inside(t.box,a.box)))
 const result=[]
 for(const a of order){
  const list=a.rows.length?a.rows.map(r=>{const row={...r,at:next};next+=r.text.length+1;return row}):base.filter(t=>inside(t.box,a.box)&&!result.includes(t))
  const vertical=a.dir!=='h'
  list.sort((r,s)=>vertical?(a.dir==='v'?-1:1)*(r.box[0]-s.box[0])||r.box[1]-s.box[1]:r.box[1]-s.box[1]||r.box[0]-s.box[0])
  result.push(...list)
 }
 const active=[...result,...base.filter(t=>!result.includes(t))]
 p.rows=active.filter(t=>!protectedBoxes.some(a=>inside(t.box,a.box)))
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
 for(const a of p.press.regions){
  if(a.kind==='column')continue
  const [x,y,u,v]=project(a.box)
  ctx.save();ctx.beginPath();ctx.rect(x,y,u-x,v-y)
  if(a.kind==='frame'){
   const t=Math.min((u-x)/3,(v-y)/3,Math.max(5,Math.min(u-x,v-y)*.06))
   ctx.rect(x+t,y+t,u-x-2*t,v-y-2*t)
  }
  ctx.clip('evenodd');ctx.drawImage(photo,0,0);ctx.restore()
 }
}
export function mountPress({getPage,save}){
 const dlg=$('pressEdit'),canvas=$('pressCanvas'),g=canvas.getContext('2d'),scroll=$('pressScroll')
 let p,img,regions,selected,kind,scale,drag,busy,past,future
 const say=t=>$('pressMsg').textContent=t
 const copy=()=>structuredClone({regions,selected,keep:$('pressKeep').checked})
 function remember(){past.push(copy());if(past.length>32)past.shift();future=[]}
 function history(from,to){
  if(!from.length||busy||drag)return
  to.push(copy());const h=from.pop();regions=h.regions;selected=h.selected;$('pressKeep').checked=h.keep;refresh()
 }
 function refresh(){
  const a=regions[selected]
  $('pressOrder').replaceChildren(...regions.map((r,i)=>{
   const b=document.createElement('button')
   b.textContent=(i+1)+'　'+(r.label||kinds[r.kind])+(r.kind==='column'?'　'+({v:'竖右',vl:'竖左',h:'横'}[r.dir])+(r.rows.length?'　'+r.rows.length+' 行':''):'')
   b.setAttribute('aria-current',i===selected);b.onclick=()=>{selected=i;refresh();center(r.box)}
   return b
  }))
  $('pressItem').hidden=!a;$('pressLabel').value=a?.label||''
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
  const unit=1/scale
  regions.forEach(({box:[x,y,r,b],kind:k},i)=>{
   const color=i===selected?'#ae3820':k==='column'?'#156969':'#875914'
   g.fillStyle=color+(i===selected?'25':'12');g.fillRect(x,y,r-x,b-y)
   g.strokeStyle=color;g.lineWidth=(i===selected?2:1)*unit;g.strokeRect(x,y,r-x,b-y)
   g.fillStyle=color;g.fillRect(x,y,22*unit,18*unit)
   g.font=12*unit+'px sans-serif';g.fillStyle='white';g.fillText(i+1,x+4*unit,y+13*unit)
   if(i===selected){g.fillStyle=color;g.fillRect(r-5*unit,b-5*unit,10*unit,10*unit)}
  })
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
  const b=document.createElement('button');b.dataset.kind=k;b.textContent=name;b.onclick=()=>{selected=-1;tool(k);refresh();say('拖动框选'+name+'。选中框右下角可调整尺寸。')}
  $('pressKinds').append(b)
 }
 $('layoutBtn').onclick=async()=>{
  p=getPage();img=new Image();img.src=p.url;await img.decode()
  regions=structuredClone(p.press?.regions||[]);selected=-1;past=[];future=[];busy=false;drag=null
  $('pressKeep').checked=p.press?.keep??true;$('pressDir').value=p.press?.dir||'v';$('pressLang').value=p.press?.lang||'chi_tra'
  canvas.width=p.w;canvas.height=p.h;tool('column')
  dlg.showModal();zoom();refresh()
  say('拖动框选，双击选中。可导入 ALTO、PAGE、hOCR、IIIF、网页热点或矩形 JSON。')
 }
 $('pressMore').onclick=()=>zoom(1.3);$('pressLess').onclick=()=>zoom(.77);$('pressFit').onclick=()=>zoom()
 const point=e=>{
  const rect=canvas.getBoundingClientRect()
  return [Math.round((e.clientX-rect.left)*p.w/rect.width),Math.round((e.clientY-rect.top)*p.h/rect.height)]
 }
 const hit=([x,y])=>regions.findLastIndex(({box:[l,t,r,b]})=>x>=l&&y>=t&&x<=r&&y<=b)
 canvas.ondblclick=e=>{selected=hit(point(e));refresh()}
 canvas.onpointerdown=e=>{
  if(drag||busy||e.button!==0||e.detail>1)return
  const [x,y]=point(e),a=regions[selected],box=a?.box
  const resize=box&&Math.hypot(x-box[2],y-box[3])*scale<13
  const move=!resize&&box&&inside([x,y,x,y],box)&&!e.shiftKey
  drag={before:copy(),start:[x,y],resize,move,box,id:e.pointerId}
  canvas.setPointerCapture(e.pointerId)
 }
 canvas.onpointermove=e=>{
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
  if(!drag||drag.id!==e.pointerId)return
  if(drag.changed){
   past.push(drag.before);if(past.length>32)past.shift();future=[]
   if(regions[selected].rows.length){regions[selected].rows=[];say('范围变化，请重新识别本栏。')}
  }else selected=hit(point(e))
  drag=null;refresh()
 }
 canvas.onpointercancel=canvas.onlostpointercapture=()=>{
  if(drag){regions=drag.before.regions;selected=drag.before.selected;drag=null;refresh()}
 }
 $('pressUndo').onclick=()=>history(past,future);$('pressRedo').onclick=()=>history(future,past)
 $('pressLabel').onchange=e=>{if(regions[selected]){remember();regions[selected].label=e.target.value;refresh()}}
 $('pressDir').onchange=e=>{if(regions[selected]?.kind==='column'){remember();regions[selected].dir=e.target.value;refresh()}}
 for(const [id,shift] of [['pressUp',-1],['pressDown',1]])$(id).onclick=()=>{
  remember();const a=regions.splice(selected,1)[0];selected+=shift;regions.splice(selected,0,a);refresh()
 }
 $('pressRemove').onclick=()=>{if(selected>=0){remember();regions.splice(selected,1);selected=-1;refresh()}}
 dlg.onkeydown=e=>{
  if(e.target.matches('input,select')||busy)return
  if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();$(e.shiftKey||e.key.toLowerCase()==='y'?'pressRedo':'pressUndo').click()}
  if(e.key==='Delete')$('pressRemove').click()
 }
 $('pressAuto').onclick=()=>{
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
   remember();regions.push(...a);selected=-1;refresh();say('已导入 '+a.length+' 个框。多边形取外接矩形。')
  }catch(err){say(err.message)}
 }
 $('pressExport').onclick=()=>download(new Blob([JSON.stringify(annotations(regions,p.w,p.h,p.key),null,2)],{type:'application/json'}),p.name+'-'+p.id+'-版面.json')
 $('pressOCR').onclick=async()=>{
  if(!regions.some(a=>a.kind==='column')){remember();regions.push({kind:'column',box:[0,0,p.w,p.h],dir:$('pressDir').value,label:'',rows:[]})}
  busy=true;dlg.querySelectorAll('button,select,input').forEach(b=>b.disabled=true)
  try{
   const results=await recognize(img,regions,$('pressLang').value,say)
   remember();let total=0
   regions.filter(a=>a.kind==='column').forEach((a,i)=>{if(results[i].length){a.rows=results[i];total+=a.rows.length}})
   say('识别出 '+total+' 行。未识别出文字的栏目保留已有结果。')
  }catch(err){say('识别失败　'+err.message)}
  finally{busy=false;dlg.querySelectorAll('button,select,input').forEach(b=>b.disabled=false);refresh()}
 }
 dlg.oncancel=e=>{if(busy)e.preventDefault()}
 $('pressCancel').onclick=()=>dlg.close()
 $('pressSave').onclick=async()=>{
  $('pressSave').disabled=true
  try{await save({regions,keep:$('pressKeep').checked,dir:$('pressDir').value,lang:$('pressLang').value})}
  catch(err){say(err.message)}
  finally{$('pressSave').disabled=false}
 }
}
