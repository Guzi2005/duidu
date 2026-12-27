import {hierarchy} from './region-tree.mjs'
import {columns,mountPress,arrange,download,pageLayer} from './press.js'
import {inside} from './regions.mjs'
import {cut} from './press-ocr.js'
let activeClip=null,sectionBox=null
function projectRegion(box){
 const p=page.cleanup
 if(!p||!(p.flat||p.tilt||hasQuad(p))||!displayURL)return box
 const [x,y,r,b]=box,g=geometry(page.w,page.h,p)
 const pts=[[x,y],[x,b],[r,y],[r,b]].map(v=>g.forward(...v)),xs=pts.map(a=>a[0]),ys=pts.map(a=>a[1])
 return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
}
function clipSheets(){
 sectionBox=activeClip?projectRegion(activeClip.box):null
 for(const el of panes){
  if(!sectionBox){el.style.clipPath='';continue}
  const [x,y,r,b]=sectionBox
  el.style.clipPath='inset('+[y,page.w-r,page.h-b,x].map(v=>v+'px').join(' ')+')'
 }
}
function selectClip(a){
 activeClip=a;clipSheets()
 const regionIndex=columns(page).indexOf(a)
 rows=a?page.rows.filter(r=>r.regionIndex!=null?r.regionIndex===regionIndex:inside(r.orig||r.box,a.box)):page.rows
 undo=[];redoEdits=[];pick(rows.length?0:-1,-1,false);fit()
 syncClipActions()
}
function side(open){
 $('clippings').hidden=!open
 $('clipToggle').setAttribute('aria-expanded',open)
 if(mode==='fit')fit()
}
$('clipToggle').onclick=()=>side($('clippings').hidden)
$('clipClose').onclick=()=>side(false)
import {tiles,plan,compose,stitchRows} from './stitch.mjs'
import {recognize} from './press-ocr.js'
let currentTile=null,dragged=null,selectionId=0
const joinDialog=$('stitch')
async function showTile(t,img){
 const base=batch[index],request=++selectionId
 if(t?.a){
  const c=compose(img,t),rs=stitchRows(base.rows,t),n=index
  const blob=await new Promise(resolve=>c.toBlob(resolve))
   if(!blob)throw Error('无法生成拼接图')
   if(request!==selectionId||index!==n||batch[n]!==base)return
   openPage(n,{...base,joined:t,key:base.key+'/join/'+t.id,cleanup:null,url:URL.createObjectURL(blob),image:blob,w:c.width,h:c.height,
    name:t.label,rows:rs,press:{regions:[],keep:true}})
 }else{
  if(page.joined)openPage(index)
  currentTile=t
  selectClip(t?columns(page).find(a=>a.uid===t.id):null)
 }
 if(innerWidth<=900)side(false)
}
function syncClipActions(){
 $('clipName').disabled=!currentTile
 $('clipPair').disabled=!currentTile||$('clipList').querySelectorAll('.clip').length<3
 for(const el of $('clipList').querySelectorAll('.clip'))el.setAttribute('aria-current',String(el.dataset.key===(currentTile?.id||'')))
}
async function downloadClip(){
 const t=currentTile
 if(t)compose(await loadScan(batch[index]),t).toBlob(blob=>download(blob,t.label+'.png'))
}
function thumbnails(){
 const p=page,base=batch[index],list=$('clipList')
 selectionId++;currentTile=p.joined||null;dragged=null
 const items=base.press?tiles(base.press):[]
 list.classList.remove('dragging');list.replaceChildren();syncClipActions()
 side(!!items.length&&innerWidth>900)
 loadScan(base).then(img=>{
  if(page!==p)return
  let pairing=null
  $('clipName').onclick=()=>editTiles(base,img,currentTile)
  $('clipPair').onclick=()=>{
   pairing=pairing?null:currentTile
   $('clipPair').textContent=pairing?'取消拼接':'拼接'
   if(pairing)notify('选择另一栏，接在当前栏目下方')
  }
  $('clipPair').textContent='拼接'
  const parents=new Map(),groups=new Map()
  if(base.press?.regions.some(r=>r.kind==='group')){
   for(const n of hierarchy(base.press.regions))parents.set(n.item.uid,n.parent)
  }
  function section(parent){
   if(!parent)return list
   if(groups.has(parent))return groups.get(parent)
   const group=document.createElement('details'),title=document.createElement('summary')
   group.className='clipBranch';group.open=true
   title.textContent=parent.number+'　'+(parent.item.label||'分组')
   group.append(title);section(parent.parent).append(group)
   groups.set(parent,group)
   return group
  }
  for(const t of [null,...items]){
   const btn=document.createElement('button');btn.className='clip';btn.dataset.key=t?.id||''
   btn.append(t?compose(img,t,220):cut(img,[0,0,base.w,base.h],220),t?t.label:'整版')
   btn.onclick=async()=>{
    if(pairing&&t&&pairing!==t){
     const target=pairing;pairing=null;$('clipPair').textContent='拼接'
     editTiles(base,img,target,t);return
    }
    pairing=null;$('clipPair').textContent='拼接'
    try{await showTile(t,img)}catch(e){notify(e.message)}
   }
   if(t){
    btn.draggable=true;btn.title='拖到另一栏上拼接'
    btn.ondragstart=e=>{dragged=t;list.classList.add('dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',t.id)}
    btn.ondragend=()=>{dragged=null;list.classList.remove('dragging');for(const b of list.querySelectorAll('.over'))b.classList.remove('over')}
    btn.ondragover=e=>{if(dragged&&dragged!==t){e.preventDefault();e.dataTransfer.dropEffect='move';btn.classList.add('over')}}
    btn.ondragleave=e=>{if(!btn.contains(e.relatedTarget))btn.classList.remove('over')}
    btn.ondrop=e=>{
     e.preventDefault();btn.classList.remove('over')
     if(!dragged||dragged===t)return
     pairing=null;$('clipPair').textContent='拼接'
     editTiles(base,img,t,dragged);dragged=null
    }
   }
   let target=t;while(target?.a)target=target.a
   section(parents.get(target?.id)).append(btn)
  }
  syncClipActions()
 }).catch(()=>notify('缩略图读取失败'))
}
function editTiles(base,img,target,source){
 const name=$('joinName'),sheet=$('joinSheet'),stage=$('joinStage'),mark=$('joinBox')
 const tip=msg=>$('joinTip').textContent=msg
 const model=source?{a:target,b:source,dir:'down',id:crypto.randomUUID()}:target
 let preview,area,start,busy=false
 const directions=[...$('joinDirections').children]
 const hint='可直接改名，或在预览上拖框后点 OCR。未框选时自动取首行。'
 $('joinChoices').hidden=!source
 $('joinSplit').hidden=!!source||!target.a
 $('joinTitle').textContent=source?'拼接栏目':'栏目名称'
 $('joinSave').textContent=source?'确认拼接':'保存'
 function naming(t){
  name.value=t.label
  name.oninput()
 }
 name.oninput=()=>{
  $('joinTarget').setAttribute('aria-pressed',name.value===target.label)
  $('joinSource').setAttribute('aria-pressed',name.value===source?.label&&name.value!==target.label)
 }
 $('joinTarget').textContent=target.label;$('joinSource').textContent=source?.label||''
 $('joinTarget').onclick=()=>naming(target);$('joinSource').onclick=()=>naming(source)
 naming(target)
 function resize(){
  const z=Math.min((stage.clientWidth-30)/preview.width,(stage.clientHeight-30)/preview.height)
  preview.style.width=Math.max(1,preview.width*z)+'px'
 }
 function render(){
  area=start=null;mark.hidden=true;tip(hint)
  for(const b of directions)b.setAttribute('aria-pressed',b.dataset.where===model.dir)
  preview=compose(img,model,1600)
  sheet.replaceChildren(preview,mark);resize()
  const point=e=>{
   const b=preview.getBoundingClientRect()
   return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height].map(v=>Math.max(0,Math.min(1,v)))
  }
  preview.onpointerdown=e=>{if(busy)return;start=point(e);area=null;mark.hidden=true;preview.setPointerCapture(e.pointerId)}
  preview.onpointermove=e=>{
   if(!start)return
   const [a,b]=start,[x,y]=point(e)
   area=[Math.min(x,a),Math.min(y,b),Math.max(x,a),Math.max(y,b)]
   Object.assign(mark.style,{left:100*area[0]+'%',top:100*area[1]+'%',width:100*Math.abs(x-a)+'%',height:100*Math.abs(y-b)+'%'})
   mark.hidden=false
  }
  preview.onpointerup=preview.onpointercancel=()=>{start=null;if(mark.offsetWidth<4||mark.offsetHeight<4){mark.hidden=true;area=null}}
 }
 for(const b of directions)b.onclick=()=>{model.dir=b.dataset.where;render()}
 function lock(v){
  busy=v
  for(const b of joinDialog.querySelectorAll('button,input'))b.disabled=v
 }
 joinDialog.oncancel=e=>{if(busy)e.preventDefault()}
 $('joinCancel').onclick=()=>joinDialog.close()
 $('joinOcr').onclick=async()=>{
  lock(true)
  try{
   const first=plan(model).parts[0]
   const rows=stitchRows(base.rows,model)
   let title=!area&&rows.find(r=>inside(r.box,[0,0,first.box[2]-first.box[0],first.box[3]-first.box[1]])&&r.value.trim())?.value
   if(!title){
    const c=compose(img,model)
    const box=area?area.map((v,i)=>Math.round(v*(i%2?c.height:c.width))):[0,0,first.box[2]-first.box[0],first.box[3]-first.box[1]]
    const part=plan(model).parts.find(p=>inside(box,[p.x,p.y,p.x+p.box[2]-p.box[0],p.y+p.box[3]-p.box[1]]))
    const [result]=await recognize(c,[{kind:'column',box,dir:part?.dir||first.dir}],base.press.lang||base.lang||'chi_tra',tip)
    title=result.rows.slice(0,area?5:1).map(r=>r.text).join(!(base.press.lang||base.lang||'chi').startsWith('chi')?' ':'')
   }
   if(!title?.trim())return tip('未识别到标题，请重新框选或直接输入。')
   name.value=Array.from(title.trim()).slice(0,100).join('');name.oninput();tip('请核对识别出的栏目名。')
  }catch(e){tip(e.message)}finally{lock(false);name.focus()}
 }
 async function save(split){
  const label=name.value.trim()
  if(!split&&!label)return tip('请输入栏目名。')
  lock(true)
  try{
   const layout=structuredClone(base.press)
   layout.joins??=[]
   if(split)layout.joins=layout.joins.filter(j=>j.id!==target.id)
   else if(source){
    const {w,h}=plan(model)
    if(w>16384||h>16384||w*h>48000000)throw Error('拼接图过大，请换个方向。')
    layout.joins.push({id:model.id,label,target:target.id,source:source.id,dir:model.dir})
   }else (target.a?layout.joins.find(j=>j.id===target.id):layout.regions.find(r=>r.uid===target.id)).label=label
   const book=await shelf('get',bookId)
   if(!book?.[index]||book[index].key!==base.key)throw Error('原页已变更，请重新打开。')
   if(JSON.stringify(book[index].press.regions.map(r=>r.box))!==JSON.stringify(layout.regions.map(r=>r.box))||JSON.stringify(book[index].press.joins||[])!==JSON.stringify(base.press.joins||[]))throw Error('其他窗口已修改版面，请刷新后再试。')
   book[index].press=layout
   await shelf('put',bookId,book)
   base.press=layout
   const next=tiles(layout).find(t=>t.id===(split?target.a.id:model.id))
   if(!next?.a)openPage(index)
   if(next)await showTile(next,img)
   joinDialog.close()
  }catch(e){tip(e.message)}finally{lock(false)}
 }
 $('joinSplit').onclick=()=>save(true)
 $('joinSave').onclick=()=>save(false)
 joinDialog.showModal();render()
 const observer=new ResizeObserver(resize);observer.observe(stage)
 joinDialog.onclose=()=>observer.disconnect()
}
import {mountBank} from './bank-desk.js'
const measuredType=new WeakMap()
const bank=mountBank({
 get:()=>{
  const base=batch[index]
  return {base,key:storeKey(base),columns:columns(base),plans:()=>measuredType.get(base)||printPlan}
 },
 edit:(item,value)=>{
  const source=batch[index].rows[item.line]
  let line=rows.findIndex(r=>(r.sourceRow||r)===source)
  if(line<0){
   if(page.joined)openPage(index)
   else selectClip(null)
   line=item.line
  }
  const chars=Array.from(source.value)
  chars[item.j]=value
  pick(line,item.j,false);change(chars.join(''),true)
 },
 redraw:draw,download,notice:notify
})
function prepareType(ctx){
 if(!pendingType)return printPlan
 const source=page.joined?batch[index]:page
 // Cap work even when many imported rectangles overlap.
 let remaining=Math.min(30000000,source.w*source.h*2)
 const read=ctx&&!page.joined&&!displayURL?(x,y,w,h)=>{
  if(w*h>remaining)return
  remaining-=w*h
  return ctx.getImageData(x,y,w,h).data
 }:null
 const plan=measuredType.get(source)??pressPlan(source.rows,columns(source),source.press.lang||source.lang,read)
 if(read)measuredType.set(source,plan)
 printPlan=plan
 if(page.joined){
  printPlan=new Map()
  for(const r of rows){
   const type=plan.get(r.sourceRow)
   if(!type)continue
   const shift=b=>b.map((v,i)=>v+r.orig[i%2]-(r.sourceRow.orig||r.sourceRow.box)[i%2])
   printPlan.set(r,{...type,cells:type.cells?.map(shift),mask:type.mask?.map(shift)})
  }
 }
 pendingType=false
 draw();inspect()
 return printPlan
}
$('photo').addEventListener('error',()=>prepareType())
$('photo').addEventListener('load',()=>{
 if(!page)return
 clipSheets()
 pageLayer(page,$('photo'),$('facsimile'),pageForward(),prepareType)
 bank.restore()
 if(activeClip&&mode==='fit')fit()
})
mountPress({getPage:()=>{if(page.joined)openPage(index);return page},save:async (layout,fork=false)=>{
 const book=await shelf('get',bookId)
 if(!book?.[index])throw Error('原书已移除，无法保存')
 const next=book[index],target=fork?crypto.randomUUID():bookId
 if(fork){
  next.id='001';next.key=target+'-001';next.name=next.name+' · 细分重读'
 }
 layout.joins=page.press?.joins||[]
 next.press=layout
 const copy=structuredClone(next);arrange(copy)
 const draftKey=storeKey(copy)
 const previous=JSON.parse(localStorage.getItem(draftKey)||'{}')
 const key=r=>JSON.stringify([r.orig||r.box,r.text])
 const map=new Map(page.rows.map(r=>[key(r),r]))
 const edits=[]
 for(const r of copy.rows){
  const old=map.get(key(r))
  if(old)edits.push([r.at,old.value,[...old.checked]])
  else{
   const prior=previous.edits?.find(e=>e[0]===r.at)
   if(prior)edits.push(prior)
  }
 }
 if(edits.length)localStorage.setItem(draftKey,JSON.stringify({edits}))
 await shelf('put',target,fork?[next]:book)
 if(fork){location.assign('/read?copy=1#'+target);return}
 sessionStorage.setItem('layoutReturn/'+bookId,String(index))
 location.reload()
}})

import {openStudio} from './studio.js'
import {areas,stencil} from './restore.mjs'
function pageForward(){
 const p=page.cleanup
 if(displayURL&&p&&(p.flat||p.tilt||hasQuad(p)))return geometry(page.w,page.h,p).forward
}
function protectedText(right){
 if(!page.press)return right
 const {include,exclude}=areas(page.press,pageForward())
 const paths=arr=>arr.map(d=>'<path fill-rule="evenodd" d="'+d+'"/>').join('')
 return '<defs><mask id="typeMask" maskUnits="userSpaceOnUse" x="0" y="0" width="'+page.w+'" height="'+page.h+'"><g fill="white">'+(include.length?paths(include):'<rect width="100%" height="100%"/>')+'</g><g fill="black">'+paths(exclude)+'</g></mask></defs><g mask="url(#typeMask)">'+right+'</g>'
}
async function proofInk(){
 await bank.ready()
 const source=$('right').querySelector('svg'),out=getCanvas(page.w,page.h),ctx=out.getContext('2d')
 await document.fonts.ready
 for(const image of source.querySelectorAll('image[data-stamp]'))bank.paint(ctx,image)
 for(const glyph of source.querySelectorAll('text')){
  const font=getComputedStyle(glyph)
  ctx.fillStyle='#111';ctx.textAlign=glyph.getAttribute('text-anchor')==='middle'?'center':'left';ctx.font=font.fontSize+' '+font.fontFamily
  const args=[glyph.textContent,+glyph.getAttribute('x'),+glyph.getAttribute('y')]
  ctx.save()
  const m=glyph.transform.baseVal.consolidate()?.matrix
  if(m)ctx.transform(m.a,m.b,m.c,m.d,m.e,m.f)
  if(glyph.hasAttribute('textLength')){
   ctx.translate(args[1],0);args[1]=0
   ctx.scale(+glyph.getAttribute('textLength')/Math.max(.01,ctx.measureText(args[0]).width),1)
  }
  if(glyph.hasAttribute('stroke-width')){
   ctx.lineJoin='round';ctx.strokeStyle='#111';ctx.lineWidth=+glyph.getAttribute('stroke-width')
   ctx.strokeText(...args)
  }
  ctx.fillText(...args)
  ctx.restore()
 }
 if(page.press){
  ctx.globalCompositeOperation='destination-in'
  ctx.drawImage(stencil(page.w,page.h,areas(page.press,pageForward())),0,0)
 }
 return out
}
$('artPage').onclick=()=>openStudio({photo:$('photo'),name:page.name,press:page.press,forward:pageForward(),box:sectionBox,rows,proofInk,printPlan,download})
async function downloadPrint(){
 const out=await proofInk(),ctx=out.getContext('2d')
 ctx.globalCompositeOperation='destination-over'
 const layer=$('facsimile')
 if(!layer.hidden)ctx.drawImage(layer,0,0)
 ctx.fillStyle='white';ctx.fillRect(0,0,page.w,page.h)
 const label=activeClip?.label||page.name
 cut(out,sectionBox?.map(Math.round)||[0,0,page.w,page.h]).toBlob(blob=>download(blob,label+'-图文稿.png'))
}
