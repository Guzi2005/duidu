import {columns,mountPress,arrange,download,pageLayer} from './press.js'
import {inside} from './regions.mjs'
import {cut} from './press-ocr.js'
let activeClip=null,sectionBox=null
function projectRegion(box){
 const p=page.cleanup
 if(!p||!(p.flat||p.tilt)||!displayURL)return box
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
 rows=a?page.rows.filter(r=>inside(r.orig||r.box,a.box)):page.rows
 undo=[];redoEdits=[];pick(rows.length?0:-1,-1,false);fit()
 for(const [i,el] of [...$('clipList').children].entries())el.setAttribute('aria-current',String(i===columns(page).indexOf(a)+1))
 $('clipDownload').disabled=!a
}
function side(open){
 $('clippings').hidden=!open
 $('clipToggle').setAttribute('aria-expanded',open)
 if(mode==='fit')fit()
}
$('clipToggle').onclick=()=>side($('clippings').hidden)
$('clipClose').onclick=()=>side(false)
$('clipDownload').onclick=async()=>{
 if(!activeClip)return
 const a=activeClip,img=await loadScan(page)
 cut(img,a.box).toBlob(blob=>download(blob,(a.label||'栏目')+'.png'))
}
function thumbnails(){
 const p=page
 const list=$('clipList')
 list.replaceChildren()
 $('clipDownload').disabled=true
 side(!!columns(p).length&&innerWidth>900)
 loadScan(p).then(img=>{
  if(page!==p)return
  for(const [i,a] of [null,...columns(p)].entries()){
   const btn=document.createElement('button');btn.className='clip';btn.setAttribute('aria-current',String(!i))
   const mini=cut(img,a?.box||[0,0,p.w,p.h],220)
   btn.append(mini,a?a.label||'栏目 '+i:'整版')
   btn.onclick=()=>{selectClip(a);if(innerWidth<=900)side(false)}
   list.append(btn)
  }
 }).catch(()=>notify('缩略图读取失败'))
}
$('photo').addEventListener('load',()=>{
 if(!page)return
 clipSheets()
 pageLayer(page,$('photo'),$('facsimile'),projectRegion)
 if(activeClip&&mode==='fit')fit()
})
mountPress({getPage:()=>page,save:async layout=>{
 const book=await shelf('get',bookId)
 if(!book?.[index])throw Error('原书已移除，无法保存')
 const next=book[index]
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
 await shelf('put',bookId,book)
 sessionStorage.setItem('layoutReturn/'+bookId,String(index))
 location.reload()
}})

$('pressPrint').onclick=async()=>{
 const source=$('right').querySelector('svg'),out=getCanvas(page.w,page.h),ctx=out.getContext('2d')
 ctx.fillStyle='white';ctx.fillRect(0,0,page.w,page.h)
 const layer=$('facsimile')
 if(!layer.hidden)ctx.drawImage(layer,0,0)
 await document.fonts.ready
 for(const glyph of source.querySelectorAll('text')){
  const font=getComputedStyle(glyph)
  ctx.fillStyle='#111';ctx.textAlign='center';ctx.font=font.fontSize+' '+font.fontFamily
  const args=[glyph.textContent,+glyph.getAttribute('x'),+glyph.getAttribute('y')]
  if(glyph.hasAttribute('textLength'))args.push(+glyph.getAttribute('textLength'))
  ctx.fillText(...args)
 }
 const label=activeClip?.label||page.name
 cut(out,sectionBox?.map(Math.round)||[0,0,page.w,page.h]).toBlob(blob=>download(blob,label+'-图文稿.png'))
}
