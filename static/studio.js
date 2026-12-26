import {readLocal} from './ovis.js'
import {surface,areas,stencil,inkWindow,erase,ellipse,ringGuard} from './restore.mjs'
import {advances,band} from './strip-match.mjs'
import {fonts,family,load,groups,fontSelect,matchLine,fontStack} from './match.js'
import {recognize,cut} from './press-ocr.js'
const el=k=>document.getElementById('art'+k)
const num=k=>{const e=el(k);return Math.min(+e.max,Math.max(+e.min,Number(e.value)||0))}
function unwrap(source,orbit,fit=false){
 const {width:w,height:h,normal:point}=orbit,c=surface(w,h),ctx=c.getContext('2d')
 const src=source.getContext('2d').getImageData(0,0,source.width,source.height).data,p=ctx.createImageData(w,h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=(x+.5)/w,v=(y+.5)/h
  const limits=fit?orbit.band.at(u):null
  const [l,t]=point(u,limits?(limits[0]+limits[1])/2+(v-.5)*(limits[1]-limits[0])/orbit.band.height:v)
  if(l<0||l>=source.width||t<0||t>=source.height)continue
  const j=(Math.floor(t)*source.width+Math.floor(l))*4
  p.data.set(src.subarray(j,j+4),4*(y*w+x))
 }
 ctx.putImageData(p,0,0);return c
}
function setLine(g,box,orbit,vertical,font){
 const text=Array.from(el('Text').value.replace(/[\r\n]+/g,' ')),[x,y,r,b]=box
 const length=orbit?.width||(vertical?b-y:r-x),height=orbit?.height||(vertical?r-x:b-y)
 g.fillStyle=el('Color').value;g.textAlign='center';g.textBaseline='alphabetic'
 g.font='100px '+fontStack(font)
 const metrics=g.measureText(text.join('')),em=Math.max(1,metrics.actualBoundingBoxAscent+metrics.actualBoundingBoxDescent)
 g.fontKerning='normal'
 const widths=advances(g,text).map(p=>vertical?{width:100,kern:0}:p)
 const unit=Math.max(1,widths.reduce((a,p)=>a+p.width+p.kern,0)),gap=Math.max(-length/Math.max(1,text.length)*.25,Math.min(num('Track'),length/Math.max(1,text.length)*.75))
 const scale=(length-gap*(text.length-1))/unit
 function ink(c,x,y,scaleY){
  if(num('Stroke')){
   g.strokeStyle=g.fillStyle;g.lineJoin='round';g.lineWidth=num('Stroke')/Math.max(.01,scaleY)
   g.strokeText(c,x,y)
  }
  g.fillText(c,x,y)
 }
 const sy=height*num('Size')/100/em
 if(!vertical&&!orbit&&!gap){
  const line=text.join(''),m=g.measureText(line)
  const sx=length/Math.max(1,m.actualBoundingBoxLeft+m.actualBoundingBoxRight)
  g.save();g.translate((x+r)/2,(y+b)/2);g.scale(sx,sy)
  ink(line,(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2,sy)
  g.restore();return
 }
 let left=0
 text.forEach((c,i)=>{
  left+=widths[i].kern*scale
  const w=widths[i].width*scale,u=(left+w/2)/length
  g.save()
  if(orbit){
   const [lo,hi]=orbit.band?.at(u)||[0,1],v=(lo+hi)/2,span=orbit.band?(hi-lo)/orbit.band.height:1
   const p=orbit.normal(u,v),a=orbit.normal(u,v-span/2),b=orbit.normal(u,v+span/2),d=orbit.normal(u+.0001,v)
   g.translate(...p)
   // Use the tangent for both orientation and local glyph width.
   g.transform((d[0]-p[0])*10000/length,(d[1]-p[1])*10000/length,(b[0]-a[0])/height,(b[1]-a[1])/height,0,0)
  }else g.translate(vertical?(x+r)/2:x+length*u,vertical?y+length*u:(y+b)/2)
  const h=num('Size')/100
  g.scale(vertical?height*h/100:scale,vertical?w*h/em:height*h/em)
  ink(c,0,(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2,vertical?w*h/em:sy)
  g.restore();left+=w+gap
 })
}
export async function openStudio({photo,press,rows=[],box,name,download,proofInk,forward,attach}){
 const dlg=document.getElementById('studio')
 if(!photo.complete||!photo.naturalWidth)await photo.decode()
 const w=photo.naturalWidth,h=photo.naturalHeight,view=el('View'),canvas=el('Canvas')
 canvas.width=w;canvas.height=h
 const g=canvas.getContext('2d'),say=t=>el('Msg').textContent=t
 const paths=press?areas(press,forward):{include:[],exclude:[]}
 let original=surface(w,h),previous,selection,clean,orbit,scale,drag,stage='Mask',version=0,busy=false
 original.getContext('2d').drawImage(photo,0,0)
 const full=[0,0,w,h]
 box=box?.map(Math.round)||full
 const mode=()=>el('Mode').value
 el('Mode').options[0].disabled=!rows.length
 el('Mode').value=rows.length?'rows':'h'
 el('Group').replaceChildren(...Object.entries(groups).map(([k,v])=>new Option(v,k)))
 el('Group').value='all'
 const listFonts=()=>fontSelect(el('Font'),el('Group').value,[new Option('原字回嵌 · 保留笔迹','original')])
 listFonts()
 el('Stroke').value=0
 let search=0
 function resetMatch(){search++;el('Match').disabled=false;el('Hits').replaceChildren()}
 resetMatch()
 for(const key of ['Color','Track','Size','Stroke','Text','OCR'])el(key).disabled=false
 el('Font').value='ma-shan-zheng';el('Text').value='';el('Undo').disabled=true
 el('Lang').value=press?.lang==='chi_tra'?'chi_tra':'chi_sim'
 el('Tone').value='dark';el('Span').value=96
 let fitted=true
 function zoom(f){
  fitted=!f
  scale=f?Math.max(.025,Math.min(10,scale*f)):Math.min((view.clientWidth-20)/w,(view.clientHeight-20)/h)
  canvas.style.width=w*scale+'px';canvas.style.height=h*scale+'px'
 }
 function invalidate(){
  resetMatch();clean=null;selection=null;orbit=null
  const m=mode(),arc=['top','bottom'].includes(m)
  el('Orbit').hidden=!arc;el('Type').hidden=m==='rows'
  el('Guide').textContent=m==='rows'?'沿校勘字位消除，按右栏校勘结果嵌回。':arc?'拖框贴合整个椭圆外缘，调整环带。上弧与下弧可分层处理。':'在图上拖出一行字。版面中的插图、原图与栏线始终受保护。'
  if(arc)orbit=ellipse(box,{side:m,span:num('Span'),depth:Math.min(num('Depth'),98-num('Offset')),offset:num('Offset'),turn:num('Turn')})
  selection=m==='rows'?inkWindow(w,h,paths,rows):stencil(w,h,paths,true)
  if(m!=='rows'){
   const a=selection.getContext('2d'),[l,t,r,b]=box
   a.globalCompositeOperation='destination-in';a.fillStyle='white'
   const path=orbit?.path||new Path2D()
   if(!orbit)path.rect(l,t,r-l,b-t)
   a.fill(path);a.globalCompositeOperation='source-over'
   if(orbit&&el('Ring').checked){
    const W=r-l,H=b-t,guard=ringGuard(original.getContext('2d').getImageData(l,t,W,H).data,W,H,el('Tone').value,num('Threshold'))
    const area=a.getImageData(l,t,W,H)
    for(let i=0;i<guard.length;i++)if(guard[i]===3){
     for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)area.data[(i+dy*W+dx)*4+3]=0
    }
    a.putImageData(area,l,t)
   }
   const strip=el('Strip')
   let sample=original
   if(orbit&&el('Ring').checked){
    sample=surface(w,h)
    const sc=sample.getContext('2d')
    sc.drawImage(original,0,0);sc.globalCompositeOperation='destination-in';sc.drawImage(selection,0,0)
   }
   let src=orbit?unwrap(sample,orbit):cut(original,box,1500)
   if(orbit&&el('Follow').checked){
    const ctx=src.getContext('2d')
    orbit.band=band(ctx.getImageData(0,0,src.width,src.height).data,src.width,src.height,el('Tone').value,num('Threshold'))
    if(orbit.band)src=unwrap(sample,orbit,true)
   }
   if(sample!==original)sample.width=0
   strip.width=src.width;strip.height=src.height;strip.getContext('2d').drawImage(src,0,0)
  }
 }
 function prepare(){
  if(!selection)invalidate()
  if(clean)return
  clean=surface(w,h);clean.getContext('2d').drawImage(original,0,0)
  erase(clean,selection,{tone:el('Tone').value,threshold:num('Threshold'),grow:num('Grow'),texture:el('Texture').checked})
 }
 async function render(next){
  const id=++version
  stage=next
  for(const k of ['Orig','Mask','Clear','Set'])el(k).setAttribute('aria-pressed',k===stage)
  el('Save').textContent=stage==='Set'?'导出图文稿':'导出底图'
  el('Layer').disabled=el('Save').disabled=el('Commit').disabled=true
  say('')
  g.clearRect(0,0,w,h);g.drawImage(original,0,0)
  if(stage==='Orig'){el('Layer').disabled=false;return}
  if(!selection)invalidate()
  el('Layer').disabled=false
  if(stage==='Mask'){
   const tint=surface(w,h),c=tint.getContext('2d')
   c.drawImage(selection,0,0);c.globalCompositeOperation='source-in';c.fillStyle='#00b7dc50';c.fillRect(0,0,w,h);g.drawImage(tint,0,0);tint.width=0
   return
  }
  prepare();g.clearRect(0,0,w,h);g.drawImage(clean,0,0)
  if(stage==='Set'){
   let ink
   if(mode()==='rows')ink=await proofInk()
   else if(el('Font').value==='original')ink=extract()
   else{
    if(!el('Text').value.trim())return say('请先输入文字或识别选区。')
    const font=fonts.find(f=>f[0]===el('Font').value)
    const ok=await load(font,el('Text').value).catch(()=>false)
    if(id!==version)return
    if(!ok)return say('该字体不可用，请换用内置字体。')
    ink=surface(w,h)
    const ctx=ink.getContext('2d')
    setLine(ctx,box,orbit,mode()==='v',font)
    ctx.globalCompositeOperation='destination-in';ctx.drawImage(selection,0,0)
   }
   if(id!==version)return
   g.drawImage(ink,0,0);ink.width=0
  }
  el('Save').disabled=el('Commit').disabled=false
  say(stage==='Set'&&mode()!=='rows'&&el('Font').value==='original'?'用消除时提取的原字回嵌，忽略文字输入和字体参数。':stage==='Set'?'检查字形和边缘，合入后可继续嵌下一行。':'已按选区修补底图。可单独导出，或继续嵌字。')
 }
 for(const k of ['Orig','Mask','Clear','Set'])el(k).onclick=()=>render(k)
 el('Match').onclick=async()=>{
  const token=++search,valid=()=>token===search&&dlg.onclose===closeSession
  el('Match').disabled=true
  const status=el('Hits')
  status.textContent='正在核对字形…'
  try{
   const text=el('Text').value.trim()
   const {found,height}=await matchLine(el('Strip'),text,{tone:el('Tone').value,vertical:mode()==='v',group:el('Group').value,lang:el('Lang').value},
    (n,total)=>{status.textContent='比对字形 '+n+' / '+total},valid)
   if(!valid())return
   status.textContent=found.length?'按相似度排序，点击试排':'当前类别没有合适的字体，请切换分类。'
   for(const {font,score} of found){
    const b=document.createElement('button')
    b.textContent=font[1]+'　'+Math.round(score*100)+'%'
    b.style.fontFamily=family(font)+',serif'
    b.onclick=()=>{
     el('Font').value=font[0];el('Size').value=Math.max(20,orbit?.band?Math.round(orbit.band.height*100):height)
     for(const key of ['Color','Track','Size','Stroke','Text','OCR'])el(key).disabled=false
     for(const item of status.children)item.setAttribute('aria-pressed',item===b)
     render('Set')
    }
    status.append(b)
   }
  }catch(e){if(valid())status.textContent=e.message}
  finally{if(valid())el('Match').disabled=false}
 }
 el('Panel').oninput=e=>{
  if(['artText','artGroup','artLang'].includes(e.target.id))resetMatch()
  if(e.target===el('Group')){
   listFonts()
   if(el('Font').value==='original'&&el('Font').options.length>1){
    const first=el('Font').querySelector('option[data-source="web"]')||el('Font').options[1]
    el('Font').value=first.value
   }
  }
  if(e.target===el('Mode')){
   el('Group').value='all';listFonts()
   if(['top','bottom'].includes(mode())){
    const top=mode()==='top'
    el('Size').value=top?84:67;el('Span').value=top?96:246;el('Lang').value=top?(press?.lang==='chi_tra'?'chi_tra':'chi_sim'):'eng'
    el('Font').value=top?(press?.lang==='chi_tra'?'wen-bold':'ma-shan-zheng'):'tinos-700'
   }
   stage='Mask'
  }
  if(e.target===el('Font')||e.target===el('Mode')||e.target===el('Group')){
   const lock=el('Font').value==='original'
   for(const key of ['Color','Track','Size','Stroke','Text','OCR'])el(key).disabled=lock
  }
  if(!el('Type').contains(e.target)){invalidate();render(stage)}
  else if(stage==='Set')render(stage)
 }
 const point=e=>{const rect=canvas.getBoundingClientRect();return [Math.round(Math.max(0,Math.min(w,(e.clientX-rect.x)/scale))),Math.round(Math.max(0,Math.min(h,(e.clientY-rect.y)/scale)))]}
 canvas.onpointerdown=e=>{
  if(mode()==='rows'||busy||e.button!==0)return
  version++;drag=point(e);canvas.setPointerCapture(e.pointerId)
 }
 canvas.onpointermove=e=>{
  if(!drag)return
  const [x,y]=point(e);g.drawImage(original,0,0);g.fillStyle='#00b7dc55';g.fillRect(...drag,x-drag[0],y-drag[1])
 }
 canvas.onpointerup=e=>{
  if(!drag)return
  const [l,t]=drag,[r,b]=point(e);drag=null
  if(Math.abs(l-r)<3&&Math.abs(t-b)<3){
   const rgb=original.getContext('2d').getImageData(Math.min(l,w-1),Math.min(t,h-1),1,1).data
   el('Color').value='#'+[...rgb.slice(0,3)].map(x=>x.toString(16).padStart(2,'0')).join('')
   render(stage);say('已吸取原图墨色 '+el('Color').value);return
  }
  if(Math.abs(l-r)>4&&Math.abs(t-b)>4)box=[Math.min(l,r),Math.min(t,b),Math.max(l,r),Math.max(t,b)]
  invalidate();render('Mask')
 }
 canvas.onpointercancel=()=>{drag=null;render('Mask')}
 el('Ovis').disabled=false;el('Lines').hidden=true
 el('Ovis').onclick=async()=>{
  el('Ovis').disabled=true;say('正在本机识读原图…')
  try{
   const lines=await readLocal(cut(photo,full,4500))
   if(!dlg.open||!canvas.width||dlg.onclose!==closeSession)return
   el('Lines').replaceChildren(new Option('选取一行',''),...lines.map(t=>new Option(t,t)))
   el('Lines').hidden=false;say('本机候选已就绪，可分区选取各行。')
  }catch(e){if(dlg.onclose===closeSession)say(e.message)}
  finally{if(dlg.onclose===closeSession)el('Ovis').disabled=false}
 }
 el('Lines').onchange=()=>{
  if(!el('Lines').value)return
  resetMatch();el('Text').value=el('Lines').value;el('Lines').value=''
  if(stage==='Set')render('Set')
 }
 el('OCR').onclick=async()=>{
  if(busy)return
  busy=true;const id=version
  el('OCR').disabled=true
  try{
   const tmp=surface(w,h),ctx=tmp.getContext('2d')
   ctx.drawImage(original,0,0);ctx.globalCompositeOperation='destination-in'
   if(attach&&!orbit){
    const [x,y,r,b]=box
    ctx.fillRect(x,y,r-x,b-y)
   }else ctx.drawImage(selection,0,0)
   const c=orbit?unwrap(tmp,orbit,!!orbit.band):cut(tmp,box),a=c.getContext('2d')
   const im=a.getImageData(0,0,c.width,c.height),d=im.data
   for(let i=0;i<d.length;i+=4){
    const min=Math.min(d[i],d[i+1],d[i+2]),max=Math.max(d[i],d[i+1],d[i+2])
    const v=d[i+3]<128?255:el('Tone').value==='color'?(max-min>=num('Threshold')?0:255):el('Tone').value==='light'?255-max:min
    d[i]=d[i+1]=d[i+2]=v;d[i+3]=255
   }
   a.putImageData(im,0,0)
   const z=Math.max(.2,Math.min(3,72/c.height)),sx=orbit&&el('Lang').value==='eng'?1.8:1
   const ratio=orbit?z:Math.max(1,z),input=surface(Math.round(c.width*ratio*sx)+24,Math.round(c.height*ratio)+24)
   const pad=input.getContext('2d')
   pad.fillStyle='white';pad.fillRect(0,0,input.width,input.height)
   pad.drawImage(c,12,12,input.width-24,input.height-24)
   const [res]=await recognize(input,[{kind:'column',box:[0,0,input.width,input.height],dir:mode()==='v'?'v':'h',single:true}],el('Lang').value,say)
   if(version!==id||dlg.onclose!==closeSession)return
   const text=res.rows.map(r=>r.text).join('')
   if(stage==='Set')await render('Mask')
   if(text){resetMatch();el('Text').value=text}
   say(text?'识别完成，请对照上方展开图校字。':'未识别出文字，请调整选区或直接输入。')
  }catch(e){if(dlg.onclose===closeSession)say(e.message)}finally{busy=false;if(dlg.onclose===closeSession)el('OCR').disabled=false}
 }
 el('Attach').hidden=!attach
 el('Attach').onclick=()=>{
  const text=el('Text').value.trim()
  if(!text)return say('请识别或输入题字后再加入版面。')
  const dir=mode()==='v'?'v':'h'
  let outline,cells,bounds=box.slice()
  if(orbit){
   const points=[]
   for(let j=0;j<=120;j++)points.push(orbit.point(j/120,0))
   for(let j=120;j>=0;j--)points.push(orbit.point(j/120,1))
   const bbox=pts=>{
    const x=pts.map(p=>p[0]),y=pts.map(p=>p[1])
    return [Math.floor(Math.min(...x)),Math.floor(Math.min(...y)),Math.ceil(Math.max(...x)),Math.ceil(Math.max(...y))]
   }
   bounds=bbox(points)
   const [x,y,u,v]=bounds
   outline=points.map(([a,b])=>[(a-x)/(u-x),(b-y)/(v-y)])
   const chars=Array.from(text)
   const metrics=surface(1,1).getContext('2d'),face=fonts.find(f=>f[0]===el('Font').value)
   metrics.font='100px '+(face?family(face):'serif')
   const widths=advances(metrics,chars).map(p=>Math.max(1,p.width+p.kern))
   const total=widths.reduce((a,b)=>a+b,0)
   let pos=0
   cells=widths.map(width=>{
    const start=pos;pos+=width
    return bbox([0,.5,1].flatMap(j=>[0,1].map(v=>orbit.point((start+j*width)/total,v))))
   })
  }
  attach({box:bounds,outline,cells,text,dir,label:el('Mode').selectedOptions[0].textContent+' · '+text.slice(0,14)})
  say('已加入版面。可继续框下一段，关闭后点「识别并应用」保存。')
 }
 el('Save').onclick=()=>{
  const file=name+(stage==='Set'?'-嵌字':'-底图')+'.png'
  canvas.toBlob(b=>b?download(b,file):say('图片过大，无法导出。'))
 }
 function extract(){
  prepare()
  const layer=surface(w,h),ctx=layer.getContext('2d')
  const src=original.getContext('2d').getImageData(0,0,w,h),dst=clean.getContext('2d').getImageData(0,0,w,h).data
  for(let i=0;i<dst.length;i+=4)if(src.data[i]===dst[i]&&src.data[i+1]===dst[i+1]&&src.data[i+2]===dst[i+2])src.data[i+3]=0
  ctx.putImageData(src,0,0);return layer
 }
 el('Layer').onclick=()=>{
  extract().toBlob(b=>download(b,name+'-原字.png'))
 }
 el('Commit').onclick=()=>{
  previous=original;original=surface(w,h);original.getContext('2d').drawImage(canvas,0,0)
  el('Text').value='';el('Undo').disabled=false;invalidate();render('Orig');say('已合入，可撤销最近一层。')
 }
 el('Undo').onclick=()=>{original=previous;previous=null;el('Undo').disabled=true;invalidate();render('Orig')}
 el('Less').onclick=()=>zoom(.8);el('Fit').onclick=()=>zoom();el('More').onclick=()=>zoom(1.25)
 el('Exit').onclick=()=>dlg.close()
 const resize=new ResizeObserver(()=>{if(fitted&&dlg.open)zoom()})
 resize.observe(view)
 dlg.onclose=closeSession
 function closeSession(){
  resize.disconnect();version++;canvas.width=el('Strip').width=0
  for(const item of dlg.querySelectorAll('*'))for(const event of ['onclick','oninput','onpointerdown','onpointermove','onpointerup','onpointercancel'])if(item[event])item[event]=null
  dlg.onclose=null
 }
 dlg.showModal();zoom();invalidate();render('Mask')
}
