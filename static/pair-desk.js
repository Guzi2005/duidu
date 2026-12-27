import {loadShapes,pairShapes} from './print-shape.mjs'
import {loadCounts,periodicalHints} from './periodical.mjs'
import {scanPage,analyze,pairItems,pairHints} from './bank-source.mjs'
import {sh11Review} from './sh11-review.mjs'
import {modelRead,browserRead,retryStrips} from './pair-engine.js'
import {comparison,fitRotated} from './pair-align.mjs'
import {reviewHTML} from './pair-review.mjs'
import {maskedColumn} from './press-ocr.js'
import {rotation,upright} from './deskew.mjs'

export function reviewSections(img,regions,rows,local){
 const sections=comparison(regions,rows,local)
 regions.forEach((a,i)=>{
  if(!a.turn)return
  const c=upright(maskedColumn(img,a,[]).c,a.turn,a)
  fitRotated(sections[i],a,c.getContext('2d').getImageData(0,0,c.width,c.height).data,c.width,c.height,rotation(a.box,a.turn))
 })
 return sections
}
export async function runPair({img,p,regions,selected,language,say,download,one}){
 const sample=!one&&p.paperSample==='sh11'&&regions.length&&regions.every(r=>r.auto&&!r.rows.length)
 const jobs=structuredClone(one?[regions[selected]]:sample?sh11Review(p.w,p.h):regions.filter(r=>r.kind==='column'))
 if(!jobs.length||jobs[0]?.kind!=='column')throw Error('请先选中文字框。')
 if(!sessionStorage.getItem('ovisToken'))throw Error('双读需先在书架接入本机 OvisOCR3。')
 const all=sample?[]:regions
 let first='准备中',second='准备中'
 const progress=()=>say('浏览器 '+first+'　·　本机 '+second)
 const show=s=>{first=s;progress()}
 const read=async()=>{
  const rows=await browserRead(img,jobs,language,show,all)
  await retryStrips(img,jobs,rows,language,show)
  show('已完成')
  return rows
 }
 const [rows,local]=await Promise.allSettled([read(),modelRead(img,jobs,n=>{second=n+' / '+jobs.length;progress()},all)])
 if(rows.status==='rejected')throw rows.reason
 if(local.status==='rejected')throw local.reason
 const data=reviewSections(img,jobs,rows.value,local.value)
 const c=document.createElement('canvas')
 c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext('2d').drawImage(img,0,0)
 const counts=/chi/.test(language)?loadCounts():null
 const index=counts?loadShapes():null
 let hints={},shapes={}
 try{
  say('正在从同版字样核对分歧…')
  const items=pairItems(data,jobs)
  const scan=scanPage(img,{regions:sample?jobs:regions,lang:language})
  const results=await analyze(scan,items)
  hints=pairHints(items,results)
  shapes=pairShapes(data,scan,await index)
 }catch(e){console.warn('同版集字失败，保留双读结果',e.message)}
 const html=reviewHTML(p.name,c.toDataURL('image/png'),data, {}, {}, {},null,hints,periodicalHints(data,await counts),shapes)
 c.width=0
 const open=()=>{
 const dlg=document.createElement('dialog')
 dlg.setAttribute('aria-label','逐字双读')
 dlg.style.cssText='padding:0;width:98vw;max-width:98vw;height:96dvh;border:1px solid;overflow:hidden'
 dlg.innerHTML='<div class="pressTop"><strong>双读核对</strong><span class="grow"></span><button>下载离线核对页</button><button>关闭</button></div><iframe title="逐字核对" style="width:100%;height:calc(100% - 60px);border:none"></iframe>'
 const [save,exit]=dlg.querySelectorAll('button')
 save.onclick=()=>download(new Blob([html],{type:'text/html'}),p.name+'-逐字核对.html')
 exit.onclick=()=>dlg.close();dlg.onclose=()=>dlg.remove()
 document.body.append(dlg)
 dlg.querySelector('iframe').srcdoc=html;dlg.showModal()
 }
 open()
 say('双读完成。可下载离线核对页和进度文件。')
 return open
}
