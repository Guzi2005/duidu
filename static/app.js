const $=id=>document.getElementById(id),bar=document.querySelector('progress')
let press=document.documentElement.hasAttribute('data-press')
const sample=['古者庖犧氏之王天下也','仰則觀象於天，俯則觀法於地','視鳥獸之文與地之宜','近取諸身，遠取諸物','於是始作易八卦，以垂憲象']
const canvas=document.querySelector('canvas'),demoRows=[]
{
const ctx=canvas.getContext('2d')
ctx.fillStyle='#fff';ctx.fillRect(0,0,1080,660)
ctx.fillStyle='#201f1b';ctx.textAlign='center';ctx.font='56px KaiTi, STKaiti, serif'
ctx.fillText('說 文 解 字 敘',540,128)
ctx.font='48px SimSun,serif'
demoRows.push(row('說文解字敘',[300,73,780,142],{示例甲:'說文解字敘',示例乙:'說文解字敘'}))
sample.forEach((line,i)=>{
 const y=238+i*83
 Array.from(line).forEach((c,j)=>ctx.fillText(c,122+j*53,y))
 demoRows.push(row(line,[96,y-45,96+line.length*53,y+8],{示例甲:line,示例乙:line.replace('犧','羲').replace('鳥','烏').replace('憲','惠')}))
})
}
function row(text,box,variants={Tesseract:text},level=0){
 return {text,box,variants,heat:Array.from(text,()=>level)}
}
function page(name,image,w,h,rows,engine,n){
 let proof=''
 for(const r of rows){r.at=proof.length;proof+=r.text+'\n'}
 return {name,image,w,h,rows,engine,page:n,proof,note:engine==='示例'?'示例采用模拟分歧。':''}
}
let busy=false
async function run(job,id=crypto.randomUUID()){
 if(busy)return
 busy=true;bar.hidden=false;bar.removeAttribute('value')
 $('message').textContent='正在读取文献…'
 try{
  const book=await job()
  if(!book.length)throw Error('没有可导入的页面')
  book.forEach((p,i)=>{p.id=String(i+1).padStart(3,'0');p.key=id+'-'+p.id})
  await shelf('put',id,book)
  if(book[0].engine==='报刊')sessionStorage.setItem('pressNew/'+id,'1')
  location.href=(new URLSearchParams(location.search).get('target')==='metadata'&&!press?'/metadata#':'/read#')+id
 }catch(e){
  $('message').textContent=e.name==='AbortError'?'':e.message
  busy=false;bar.hidden=true
 }
}
$('sample').onclick=()=>run(async()=>[page('說文解字敘',await new Promise(r=>canvas.toBlob(r)),1080,660,demoRows,'示例')],'sample')
for(const button of document.querySelectorAll('[data-paper]'))button.onclick=()=>run(async()=>{
 const key=button.dataset.paper,native=key==='sh11-native'
 $('message').textContent='正在载入报刊原版…'
 const response=await fetch('/papers/'+key+'.webp')
 if(!response.ok)throw Error('报刊载入失败，请稍后重试。')
 const blob=await response.blob(),bitmap=await createImageBitmap(blob)
 const name=button.parentElement.querySelector('strong').textContent+(native?'（原图）':'')+'　'+button.parentElement.querySelector('a').textContent.replace(' ↗','')
 const item=page(name,blob,bitmap.width,bitmap.height,[],'报刊')
 bitmap.close()
 item.paperSample=native?'sh11':key
 if(key==='tribune'||key==='xplor')item.lang='eng'
 if(key==='people')item.lang='chi_sim'
 return [item]
})
async function refresh(){
 const items=await shelf('get')
 $('books').replaceChildren()
 for(const item of items.sort((a,b)=>b.time-a.time)){
  const div=document.createElement('div'),link=document.createElement('a'),info=document.createElement('small'),del=document.createElement('button')
  div.className=item.engine==='报刊'?'book paperBook':'book';link.href='/read#'+item.id;link.textContent=item.name
  info.textContent=item.engine+'　'+item.count+' 页'
  del.textContent='移除';del.onclick=async()=>{
   if(confirm('从此浏览器删除《'+item.name+'》和校勘草稿？')){await shelf('delete',item.id);refresh()}
  }
  div.append(link,info)
  if(item.engine!=='报刊'){
   const entry=document.createElement('button')
   entry.textContent='扉页核验'
   entry.onclick=()=>location.href='/metadata#'+item.id
   div.append(entry)
  }
  if(item.engine!=='报刊'&&item.engine!=='示例'){
   const retry=document.createElement('button')
   retry.textContent='重新识别';retry.title='用原图另存一份，保留已有校勘稿'
   retry.onclick=()=>run(async()=>{
    const originals=await shelf('get',item.id)
    const copy=await readFiles([],originals.map(p=>[p.name,p.image,p.page]),false,originals[0].ocrLanguage||originals[0].lang)
    copy[0].name=item.name.replace(/（重新识别）$/,'')+'（重新识别）'
    return copy
   })
   div.append(retry)
  }
  div.append(del);$('books').append(div)
 }
}
const switcher=$('modeSwitch'),workspace=$('workspace')
const modes=[...switcher.querySelectorAll('a')]
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let fading,revision=0
function fade(to,duration,easing){
 const from=getComputedStyle(workspace).opacity
 fading?.cancel()
 if(reduced.matches||Number(from)===to||!workspace.animate){
  workspace.style.opacity=to
  return Promise.resolve()
 }
 workspace.style.opacity=to
 fading=workspace.animate([{opacity:from},{opacity:to}],{duration,easing})
 return fading.finished.catch(()=>{})
}
async function changeMode(next){
 const id=++revision
 switcher.toggleAttribute('data-right',next)
 for(const [i,link] of modes.entries()){
  if(Boolean(i)===next)link.setAttribute('aria-current','page')
  else link.removeAttribute('aria-current')
 }
 if(next!==press){
  workspace.inert=true
  await fade(0,138,'cubic-bezier(.4,0,.85,.6)')
  if(id!==revision)return
  press=next
  document.documentElement.toggleAttribute('data-press',press)
  document.title=press?'报刊　对读':'对读　文献校勘台'
  if(!busy)$('message').textContent=''
 }
 workspace.inert=false
 await fade(1,220,'cubic-bezier(.18,.74,.27,1)')
}
for(const link of modes)link.onclick=e=>{
 if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
 e.preventDefault()
 if(location.pathname===link.pathname)return
 history.pushState(null,'',link.pathname)
 changeMode(link===modes[1])
}
switcher.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight'].includes(e.key))return
 e.preventDefault()
 const link=modes[Number(e.key==='ArrowRight')]
 link.focus();link.click()
}
window.addEventListener('popstate',()=>changeMode(/^\/press(?:\.html|\/)?$/.test(location.pathname)))


window.onpageshow=()=>{busy=false;bar.hidden=true;$('message').textContent='';refresh().catch(()=>{$('books').textContent='请允许浏览器使用本地存储。'})}
$('pick').onclick=()=>$('files').click()
if(new URLSearchParams(location.search).get('target')==='metadata'){
 document.querySelector('h1.docOnly').textContent='识别扉页与版权页'
 document.querySelector('p.docOnly').textContent='选择同一册的图片或 PDF 页码，识别后进入扉页核验。多页可在核验时用「选页」合并。'
}
const connector=$('connect'),code=$('accessCode'),state=$('connection')
let ndlReady=false,japanesePrint=false
let token=sessionStorage.getItem('ovisToken')||''
const paired=()=>{ $('batch').textContent=token?(ndlReady?'本机双引擎已接入':'OvisOCR3 已接入'):'接入本机引擎';$('disconnect').hidden=!token }
import {localRequest} from './ovis.js'
function disconnect(){
 ndlReady=false;japanesePrint=false;token='';sessionStorage.removeItem('ovisToken');paired()
 code.value='';state.textContent='已断开本页连接。'
}
async function verify(key){
 if(!/^[\w-]{32}$/.test(key))return state.textContent='请粘贴完整的本机接入码。'
 const controls=connector.querySelectorAll('button,input')
 controls.forEach(b=>b.disabled=true)
 state.textContent='正在验证本机连接…'
 try{
  const data=await localRequest(key,'check')
  if(data.service!=='OvisOCR3')throw Error('连接器版本不匹配。')
  ndlReady=!!data.ndl;japanesePrint=!!data.japanesePrint;token=key;sessionStorage.setItem('ovisToken',key);paired();code.value=''
  state.textContent=ndlReady?'已连接 OvisOCR3 和 NDLOCR-Lite。':'已连接 OvisOCR3。安装 NDLOCR-Lite 并重启连接器后可用日文引擎。'
  $('closeConnect').textContent='完成'
 }catch(e){
  if(key===token)disconnect()
  state.textContent=e.message
 }finally{controls.forEach(b=>b.disabled=false)}
}
function showConnect(){
 code.value='';state.textContent=token?'已接入，可重新验证。':'接入码仅在当前标签页保存。'
 $('closeConnect').textContent='关闭'
 connector.showModal()
}
paired()
$('batch').onclick=showConnect
$('closeConnect').onclick=()=>connector.close()
$('disconnect').onclick=disconnect
$('offlineImport').onclick=()=>{connector.close();$('folder').click()}
$('testConnect').onclick=()=>verify(code.value.trim()||token)
code.onkeydown=e=>{if(e.key==='Enter')$('testConnect').click()}
if(location.hash.startsWith('#ovis=')){
 const key=location.hash.slice(6)
 history.replaceState(null,'',location.pathname)
 showConnect();verify(key)
}else if(token){
 const saved=token
 localRequest(saved,'check').then(data=>{if(token===saved){ndlReady=!!data.ndl;japanesePrint=!!data.japanesePrint;paired()}}).catch(()=>{if(token===saved)disconnect()})
}
function usePrintDefault(){
 if($('ocrEngine').value!=='web'||!['jpn','jpn_vert'].includes($('ocrLanguage').value)||!ndlReady)return
 $('ocrEngine').value=japanesePrint?'japanese':'ndl'
 $('ocrEngine').onchange()
}
function printInfo(){
 $('printInfo').hidden=!['jpn','jpn_vert'].includes($('ocrLanguage').value)
}
$('ocrLanguage').onchange=()=>{printInfo();usePrintDefault()}
$('ocrEngine').onchange=()=>{
 const engine=$('ocrEngine').value
 $('languageField').hidden=engine!=='web'
 $('localNote').hidden=engine==='web'&&ndlReady
 $('localNote').textContent=engine.startsWith('fusion-')?'浏览器定位字行并放大复读，接入本机 OvisOCR3 比对拼写和附加符号。原读保留在候选中。':engine==='japanese'?'日文印刷书 · NDLOCR-Lite 主读正文和旁注，OvisOCR3 辅助复核。':engine==='ndl'?'本机识别日文印刷体，按阅读顺序保留行框。':engine==='ovis'?'仅发送到本机连接器，保留双引擎校勘结果。':token?'本机未启用 NDLOCR-Lite，请更新连接器并安装引擎。':'启动「接入对读.cmd」后可选本机引擎。'
}

for(const key of ['files','folder'])$(key).onchange=e=>{
 const files=[...e.target.files];e.target.value=''
 if(files.length)run(()=>key==='folder'?localBatch(files):readFiles(files))
}
document.ondragover=e=>{e.preventDefault();document.body.classList.add('drag')}
document.ondragleave=()=>document.body.classList.remove('drag')
if(location.hash==='#import'){showConnect();state.textContent='点击「导入已有批次」选择本机校勘目录。'}
document.ondrop=e=>{
 e.preventDefault();document.ondragleave()
 const files=[...e.dataTransfer.files]
 const entry=e.dataTransfer.items[0]?.getAsFileSystemHandle?.()
 run(async()=>{
  const asPress=press
  const dir=await entry
  if(dir?.kind!=='directory')return readFiles(files,null,asPress)
  if(asPress)throw Error('请拖入报刊原图或 PDF。')
  const index=await (await dir.getFileHandle('index.html')).getFile()
  return parseBatch(index,async id=>{
   check(/^\d+$/.test(id))
   const folder=await dir.getDirectoryHandle(id)
   return (await folder.getFileHandle('source.png')).getFile()
  })
 })
}
function check(ok){if(!ok)throw Error('批次格式不匹配。请选择含 index.html 和各页 source.png 的对读批次目录。')}
const box=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)
async function localBatch(files){
 const map=new Map(files.map(f=>[f.webkitRelativePath.split('/').slice(1).join('/'),f]))
 return parseBatch(map.get('index.html'),id=>map.get(id+'/source.png'))
}
async function parseBatch(index,getImage){
 check(index&&index.size<50000000)
 const html=await index.text()
 const prefix='const batch=',a=html.indexOf(prefix),b=html.indexOf(', $=id=>document.getElementById',a)
 check(a>=0&&b>a)
 const pages=JSON.parse(html.slice(a+prefix.length,b))
 check(Array.isArray(pages))
 return importProof(pages,getImage)
}
async function importProof(pages,getImage){
 return Promise.all(pages.map(async p=>{
  const image=await getImage(p.id)
  check(/^\d+$/.test(p.id)&&image?.type==='image/png'&&typeof p.name==='string'&&typeof p.proof==='string'&&Number.isFinite(p.w)&&Number.isFinite(p.h)&&p.rows.length)
  const rows=p.rows.map(r=>{
   check(box(r.box)&&typeof r.text==='string'&&Number.isInteger(r.at)&&Array.isArray(r.heat)&&Object.values(r.variants).every(t=>typeof t==='string'))
   const x=row(r.text,r.box,r.variants)
   x.at=r.at;x.heat=r.heat.map(n=>[1,2,3].includes(n)?n:0)
   if(r.cells?.length===Array.from(r.text).length&&r.cells.every(box))x.cells=r.cells
   for(const k of ['em','titleEm','stretch','wrapFrom'])if(Number.isFinite(r[k]))x[k]=r[k]
   if(/^[a-z]+$/.test(r.face))x.face=r.face
   if(r.shape)x.shape=r.shape
   return x
  })
  const readings=Array.isArray(p.readings)?p.readings.filter(m=>m&&Number.isInteger(m.row)&&rows[m.row]&&Number.isInteger(m.start)&&Number.isInteger(m.end)&&m.start>=0&&m.start<m.end&&typeof m.base==='string'&&typeof m.reading==='string'&&typeof m.kind==='string'&&box(m.box)&&rows[m.row].text.slice(m.start,m.end)===m.base).map(({row,start,end,base,reading,box,kind})=>({row,start,end,base,reading,box,kind})):[]
  return {image,rows,readings,wordSeeds:Array.isArray(p.wordSeeds)?p.wordSeeds.filter(e=>e?.action==='摘录'):[],engine:['NDLOCR-Lite','NDLOCR-Lite + OvisOCR3'].includes(p.engine)?p.engine:'OvisOCR3',name:p.name,w:p.w,h:p.h,proof:p.proof,note:String(p.note||''),page:Number(p.page),limited:!!p.limited,missing:Number(p.missing)}
 }))
}
function selection(max){
 const result=new Set()
 for(const item of $('range').value.split(/[,，]/)){
  const match=item.trim().match(/^(\d+)(?:-(\d+))?$/)
  const start=Number(match?.[1]),end=Number(match?.[2]||start)
  if(!start||start>end||end>max||end-start>=20)throw Error('请检查页码范围，本文件共 '+max+' 页，每批最多 20 页。')
  for(let i=start;i<=end;i++)result.add(i)
 }
 return result
}
function pickPages(name,count){
 if(count===1)return [1]
 const dialog=$('pdfPages'),form=dialog.querySelector('form')
 $('pdfName').textContent=name+'　共 '+count+' 页'
 $('pdfHint').textContent='例如 1-3,5　每批最多 20 页'
 $('range').value='1'
 return new Promise((resolve,reject)=>{
  let pages
  dialog.onclose=()=>pages?resolve(pages):reject(new DOMException('取消','AbortError'))
  $('cancelPages').onclick=()=>dialog.close()
  form.onsubmit=e=>{
   e.preventDefault()
   try{
    const result=selection(count)
    if(result.size>20)throw Error('每批最多 20 页。')
    pages=result;dialog.close()
   }catch(error){$('pdfHint').textContent=error.message}
  }
  dialog.showModal();$('range').select()
 })
}
async function* inputs(files,printMode){
 for(const file of files){
  if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){
   const pdf=await import('/vendor/pdf.min.mjs')
   pdf.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.min.mjs'
   const task=pdf.getDocument({data:await file.arrayBuffer(),cMapUrl:'/vendor/cmaps/',cMapPacked:true,standardFontDataUrl:'/vendor/standard_fonts/',wasmUrl:'/vendor/wasm/',isEvalSupported:false});const doc=await task.promise
   try{
    for(const n of await pickPages(file.name,doc.numPages)){
     const p=await doc.getPage(n),v=p.getViewport({scale:1})
     const render=async hd=>{
      const scale=hd?Math.min(4600/Math.max(v.width,v.height),Math.sqrt(15500000/(v.width*v.height))):2200/Math.max(v.width,v.height)
      const viewport=p.getViewport({scale}),c=document.createElement('canvas')
      c.width=Math.ceil(viewport.width);c.height=Math.ceil(viewport.height)
      await p.render({canvasContext:c.getContext('2d'),viewport}).promise
      return new Promise(resolve=>c.toBlob(resolve))
     }
     const hd=printMode()
     try{yield [file.name,await render(hd),n,hd?null:()=>render(true)]}finally{p.cleanup()}
    }
   }finally{await task.destroy()}
  }else{
   if(!/^image\/(png|jpeg|webp)$/.test(file.type))throw Error('请使用 PNG、JPEG、WebP 或 PDF。')
   yield [file.name,file,null]
  }
 }
}
function chooseLanguage(source,previous){
 const dialog=$('ocrSetup'),select=$('ocrLanguage')
 $('engineField').hidden=false
 const engines=$('ocrEngine')
 for(const value of ['ovis','fusion-pol','fusion-lit'])engines.querySelector('[value='+value+']').disabled=!token
 engines.querySelector('[value=ndl]').disabled=!ndlReady
 engines.querySelector('[value=japanese]').disabled=!japanesePrint
 const bookLanguage=previous||localStorage.getItem('duidu/last-print')
 const japanese=['jpn','jpn_vert','ndl','japanese'].includes(bookLanguage)||(!bookLanguage&&/[ぁ-ヿ]|日本語|日文(?:印刷|书|書)/.test(source))
 const western=bookLanguage?.replace(/^fusion-/,'')
 const pair=['pol','lit'].includes(western)
 engines.value=token&&pair&&(!previous||previous.startsWith('fusion-'))?'fusion-'+western:japanese&&ndlReady?(japanesePrint?'japanese':'ndl'):token&&(!previous||previous==='ovis')?'ovis':'web'
 $('ocrEngine').onchange()
 $('ocrSource').textContent=source
 if(bookLanguage||japanese)select.value=japanese&&!['jpn','jpn_vert'].includes(bookLanguage)?'jpn_vert':western
 if(!select.value)select.value='chi_sim+eng'
 printInfo()
 dialog.returnValue=''
 $('ocrCancel').onclick=()=>dialog.close('cancel')
 return new Promise((resolve,reject)=>{
  dialog.onclose=()=>dialog.returnValue==='start'?resolve(engines.value==='web'?select.value:engines.value):reject(new DOMException('取消','AbortError'))
  dialog.showModal()
 })
}
async function readFiles(files,originals,asPress=press,previous){
 const pages=[]
 let worker,language,localKey,combined
 try{
  const printMode=()=>language==='japanese'||language==='ndl'
  for await(const [name,input,n,highRes] of originals||inputs(files,printMode)){
   let image=input
   if(pages.length>=20)throw Error('每批最多 20 页，请缩小选取范围。')
   const bitmap=await createImageBitmap(image),{width:w,height:h}=bitmap;bitmap.close()
   if(w*h>24000000)throw Error('请缩小至 2400 万像素以内。')
   if(!originals&&asPress){pages.push(page(name,image,w,h,[],'报刊',n));continue}
   if(!language){
    const count=originals?.length||files.length
    bar.hidden=true
    $('message').textContent=''
    language=await chooseLanguage(name+(count>1?' 等 '+count+(originals?' 页':' 个文件'):''),previous)
    if(!originals&&!['japanese','ovis','ndl'].includes(language))localStorage.setItem('duidu/last-print',language)
    combined=language.startsWith('fusion-')
    if(combined)language=language.slice(7)
    localKey=token
    bar.hidden=false
   }
   if(highRes&&printMode())image=await highRes()
   if(language==='ovis'||language==='ndl'||language==='japanese'){
    const engine=language==='japanese'?'NDLOCR-Lite + OvisOCR3':language==='ndl'?'NDLOCR-Lite':'OvisOCR3'
    $('message').textContent='本机 '+engine+' 正在识别第 '+(pages.length+1)+' 页…'
    const result=await localRequest(localKey,language==='ovis'?'ocr':language,image)
    const png=new Blob([Uint8Array.from(atob(result.png),c=>c.charCodeAt(0))],{type:'image/png'})
    const [item]=await importProof(result.pages,()=>png)
    pages.push({...item,name,page:n,engine,ocrLanguage:language,...(language!=='ovis'?{lang:'jpn'}:{})})
    if(!originals)localStorage.setItem('duidu/last-print',language)
    continue
   }
   if(language.startsWith('ja-')){
    const {japaneseManuscript}=await import('./japanese.mjs')
    const source=await createImageBitmap(image)
    const kuzu=language.startsWith('ja-kuzu')
    try{
     const rows=await japaneseManuscript(source,language.endsWith('-v'),kuzu?'kuzu':'hand',(i,total)=>{
      $('message').textContent='日文分字识别　'+(i+1)+' / '+total+'　·　首次需加载字库'
     })
     if(!rows.length)throw Error('未找到可辨字形，请检查前景对比度，或使用日语印刷识别。')
     const item=page(name,image,w,h,rows,'Tesseract',n)
     item.lang='jpn';item.ocrLanguage=language
     item.engine=kuzu?'古籍草写假名':'日文手写'
     item.note='按单字识别。□ 表示暂不能确定的字或连笔，请在日文校勘中重框核对。'
     pages.push(item)
    }finally{source.close()}
    continue
   }
   if(!worker){
    $('message').textContent='载入本地识别引擎…'
    await new Promise((ok,fail)=>{
     const s=document.createElement('script');s.src='/vendor/tesseract.min.js';s.onload=ok;s.onerror=()=>fail(Error('识别引擎加载失败'));document.head.append(s)
    })
    worker=await Tesseract.createWorker(language.split('+'),1,{
     workerPath:'/vendor/worker.min.js',workerBlobURL:false,langPath:location.origin+'/vendor',corePath:location.origin+'/vendor',
     logger:m=>{if(m.status==='loading language traineddata')$('message').textContent='加载识别字库，首次使用需要下载…';if(m.status==='recognizing text'){bar.value=m.progress;$('message').textContent='识别第 '+(pages.length+1)+' 页　'+Math.round(m.progress*100)+'%'}}
    })
   }
   const vertical=language==='jpn_vert',jp=vertical||language==='jpn'
   let scan=image
   if(vertical){
    const bitmap=await createImageBitmap(image)
    scan=document.createElement('canvas');scan.width=h;scan.height=w
    const ctx=scan.getContext('2d');ctx.translate(0,w);ctx.rotate(-Math.PI/2);ctx.drawImage(bitmap,0,0);bitmap.close()
    ctx.resetTransform()
    if(w>=h&&h>=500){
     const {maskJapaneseSpread}=await import('./japanese.mjs')
     maskJapaneseSpread(scan)
    }
   }
   let {data}=await worker.recognize(scan,{tessedit_pageseg_mode:vertical?'6':'3'},{blocks:true})
   if(!data.text.trim())({data}=await worker.recognize(scan,{tessedit_pageseg_mode:vertical?'5':'6'},{blocks:true}))
   const {horizontal}=await import('./regions.mjs')
   let rows=[]
   for(const block of data.blocks||[])for(const para of block.paragraphs)for(const line of para.lines){
    if(!line.text.trim())continue
    const result=horizontal(jp?{...line,text:line.text.replace(/\s+/g,'')}:line,vertical?b=>[w-b.y1,b.x0,w-b.y0,b.x1]:undefined)
    rows.push(result)
   }
   if(vertical)rows.sort((a,b)=>b.box[2]-a.box[2]||a.box[1]-b.box[1])
   if(jp&&rows.length){
    const {repairJapanesePrint,rereadJapanese}=await import('./japanese.mjs')
    const original=await createImageBitmap(image)
    try{
     await rereadJapanese(original,rows,vertical,(i,n)=>{$('message').textContent='日文印刷复读　'+i+' / '+n})
     const left=rows.filter(r=>!r.variants['NDL PARSeq'])
     if(left.length)await repairJapanesePrint(original,left,vertical)
    }
    catch(e){console.warn('日文漏字复核未完成，保留现有识别结果。',e.message)}
    finally{original.close()}
   }
   let marks
   if(language.includes("chi")&&rows.length<=45&&w*h<=6000000){
    $('message').textContent='核对标题与字框…'
    const {displayLayout}=await import('./layout.js')
    const source=await createImageBitmap(image)
    try{({rows,marks}=await displayLayout(source,rows,worker))}finally{source.close()}
   }
   if(!rows.length)throw Error(name+' 第 '+(n||1)+' 页未识别到文字，请换用更清晰的扫描件或导入本机批次。')
   let matched=0,note=''
   if(combined){
    const {fuse,enlarged}=await import('./fusion.mjs')
    $('message').textContent='本机 OvisOCR3 正在复核第 '+(pages.length+1)+' 页…'
    try{
     const result=await localRequest(localKey,'ocr',image)
     const local=result.pages?.[0]
     if(!local?.proof?.trim()||local.limited)throw Error('本机初稿为空或被截断。')
     const scaled=await enlarged(image,worker,language).catch(()=>'')
     matched=fuse(rows,local.proof,scaled,language)
     note='与本机 OvisOCR3 对齐 '+matched+' / '+rows.length+' 行。未对齐的行保留浏览器初稿。'+(scaled?'':'本页跳过放大复读。')
    }catch(e){note='本页保留浏览器初稿。'+e.message}
   }
   const printed=jp&&rows.filter(row=>row.variants['NDL PARSeq']).length
   const item=page(name,image,w,h,rows,printed?'Tesseract + PARSeq':'Tesseract',n)
   if(jp)item.note=printed?'浏览器日文印刷复读采用 '+printed+' / '+rows.length+' 行，原读保留在候选中。':'本页使用浏览器基础字库，未采用日文印刷复读。'
   if(combined){item.note=note;if(matched)item.engine='Tesseract + OvisOCR3'}
   item.ocrLanguage=combined?'fusion-'+language:language
   item.lang=jp?'jpn':language.split('+')[0]
   if(marks?.length)item.press={keep:false,regions:marks.map(box=>({kind:'image',dir:'h',label:'印章',box,rows:[]}))}
   pages.push(item)
  }
 }finally{await worker?.terminate()}
 return pages
}
for(const id of ['pick','sample','batch'])if($(id))$(id).disabled=false
if(location.hash!=='#import')$('message').textContent=''
