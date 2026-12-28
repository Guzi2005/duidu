import {registerRows,verifiedIndex} from './ad-register.mjs'
import {sourceMap,typesetText} from './ad-prose.mjs'
import {punctuate} from './ad-punctuation.mjs'
import {illustrationBank} from './ad-figures.mjs'
import {pageId} from './ink-record.mjs'
import {cardRecord,initialCards,readCards,verifiedGlyphs,validBox} from './ad-data.mjs'
import {cardBoxes,joinWraps,plainText} from './ad-flow.mjs'
import {gallery} from './ad-gallery.mjs'

function crop(img,[x,y,r,b],max=Infinity){
 const c=document.createElement('canvas'),z=Math.min(1,max/Math.max(r-x,b-y))
 c.width=Math.max(1,Math.round((r-x)*z));c.height=Math.max(1,Math.round((b-y)*z))
 c.getContext('2d').drawImage(img,x,y,r-x,b-y,0,0,c.width,c.height)
 return c
}
const clamp=(x,l,r)=>Math.min(r,Math.max(l,x))
const filename=s=>s.replace(/[\\/:*?"<>|]/g,'-').slice(0,105)
const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text||'';return el}
function stroke(g,pen,pattern,start=-1){
 const {clip:[x,y,r,b],size,color,points}=pen
 g.save();g.beginPath();g.rect(x,y,r-x,b-y);g.clip()
 g.strokeStyle=g.fillStyle=color?'rgb('+color.join(',')+')':pattern
 g.lineWidth=size;g.lineCap=g.lineJoin='round';g.beginPath()
 if(start<0){
  g.arc(...points[0],size/2,0,2*Math.PI);g.fill()
  start=0
 }
 // Replay the same round-capped segments as the live canvas.
 for(let i=start+1;i<points.length;i++){
  g.beginPath();g.moveTo(...points[i-1]);g.lineTo(...points[i]);g.stroke()
 }
 g.restore()
}
function paper(g,x,y,w,h,size){
 const d=Math.ceil(size/2)+5,l=Math.max(0,Math.floor(x)-d),t=Math.max(0,Math.floor(y)-d)
 const a=g.getImageData(l,t,Math.min(w-l,2*d),Math.min(h-t,2*d)).data
 const pixels=[]
 for(let j=0;j<a.length;j+=4)pixels.push([a[j],a[j+1],a[j+2]])
 const light=p=>p[0]+2*p[1]+p[2]
 pixels.sort((p,q)=>light(q)-light(p))
 const rgb=pixels[Math.floor(pixels.length*.22)]
 return light(rgb)<420?[255,255,255]:rgb
}
export async function openCards({p,img,regions,selection,rubber,download,read}){
 if(document.getElementById('adDesk'))return
 const page=await pageId(p.image),key='duidu-ads-1/'+page,w=p.w,h=p.h,full=[0,0,w,h]
 const dlg=node('dialog');dlg.id='adDesk';dlg.setAttribute('aria-label','广告卡片与清理')
 dlg.innerHTML=`
 <div class="adBar"><strong>广告卡片</strong><button id="acAll">整版</button><button id="acDraw">框选新卡</button><button id="acTake">选区成卡</button><button id="acBatch" title="按顶层分组或标题和后续正文批量提取">分区成卡</button><button id="acRead">识别空卡</button><button id="acPunctuate" title="为已有编辑稿补断句和分段，可撤销">整版断句</button><button id="acRegister" title="用已核字样和原图墨迹收紧单字估算框，可撤销">原图配准</button>
 <button id="acImport">导入核样或卡片</button><input id="acFile" type="file" hidden accept=".json">
 <button id="acJson">存卡片集</button><button id="acText">导出横排文本</button><button id="acGallery" class="solid">下载横排卡片</button><button id="acClose">完成</button></div>
 <section class="adWork">
 <div class="adBar"><button data-mode="pick">选卡</button><button data-mode="move">移动</button><button data-mode="erase" title="E · 按住右键恢复原图">橡皮</button><button data-mode="restore">恢复</button>
 <label>直径 <input type="number" id="acSize" min="1" max="120" value="8" aria-label="橡皮直径"> px</label>
 <button id="acUndo">撤销</button><button id="acRedo">重做</button><button id="acOriginal" aria-pressed="false">原图</button>
 <button id="acLess" aria-label="缩小">−</button><button id="acFit">适合</button><button id="acMore" aria-label="放大">＋</button><button id="acPNG">下载净版</button></div>
 <div id="acViewport"><div id="acSheet"><canvas></canvas><div id="acBoxes"></div><i id="acRing"></i></div></div>
 <small id="acStatus" role="status"></small></section>
 <aside><div class="adBar"><select id="acSelect" aria-label="选择广告卡片"></select><button id="acPrev" aria-label="上一张">‹</button><button id="acNext" aria-label="下一张">›</button></div>
 <div id="acMeta"></div>
 <details id="acSource"><summary>报刊出处</summary><div></div></details>
 <details id="acGlyphs"><summary>原印字形</summary><input placeholder="按汉字或 U+4E4B 查找" aria-label="检索原印字形"><div></div></details>
 <div id="acList"></div></aside>`
 document.body.append(dlg)
 const $=id=>dlg.querySelector('#ac'+id),canvas=dlg.querySelector('canvas'),g=canvas.getContext('2d',{willReadFrequently:true})
 canvas.width=w;canvas.height=h
 const pattern=g.createPattern(img,'no-repeat'),vp=$('Viewport'),sheet=$('Sheet')
 const buttons=dlg.querySelectorAll('[data-mode]')
 let data=initialCards(p),index=-1,z=1,mode=rubber?'erase':'pick',drag,original=false,redo=[],saved=true
 const figures=illustrationBank(img,regions,crop)
 const drafts=new WeakMap()
 function draft(c){
  let d=drafts.get(c)
  if(!d||d.box!==c.box||d.title!==c.title||d.transcript!==c.transcript||d.cache!==c.ocr){
   d={...cardRecord(c,regions,[]),cache:c.ocr};drafts.set(c,d)
  }
  return d
 }
 let recognizing=false
 async function recognizeCards(cards){
  if(recognizing||!cards.length)return
  const targets=cards.map(c=>({c,box:c.box}))
  recognizing=true;$('Read').disabled=true
  try{
   const parts=await read(targets.map(t=>t.box),status)
   if(!dlg.open)return
   let count=0
   for(const {c,box} of targets){
    if(!data.cards.includes(c)||c.box!==box)continue
    const result=cardRecord({...c,ocr:[]},parts,[]).ocr
    if(result.length){c.ocr=result;count++}
   }
   if(count)persist()
   select(index)
   status(count?'已更新 '+count+' 张卡的初读，保留编辑稿。':'未读出文字，请检查范围或在版面中分栏。')
  }catch(err){status(err.message)}finally{recognizing=false;$('Read').disabled=false}
 }
 $('Read').onclick=()=>{
  const missing=data.cards.filter(c=>!draft(c).reading.body)
  if(!missing.length){status('请先分区成卡，已有正文的卡片无需重读。');return}
  recognizeCards(missing)
 }
 const titleOf=c=>draft(c).reading.title||'未题名'
 let timer,dirty=false,search='',restoreMode,undo=[]
 const status=msg=>{$('Status').textContent=msg}
 const current=()=>data.cards[index]
 const box=()=>current()?.box||full
 const record=()=>({format:'duidu-ads-1',page,width:w,height:h,...data})
 const store=()=>{
  clearTimeout(timer)
  try{localStorage.setItem(key,JSON.stringify(record()));saved=true;dirty=false}
  catch{saved=false;status('本地空间不足。请点「存卡片集」下载，避免丢失。')}
 }
 try{const raw=localStorage.getItem(key);if(raw)data=readCards(JSON.parse(raw),page,w,h)}catch{saved=false}
 function persist(){
  dirty=true;clearTimeout(timer);timer=setTimeout(store,250)
 }
 function paint(){
  g.drawImage(img,0,0,w,h)
  if(!original)for(const pen of data.strokes)stroke(g,pen,pattern)
 }
 function compare(on){
  original=on;$('Original').setAttribute('aria-pressed',String(on))
  pngLabel()
  $('Original').textContent=on?'回净版':'原图';paint()
 }
 function history(){
  $('Undo').disabled=!undo.length;$('Redo').disabled=!redo.length
 }
 function remember(change){
  undo.push(change);redo=[];history();persist()
 }
 function apply(back){
  if(drag)return
  const item=(back?undo:redo).pop()
  if(!item)return
  if(item.pen){
   if(back)data.strokes.pop();else data.strokes.push(item.pen)
   compare(false)
  }else{
   const [cards,n]=back?item.before:item.after
   data.cards=structuredClone(cards);select(n)
  }
  ;(back?redo:undo).push(item);history();persist()
 }
 function change(fn){
  const state=()=>[structuredClone(data.cards),index],before=state()
  fn();remember({before,after:state()})
 }
 function setMode(next){
  mode=next
  if(original&&['erase','restore'].includes(next))compare(false)
  for(const b of buttons)b.setAttribute('aria-pressed',String(next===b.dataset.mode))
  $('Draw').setAttribute('aria-pressed',String(mode==='new'))
  sheet.dataset.mode=mode;$('Ring').hidden=true
  boxes()
  status(({pick:'点广告定位 · 滚轮缩放 · 卡片与清理自动保存在本机',move:'拖动查看 · 滚轮缩放 · 按 E 擦除',new:'在整版拖出广告范围。按 Esc 取消。',resize:'拖框替换此卡范围。按 Esc 取消。',erase:'擦除杂点 · [ ] 调直径 · 右键恢复 · 空格拖动 · Ctrl Z 撤销',restore:'涂回原始扫描 · 按 E 切换橡皮'})[mode])
 }
 function marker(b,cls){
  const [x,y,r,d]=b,n=node('div')
  n.className=cls
  Object.assign(n.style,{left:x/w*100+'%',top:y/h*100+'%',width:(r-x)/w*100+'%',height:(d-y)/h*100+'%'})
  $('Boxes').append(n);return n
 }
 function boxes(){
  $('Boxes').replaceChildren()
  if(mode==='pick'&&index<0&&!original)data.cards.forEach((c,i)=>{
   const btn=marker(c.box,'adMark')
   btn.append(node('small',String(i+1).padStart(2,'0')+'　'+titleOf(c)))
  })
  else if(index>=0&&!original&&mode!=='resize')marker(current().box,'adEdge')
 }
 function scale(value,x=vp.clientWidth/2,y=vp.clientHeight/2){
  const old=sheet.getBoundingClientRect(),a=vp.getBoundingClientRect()
  const sx=(x+a.left-old.left)/z,sy=(y+a.top-old.top)/z
  z=clamp(value,.01,16)
  sheet.style.width=w*z+'px';sheet.style.height=h*z+'px'
  canvas.style.imageRendering=z>=1.6?'pixelated':'auto'
  vp.scrollLeft=sx*z-x;vp.scrollTop=sy*z-y
  $('Ring').hidden=true
 }
 function fit(){
  const [x,y,r,b]=['new','resize'].includes(mode)?full:box()
  scale(Math.min((vp.clientWidth-30)/(r-x),(vp.clientHeight-30)/(b-y),4))
  vp.scrollLeft=(x+r)*z/2-vp.clientWidth/2;vp.scrollTop=(y+b)*z/2-vp.clientHeight/2
 }
 function field(container,target,k,label,area=false){
  const l=node('label',label),input=node(area?'textarea':'input')
  input.value=target[k];input.maxLength=area?50000:300
  input.oninput=()=>{target[k]=input.value;if(k==='title'){target.checked=false;container.querySelector('input[type=checkbox]').checked=false}persist()}
  input.onchange=()=>{if(k==='title'){menu();boxes()}}
  input.dataset.field=k;l.append(input);container.append(l)
  return input
 }
 function menu(){
  const s=$('Select')
  s.replaceChildren(new Option('整版 · '+data.cards.length+' 张广告','-1'))
  data.cards.forEach((c,i)=>s.add(new Option((i+1)+'　'+titleOf(c),String(i))))
  s.value=String(index)
  $('Prev').disabled=!data.cards.length;$('Next').disabled=!data.cards.length
 }
 function glyphs(){
  const panel=$('Glyphs'),b=panel.querySelector('div')
  panel.querySelector('summary').textContent='原印字形 · '+data.verified.filter(t=>containsPoint(box(),(t.box[0]+t.box[2])/2,(t.box[1]+t.box[3])/2)).length+' 枚'
  b.replaceChildren()
  if(!panel.open)return
  if(!data.verified.length){b.append(node('p','导入本页「存核样」记录，按原图坐标查看每一枚已核字。'));return}
  const glyphs=cardRecord({box:box()},[],data.verified).verified
  for(const t of glyphs){
   if(search&&t.ch!==search&&!t.code.includes(search.toUpperCase()))continue
   const btn=node('button');btn.append(crop(img,t.box,86),node('small',t.ch+' '+t.code))
   btn.title='原印 № '+t.id+' · '+t.box.slice(0,2).join('，')
   btn.onmouseenter=btn.onfocus=()=>{
    const [x,y,r,d]=t.box,b=canvas.getBoundingClientRect(),v=vp.getBoundingClientRect()
    if(x*z+b.left<v.left||r*z+b.left>v.right)vp.scrollLeft=(x+r)*z/2-vp.clientWidth/2
    if(y*z+b.top<v.top||d*z+b.top>v.bottom)vp.scrollTop=(y+d)*z/2-vp.clientHeight/2
    boxes();marker(t.box,'adFocus')
   }
   btn.onmouseleave=btn.onblur=boxes
   btn.onclick=()=>{
    const [x,y,r,d]=t.box;scale(Math.min(7,180/(r-x),180/(d-y)))
    vp.scrollLeft=(x+r)*z/2-vp.clientWidth/2;vp.scrollTop=(y+d)*z/2-vp.clientHeight/2
    boxes();marker(t.box,'adFocus')
   }
   b.append(btn)
  }
 }
 const containsPoint=([x,y,r,b],u,v)=>u>=x&&u<r&&v>=y&&v<b
 function pngLabel(){
  $('PNG').textContent=original?'下载原图':current()?'下载此卡':'下载净版'
 }
 function locate(ref,ch){
  boxes()
  if(!ref){
   if(ch)status(/[，。！？、；：]/.test(ch)?'标点不占原图字位。':'此字尚无可靠定位。')
   return
  }
  const [x,y,r,d]=ref.box,b=canvas.getBoundingClientRect(),v=vp.getBoundingClientRect()
  if(x*z+b.left<v.left||r*z+b.left>v.right)vp.scrollLeft=(x+r)*z/2-vp.clientWidth/2
  if(y*z+b.top<v.top||d*z+b.top>v.bottom)vp.scrollTop=(y+d)*z/2-vp.clientHeight/2
  marker(ref.box,'adFocus')
  status((ch||'')+'　'+(ref.approx?'近似位置 · ':ref.registration==='ink'?'墨迹配准 · ':ref.registration?'已核字框 · ':'')+ref.box.map(Math.round).join('，')+'　双击改字')
 }
 function select(i,next='pick'){
  index=i
  dlg.querySelector('aside').scrollTop=0
  const c=current(),meta=$('Meta'),list=$('List'),src=$('Source').querySelector('div')
  meta.replaceChildren();list.replaceChildren();src.replaceChildren();menu()
  for(const [k,v] of Object.entries({paper:'报刊',date:'日期',issue:'期号',page:'版次',url:'来源'}))field(src,data.source,k,v)
  pngLabel()
  if(c){
   const {reading:r,ocr:lines}=draft(c)
   const title=field(meta,c,'title','标题')
   title.value=r.title;title.placeholder='输入标题，或在版面标出标题框'
   const strip=node('div');strip.className='adPictures'
   for(const f of figures(c.box)){
    const a=node('a'),tile=node('img')
    tile.src=f.src;tile.alt=f.label;a.href=f.src;a.download=filename(f.label)+'-'+f.box[0]+'.png';a.title=f.label+' · 下载透明 PNG'
    a.onmouseenter=()=>locate(f,f.label);a.onmouseleave=boxes
    a.append(tile);strip.append(a)
   }
   if(strip.childElementCount)meta.append(strip)
   const body=field(meta,c,'transcript','横排正文',true)
   body.value=r.body;body.placeholder='识别后按阅读顺序自动接续各行，也可以粘贴文字后合并换行。'
   function preview(input,head){
    const label=input.parentElement,prose=node(head?'h2':'p')
    label.before(prose)
    const edit=(pos,len)=>{
     const original=input.value,old=c[input.dataset.field],checked=c.checked
     const pane=dlg.querySelector('aside'),y=pane.scrollTop
     prose.hidden=true;label.hidden=false
     input.focus({preventScroll:true});input.setSelectionRange(pos,pos+len);pane.scrollTop=y
     input.onkeydown=e=>{
      if(e.isComposing)return
      if(e.key==='Escape'){
       e.preventDefault();input.value=original;c[input.dataset.field]=old;c.checked=checked
       meta.querySelector('input[type=checkbox]').checked=checked
       persist();describe();input.blur()
      }else if(e.key==='Enter'&&(head||!e.shiftKey)){e.preventDefault();input.blur()}
     }
    }
    function show(){
     const text=input.value.trim()?input.value:head?draft(c).reading.title:r.automatic
     input.value=text;label.hidden=!!text;prose.hidden=!text
     typesetText(prose,text,sourceMap(text,lines,head,r.inferredTitle),locate,edit)
    }
    input.onblur=show;show()
    return {show,edit}
   }
   preview(title,true)
   const prose=preview(body,false)
   const tools=node('div'),join=node('button','合并换行'),reset=node('button','恢复自动稿'),copy=node('button','复制全文')
   const source=node('small')
   tools.className='adBar'
   function describe(){
    source.textContent=c.transcript.trim()?'编辑稿 · 保留手动分段':r.automatic?'自动断句 · '+lines.length+' 行原文 · 待核':'暂无正文'
    reset.disabled=!c.transcript.trim()||!r.automatic
    copy.disabled=!(title.value||body.value)
   }
   body.addEventListener('input',describe);title.addEventListener('input',describe)
   describe()
   const format=node('button','断句分段'),modify=node('button','编辑正文')
   modify.onclick=()=>prose.edit(0,0)
   format.onclick=()=>{
    const text=punctuate(body.value)
    if(text===body.value){status('没有新的断句建议。');return}
    change(()=>{c.transcript=text;select(index)})
   }
   join.onclick=()=>{
    const merged=joinWraps(body.value)
    if(merged===body.value){status('没有可合并的单换行。空行保留分段。');return}
    body.value=merged;body.dispatchEvent(new Event('input'));prose.show();status('已合并行末换行，保留空行分段。')
   }
   reset.onclick=()=>{
    if(!confirm('用自动合并的正文替换当前编辑稿？'))return
    c.transcript='';body.value=r.automatic;prose.show();describe();persist()
   }
   copy.onclick=async()=>{
    try{await navigator.clipboard.writeText([title.value,body.value].filter(Boolean).join('\n\n'));status('已复制横排标题和正文。')}
    catch{prose.edit(0,body.value.length);status('浏览器未允许复制，请按 Ctrl+C 复制选中的正文。')}
   }
   tools.append(modify,format,join,reset,copy)
   if(!r.automatic&&read){
    const get=node('button','识别成稿')
    get.className='solid'
    get.onclick=()=>recognizeCards([c])
    tools.prepend(get)
   }
   meta.append(source,tools)
   const info=node('details')
   info.append(node('summary','机器初读 · '+lines.length+' 行'),node('pre',lines.map(r=>r.text).join('\n')||'暂无机器初读。'))
   meta.append(info)
   field(meta,c,'advertiser','广告主');field(meta,c,'category','类别')
   const lab=node('label'),check=node('input')
   check.type='checkbox';check.checked=c.checked;check.onchange=()=>{c.checked=check.checked;persist()}
   lab.append(check,' 已核题名与范围');meta.append(lab)
   const rect=node('div'),adjust=node('button','重框'),remove=node('button','移除')
   rect.className='adBar'
   adjust.onclick=()=>{setMode('resize');fit()}
   remove.onclick=()=>change(()=>{data.cards.splice(i,1);select(-1)})
   rect.append(node('small',c.box.join('，')),adjust,remove);meta.append(rect)
   field(meta,c,'note','备注',true)
  }else{
   if(!data.cards.length)meta.append(node('p','点「框选新卡」拖出范围，也可用版面中选定的区域成卡。'))
   for(const [j,c] of data.cards.entries()){
    const btn=node('button'),desc=node('span',titleOf(c))
    desc.append(node('small',(c.category||'未分类')+' · '+(c.checked?'已核':'待核')))
    desc.append(node('span',draft(c).reading.body.slice(0,64)))
    btn.append(crop(img,c.box,105),desc);btn.onclick=()=>select(j)
    btn.onmouseenter=()=>{boxes();marker(c.box,'adFocus')};btn.onmouseleave=boxes
    list.append(btn)
   }
  }
  glyphs()
  setMode(next);fit()
 }

 const blank=box=>({id:crypto.randomUUID(),box,title:'',advertiser:'',category:'',transcript:'',note:'',checked:false})
 function add(b){
  if(!validBox(b,w,h))return
  const old=data.cards.findIndex(c=>c.box.every((v,i)=>v===b[i]))
  if(old>=0){select(old);return}
  change(()=>{
   data.cards.push(blank(b))
   select(data.cards.length-1)
  })
  const input=$('Meta').querySelector('input');if(!input.parentElement.hidden)input.select()
 }
 const size=()=>clamp(Math.round(Number($('Size').value)||1),1,120)
 function coord(e){
  const r=canvas.getBoundingClientRect()
  return [clamp((e.clientX-r.left)*w/r.width,0,w),clamp((e.clientY-r.top)*h/r.height,0,h)]
 }
 function ring(x,y){
  const n=$('Ring'),d=Math.max(3,size()*z)
  n.hidden=!['erase','restore'].includes(mode)||original
  Object.assign(n.style,{left:x*z+'px',top:y*z+'px',width:d+'px',height:d+'px'})
 }
 function rect(a,b){
  return [Math.floor(Math.min(a[0],b[0])),Math.floor(Math.min(a[1],b[1])),Math.ceil(Math.max(a[0],b[0])),Math.ceil(Math.max(a[1],b[1]))]
 }
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onpointerdown=e=>{
  if(drag||!e.isPrimary)return
  const pt=coord(e),[x,y]=pt
  canvas.setPointerCapture(e.pointerId)
  if(mode==='move'||e.button===1)drag={pan:[e.clientX+vp.scrollLeft,e.clientY+vp.scrollTop]}
  else if(mode==='pick'){
   const which=data.cards.findIndex(c=>containsPoint(c.box,x,y))
   if(which>=0&&which!==index)select(which)
   return
  }else if(mode==='new'||mode==='resize')drag={pt}
  else{
   if(original){status('正在查看原图，请先点「回净版」。');return}
   if(!containsPoint(box(),x,y)){status('当前只擦卡片内的杂点。要擦其他位置，请切回整版。');return}
   const pen={size:size(),clip:[...box()],points:[pt],color:e.button===2||mode==='restore'?null:paper(g,x,y,w,h,size())}
   drag={pen};stroke(g,pen,pattern)
  }
  drag.pointer=e.pointerId
 }
 function move(e){
  const pt=coord(e);ring(...pt)
  if(!drag||drag.pointer!==e.pointerId)return
  if(drag.pan){
   vp.scrollLeft=drag.pan[0]-e.clientX;vp.scrollTop=drag.pan[1]-e.clientY
  }else if(drag.pt){
   $('Boxes').replaceChildren();marker(rect(drag.pt,pt),'adFocus')
  }else{
   const pen=drag.pen,last=pen.points.at(-1)
   if(Math.hypot(last[0]-pt[0],last[1]-pt[1])<.2)return
   pen.points.push(pt);stroke(g,pen,pattern,pen.points.length-2)
  }
 }
 canvas.onpointermove=move
 canvas.onpointerleave=()=>$('Ring').hidden=true
 canvas.onpointerup=e=>{
  if(!drag||drag.pointer!==e.pointerId)return
  move(e)
  const {pt,pen}=drag;drag=null
  if(pen){
   data.strokes.push(pen);remember({pen})
  }else if(pt){
   const b=rect(pt,coord(e))
   if(b[2]-b[0]<8||b[3]-b[1]<8){boxes();status('请拖出至少 8 × 8 像素的范围。');return}
   if(mode==='resize')change(()=>{current().box=b;delete current().ocr;current().checked=false;select(index)})
   else add(b)
  }
 }
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(drag?.pointer===e.pointerId){drag=null;paint();boxes()}
 }
 vp.onwheel=e=>{
  if(drag)return
  e.preventDefault()
  const b=vp.getBoundingClientRect()
  scale(z*(e.deltaY<0?1.25:.8),e.clientX-b.left,e.clientY-b.top)
 }
 for(const b of buttons)b.onclick=()=>setMode(b.dataset.mode)
 $('Undo').onclick=()=>apply(true);$('Redo').onclick=()=>apply(false)
 $('Size').onchange=()=>{$('Size').value=size()}
 $('More').onclick=()=>scale(z*1.35);$('Less').onclick=()=>scale(z/1.35);$('Fit').onclick=fit
 $('Original').onclick=()=>{compare(!original);boxes()}
 $('Draw').onclick=()=>{setMode('new');fit()}
 $('Take').disabled=!selection
 $('Take').onclick=()=>add(selection.box.map((v,i)=>clamp(Math.round(v),0,i%2?h:w)))
 function covered([x,y,r,b],cards){
  let area=0
  for(const {box:[l,t,u,d]} of cards){
   area+=Math.max(0,Math.min(r,u)-Math.max(x,l))*Math.max(0,Math.min(b,d)-Math.max(y,t))
  }
  return area>=(r-x)*(b-y)*.95
 }
 $('Batch').onclick=()=>{
  const all=new Set(data.cards.map(c=>c.box.join(','))),fresh=[]
  for(const b of cardBoxes(regions)){
   const rect=b.map(Math.round),key=rect.join(',')
   if(!validBox(rect,w,h)||all.has(key)||covered(rect,data.cards))continue
   all.add(key);fresh.push(blank(rect))
  }
  if(!fresh.length){status('没有新分区。可在版面框选标题与正文，或把多个栏框编为一组。');return}
  const first=data.cards.length
  change(()=>{data.cards.push(...fresh);select(first)})
  status('已新增 '+fresh.length+' 张卡。空白卡片可点「识别空卡」批量填充。')
 }
 $('Register').onclick=()=>{
  const samples=verifiedIndex(data.verified),edits=[]
  let changed=0
  for(const c of data.cards){
   const rows=structuredClone(draft(c).ocr)
   if(!rows.some(row=>row.glyphs?.some(g=>g.estimated)))continue
   const tile=crop(img,c.box)
   const scan=tile.getContext('2d').getImageData(0,0,tile.width,tile.height)
   const count=registerRows(scan,rows,c.box,samples)
   if(count){edits.push([c,rows]);changed+=count}
  }
  if(changed)change(()=>{
   for(const [c,rows] of edits)c.ocr=rows
   select(index)
  })
  status(changed?'已配准 '+changed+' 个估算字位，可撤销。共框及证据不足的字保留近似提示。':'没有可进一步配准的独立估算框。')
 }
 $('Punctuate').onclick=()=>{
  let changed=0
  const edits=data.cards.map(c=>c.transcript?punctuate(c.transcript):'')
  if(!edits.some((text,i)=>text!==data.cards[i].transcript)){status('自动稿已断句，没有新的编辑稿建议。');return}
  change(()=>{
   edits.forEach((text,i)=>{if(text!==data.cards[i].transcript){data.cards[i].transcript=text;changed++}})
   select(index)
  })
  status('已为 '+changed+' 张编辑稿补标点、分段，可撤销。')
 }
 $('Text').onclick=()=>{
  const text=plainText(data.cards.map(draft))
  if(!text){status('暂无文字，请先识别或输入正文。');return}
  download(new Blob([text],{type:'text/plain;charset=utf-8'}),name()+'-横排.txt')
 }
 $('All').onclick=()=>select(-1)
 $('Select').onchange=e=>select(Number(e.target.value))
 $('Prev').onclick=()=>select(index<=0?data.cards.length-1:index-1)
 $('Next').onclick=()=>select((index+1)%data.cards.length)
 $('Glyphs').ontoggle=()=>{if($('Glyphs').open)glyphs()}
 $('Glyphs').querySelector('input').oninput=e=>{search=e.target.value.trim();glyphs()}
 const name=()=>filename([data.source.paper,data.source.date,data.source.page&&'第'+data.source.page+'版'].filter(Boolean).join('-')||'报刊')
 $('PNG').onclick=()=>{
  const c=current(),title=name()+'-'+(c?filename(titleOf(c))+'-'+c.id:'整版')+(original?'-原图':'-清理')+'.png'
  crop(canvas,box()).toBlob(blob=>blob?download(blob,title):status('未能生成图片。'))
 }
 $('Json').onclick=()=>{
  const out={...record(),cards:data.cards.map(c=>({...cardRecord(c,regions,data.verified),figures:figures(c.box)}))}
  download(new Blob([JSON.stringify(out)],{type:'application/json'}),name()+'-卡片集.json')
 }
 $('Gallery').onclick=async()=>{
  if(!data.cards.length){status('先框选一张广告卡。');return}
  if(original){compare(false);boxes()}
  try{
   const out={...record(),cards:data.cards.map(c=>({...cardRecord(c,regions,data.verified),figures:figures(c.box)}))}
   const html=gallery(out,crop,img,canvas)
   download(new Blob([html],{type:'text/html;charset=utf-8'}),name()+'-横排卡片.html')
  }catch(err){status('图册生成失败，'+err.message)}
 }
 $('Import').onclick=()=>$('File').click()
 $('File').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
   if(file.size>32000000)throw Error('文件超过 32 MB。')
   const rec=JSON.parse(await file.text())
   if(rec.format==='duidu-ink-1'){
    const verified=verifiedGlyphs(rec,page,w,h)
    if(!verified.length)throw Error('这份记录没有已核汉字。')
    data.verified=verified;$('Glyphs').open=true;glyphs()
    status('已关联 '+verified.length+' 枚原印字形，字图来自未擦除的原页。')
   }else{
    const next=readCards(rec,page,w,h)
    if(!confirm('将替换当前图的卡片和清理层。需要保留两份时请先存卡片集。'))return
    data=next;redo=[];undo=data.strokes.map(pen=>({pen}))
    compare(false);select(-1);history()
   }
   dirty=true;store()
  }catch(err){status(err instanceof SyntaxError?'无法读取 JSON。':err.message)}
 }
 dlg.onkeydown=e=>{
  e.stopPropagation()
  if(e.target.matches('input,textarea,select')||drag)return
  const k=e.key.toLowerCase()
  if(e.ctrlKey||e.metaKey){
   if(k==='z'||k==='y'){e.preventDefault();apply(k==='z'&&!e.shiftKey)}
   return
  }
  if(k===' '){e.preventDefault();if(!restoreMode){restoreMode=mode;setMode('move')}}
  if(k==='e')setMode('erase')
  if(k==='r')setMode('restore')
  if(k==='['||k===']')$('Size').value=clamp(size()+(k==='['?-2:2),1,120)
 }
 dlg.onkeyup=e=>{if(e.key===' '&&restoreMode){setMode(restoreMode);restoreMode=null}}
 function done(){
  if(drag)return
  if(recognizing&&!confirm('识别尚未结束，关闭后将不保留本次识别结果。仍要关闭吗？'))return
  if(dirty)store()
  if(!saved&&dirty&&!confirm('未能自动保存。仍要关闭吗？'))return
  dlg.close()
 }
 $('Close').onclick=done
 dlg.oncancel=e=>{
  e.preventDefault()
  if(mode==='new'||mode==='resize'){setMode('pick');fit()}
  else done()
 }
 let firstResize=true
 const observer=new ResizeObserver(()=>{
  if(!firstResize&&dlg.open&&!drag)fit()
  firstResize=false
 })
 dlg.onclose=()=>{observer.disconnect();dlg.remove();canvas.width=0}
 dlg.showModal();observer.observe(vp)
 undo=data.strokes.map(pen=>({pen}))
 paint();history();select(-1,mode)
 if(rubber&&selection){
  const [l,t,r,b]=selection.box
  scale(Math.min(vp.clientWidth/(r-l),vp.clientHeight/(b-t),6))
  vp.scrollLeft=(l+r)*z/2-vp.clientWidth/2;vp.scrollTop=(t+b)*z/2-vp.clientHeight/2
 }
 if(!saved)status('本地草稿无法读取，请检查浏览器存储。')
}
