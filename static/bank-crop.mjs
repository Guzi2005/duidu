import {areas} from './restore.mjs'
import {stamp} from './bank-source.mjs'
import {previewCrop} from './press-bank.mjs'
import {limits,checkBox,cropKey,moveBox,editPatch} from './crop-data.mjs'

// A manual crop may reach past an OCR column boundary. Illustration masks,
// excluded polygons and protected rules still apply in the wider window.
export function sourceWindow(img,exclude,bounds){
 const [left,top,r,b]=bounds,c=document.createElement('canvas')
 c.width=r-left;c.height=b-top
 const g=c.getContext('2d')
 g.fillStyle='white';g.fillRect(0,0,c.width,c.height)
 g.translate(-left,-top);g.drawImage(img,0,0)
 for(const d of exclude)g.fill(new Path2D(d),'evenodd')
 const data=g.getImageData(0,0,c.width,c.height).data,gray=new Uint8Array(c.width*c.height)
 for(let i=0;i<gray.length;i++)gray[i]=(data[i*4]*3+data[i*4+1]*6+data[i*4+2])/10
 return {canvas:c,width:c.width,left,top,gray}
}

export function cropStore(key){
 const address=key+'/crops-v1',saved=new Map()
 try{
  const list=JSON.parse(localStorage.getItem(address))
  if(Array.isArray(list))for(const [k,v] of list)saved.set(k,v)
 }catch{}
 function setMany(updates){
  const next=new Map(saved)
  for(const [item,value] of updates){
   if(value)next.set(cropKey(item),value)
   else next.delete(cropKey(item))
  }
  localStorage.setItem(address,JSON.stringify([...next]))
  saved.clear()
  for(const [k,v] of next)saved.set(k,v)
 }
 function restore(items,img,press){
  if(!saved.size)return
  const exclude=areas(press).exclude
  for(const t of items){
   const v=saved.get(cropKey(t))
   if(!v)continue
   const bounds=limits(t.box,img.width,img.height)
   if(!checkBox(v.box,bounds)||!checkBox(v.auto,bounds)||!Array.isArray(v.removed))continue
   const raw=sourceWindow(img,exclude,bounds)
   const patch=editPatch(raw,v.box,v.removed,img.width)
   if(previewCrop(patch))t.crop={...patch,auto:v.auto}
  }
 }
 return {restore,setMany,set:(item,value)=>setMany([[item,value]])}
}

export function editCrop({model,e,press,store,next,finish}){
 const {items,img,scan}=model,t=items[e.id],auto=e.crop?.auto||e.box
 const bounds=limits(t.box,img.width,img.height),raw=sourceWindow(img,areas(press).exclude,bounds)
 const dlg=document.createElement('dialog')
 dlg.id='cropGlyph'
 dlg.setAttribute('aria-label','手工修字框')
 dlg.innerHTML=`<header><strong></strong><small></small><button data-action="skip">跳过</button><button data-action="cancel">取消</button></header>
 <div class="cropBody"><canvas class="cropImage" tabindex="0" aria-label="原图字框，可拖边、角和内部，方向键移动"></canvas>
 <div class="cropTools">
 <div class="cropSamples"><div><canvas></canvas>自动取样</div><div><canvas></canvas>修后字样</div></div>
 <button data-action="suggest" hidden></button>
 <div class="cropModes"><button data-tool="box">调框</button><button data-tool="erase">擦邻字</button><button data-tool="restore">还原墨迹</button></div>
 <div class="cropBrush" hidden>笔刷直径 <input type="number" min="1" max="12" value="2" aria-label="笔刷直径"> 像素</div>
 <div class="cropCoords"></div>
 <div class="cropOps"><button data-action="grow">外扩 1</button><button data-action="undo">撤销</button><button data-action="reset">恢复自动</button></div>
 <p></p></div></div>
 <footer><small role="status"></small><button data-action="next">保存并下一枚</button><button class="solid" data-action="apply">保存并集字</button></footer>`
 document.body.append(dlg)
 const $=q=>dlg.querySelector(q),act=n=>$('[data-action="'+n+'"]')
 $('strong').textContent='修字框　'+t.ch
 $('header small').textContent='第 '+(t.line+1)+' 行 · 第 '+(t.j+1)+' 字'
 const canvas=$('.cropImage'),g=canvas.getContext('2d'),status=$('footer small')
 const inputs=['左','上','右','下'].map((name,i)=>{
  const label=document.createElement('label'),a=document.createElement('input')
  a.type='number';a.step=1;a.setAttribute('aria-label',name+'边坐标')
  a.min=bounds[i%2];a.max=bounds[i%2+2]
  label.append(name,a);$('.cropCoords').append(label)
  a.onchange=()=>{
   const d=Number(a.value)-box[i]
   remember();box=moveBox(box,bounds,'wnes'[i],d,d);draw()
  }
  a.onkeydown=ev=>{if(ev.key==='Enter')a.blur()}
  return a
 })
 act('skip').hidden=act('next').hidden=!next
 let box=e.box.slice(),removed=new Set(e.crop?.removed||[]),tool='box',drag,z,ox,oy,patch,reset=false
 const history=[]
 const snapshot=()=>({box:box.slice(),removed:new Set(removed),reset})
 function remember(){
  history.push(snapshot());if(history.length>40)history.shift()
  reset=false
 }
 function sample(node,ink){
  node.width=node.height=160
  if(!ink)return
  const ctx=node.getContext('2d'),scale=146/Math.max(ink.width,ink.height)
  ctx.drawImage(ink,80-ink.width*scale/2,80-ink.height*scale/2,ink.width*scale,ink.height*scale)
 }
 const [original,current]=dlg.querySelectorAll('.cropSamples canvas')
 const old=editPatch({gray:scan.gray,left:0,top:0,width:scan.width},auto,[],scan.width)
 const initial=previewCrop(old)
 if(initial)sample(original,stamp(scan,initial))
 function draw(){
  const W=canvas.clientWidth,H=canvas.clientHeight,dpr=devicePixelRatio||1
  if(!W||!H)return
  canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr)
  z=Math.min((W-16)/raw.width,(H-16)/raw.canvas.height)
  ox=(W-z*raw.width)/2-raw.left*z;oy=(H-z*raw.canvas.height)/2-raw.top*z
  const [l,u,r,b]=box,x=ox+z*l,y=oy+z*u,w=(r-l)*z,h=(b-u)*z
  g.scale(dpr,dpr);g.imageSmoothingEnabled=false
  g.drawImage(raw.canvas,ox+raw.left*z,oy+raw.top*z,raw.width*z,raw.canvas.height*z)
  g.fillStyle='rgba(0,116,142,.17)';g.beginPath();g.rect(0,0,W,H);g.rect(x,y,w,h);g.fill('evenodd')
  patch=editPatch(raw,box,removed,scan.width)
  g.fillStyle='rgba(81,210,232,.9)'
  for(const k of patch.removed)g.fillRect(ox+(k%scan.width)*z,oy+Math.floor(k/scan.width)*z,z,z)
  if(tool==='box'){
   g.fillStyle='#008aa7'
   for(const i of [0,.5,1])for(const j of [0,.5,1])if(i!==.5||j!==.5)g.fillRect(x+i*w-4,y+j*h-4,8,8)
  }
  inputs.forEach((a,i)=>a.value=box[i])
  reset=box.every((v,i)=>v===auto[i])&&!patch.removed.length
  const next=reset?initial:previewCrop(patch)
  sample(current,next&&stamp(scan,next))
  status.textContent=next?(r-l)+' × '+(b-u)+' 像素　·　'+(reset?'自动取样':'手工取样'):'墨迹过少或过密，请调整字框'
  act('next').disabled=act('apply').disabled=!next
  act('undo').disabled=!history.length
 }
 function choose(mode){
  tool=mode
  for(const b of dlg.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===mode))
  $('.cropBrush').hidden=mode==='box'
  $('p').textContent=mode==='box'?'拖动边角调大小，拖内部或按方向键移动。只改这一枚字样，改后需重新核准。':'拖过多余墨迹即可擦除。还原仅恢复原图已有的笔画，湖蓝色标出擦除位置。'
  draw()
 }
 function point(ev){
  const rect=canvas.getBoundingClientRect()
  return [(ev.clientX-rect.left-ox)/z,(ev.clientY-rect.top-oy)/z]
 }
 function hit([x,y]){
  if(tool!=='box')return tool
  const [l,t,r,b]=box,pad=13/z
  const edge=(v,a,b,lo,hi)=>Math.abs(v-a)<=pad?lo:Math.abs(v-b)<=pad?hi:''
  return edge(y,t,b,'n','s')+edge(x,l,r,'w','e')||'move'
 }
 function brush(x,y){
  const radius=Math.min(12,Math.max(1,Number($('.cropBrush input').value)||1))/2
  const midX=Math.floor(x),midY=Math.floor(y)
  const [l,t,r,b]=box
  for(let j=Math.max(t,midY-6);j<Math.min(b,midY+7);j++)for(let i=Math.max(l,midX-6);i<Math.min(r,midX+7);i++)
   if((i-midX)**2+(j-midY)**2<=radius**2){
    const k=j*scan.width+i
    if(tool==='erase')removed.add(k)
    else removed.delete(k)
   }
 }
 canvas.onpointerdown=ev=>{
  if(drag||ev.button!==0)return
  canvas.focus();canvas.setPointerCapture(ev.pointerId)
  const [x,y]=point(ev)
  remember();drag={id:ev.pointerId,x,y,box,handle:hit([x,y])}
  if(tool!=='box'){brush(x,y);draw()}
 }
 canvas.onpointermove=ev=>{
  const [x,y]=point(ev)
  if(!drag){
   const h=hit([x,y])
   canvas.style.cursor=tool!=='box'?'crosshair':h==='move'?'move':h+'-resize'
   return
  }
  if(drag.id!==ev.pointerId)return
  const dx=x-drag.x,dy=y-drag.y
  if(tool==='box')box=moveBox(drag.box,bounds,drag.handle,dx,dy)
  else{
   const steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))*2)
   for(let k=1;k<=steps;k++)brush(drag.x+dx*k/steps,drag.y+dy*k/steps)
   drag.x=x;drag.y=y
  }
  draw()
 }
 canvas.onlostpointercapture=()=>{drag=null}
 for(const b of dlg.querySelectorAll('[data-tool]'))b.onclick=()=>choose(b.dataset.tool)
 act('cancel').onclick=()=>dlg.close('cancel')
 act('skip').onclick=()=>dlg.close('skip')
 if(e.plan&&!e.crop){
  const tryBox=act('suggest')
  tryBox.hidden=false
  tryBox.textContent='试用建议框 · '+e.plan.reason+'　'+e.quality+' → '+e.plan.quality
  tryBox.onclick=()=>{remember();box=e.plan.box.slice();choose('box')}
 }
 act('grow').onclick=()=>{remember();box=moveBox(moveBox(box,bounds,'nw',-1,-1),bounds,'se',1,1);draw()}
 act('reset').onclick=()=>{remember();box=auto.slice();removed.clear();draw()}
 act('undo').onclick=()=>{
  const h=history.pop()
  if(h){box=h.box;removed=h.removed;draw()}
 }
 dlg.onkeydown=ev=>{
  ev.stopPropagation()
  if(ev.target.tagName==='INPUT')return
  if((ev.ctrlKey||ev.metaKey)&&ev.key==='z'){ev.preventDefault();act('undo').click();return}
  const d={ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1]}[ev.key]
  if(d){ev.preventDefault();remember();box=moveBox(box,bounds,'move',...d);draw()}
 }
 for(const action of ['next','apply'])act(action).onclick=()=>{
  try{store.set(t,reset?null:{auto,box,removed:patch.removed})}
  catch{status.textContent='浏览器未保存，请检查本地存储空间。';return}
  dlg.close(action)
 }
 const resize=new ResizeObserver(draw);resize.observe(canvas)
 dlg.onclose=()=>{resize.disconnect();dlg.remove();finish(dlg.returnValue)}
 dlg.showModal();choose('box');canvas.focus()
}
