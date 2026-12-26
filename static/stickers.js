import {surface} from './restore.mjs'
import {outlinePath} from './paper-layout.mjs'

import {separate} from './cutout.mjs'
export function stickers(img,regions,current,download,say){
 const list=regions.filter(a=>a.kind==='image')
 if(current&&!list.includes(current))list.unshift(current)
 if(!list.length)return say('先用矩形或套索选中一幅插图，再点「按选区提取」。')
 const dlg=document.createElement('dialog')
 dlg.id='stickerDialog'
 dlg.setAttribute('aria-label','插图贴纸')
 dlg.innerHTML='<div class="pressTop"><strong>插图贴纸</strong><select aria-label="切换插图"></select><select aria-label="提取方式"><option>沿轮廓保留纸色</option><option>自动去外纸</option><option>只留墨迹</option></select><button>换底色</button><span class="grow"></span><button>关闭</button><button class="solid">下载 PNG</button></div><div id="cutSheet"></div><div class="pressTop"><small></small>可回到版面用套索叠加或减去局部，再重新提取。</div>'
 document.body.append(dlg)
 const [pick,mode]=dlg.querySelectorAll('select'),[bg,exit,save]=dlg.querySelectorAll('button'),sheet=dlg.querySelector('#cutSheet')
 list.forEach((a,i)=>pick.add(new Option(a.label||'插图 '+(i+1),i)))
 pick.selectedIndex=Math.max(0,list.indexOf(current))
 let c
 function draw(){
  const a=list[pick.selectedIndex],[l,t,r,b]=a.box,w=r-l,h=b-t
  c=surface(w,h)
  const g=c.getContext('2d')
  g.save();g.clip(outlinePath(a,true),'evenodd');g.drawImage(img,-l,-t);g.restore()
  if(mode.selectedIndex){
   const im=g.getImageData(0,0,w,h)
   separate(im.data,w,h,mode.selectedIndex===2)
   g.putImageData(im,0,0)
  }
  sheet.replaceChildren(c)
  dlg.querySelector('small').textContent=w+' × '+h+' px　透明 PNG'
 }
 pick.onchange=()=>{
  const a=list[pick.selectedIndex]
  mode.selectedIndex=a.outline||a.polygons?0:1
  draw()
 }
 mode.onchange=draw
 bg.onclick=()=>sheet.classList.toggle('dark')
 exit.onclick=()=>dlg.close()
 save.onclick=()=>{
  const name=pick.selectedOptions[0].text.replace(/[\\/:*?"<>|]/g,'_')
  c.toBlob(blob=>{if(blob)download(blob,name+'.png')})
 }
 dlg.onclose=()=>dlg.remove()
 pick.onchange();dlg.showModal()
}

export function pickSticker(img,download){
 const dlg=document.createElement('dialog')
 dlg.id='pointDialog'
 dlg.setAttribute('aria-label','点取贴纸')
 dlg.innerHTML='<div class="pressTop"><strong>点取贴纸</strong><button>放大</button><button>适合窗口</button><label><input type="checkbox" checked> 点击即下载</label><span class="grow"></span><button>关闭</button></div><div id="pointGrid"><div id="pointPage"></div><aside><div id="pointResult">点一下原图里的插图</div><div class="pressTop"><button>换底色</button><button class="solid" disabled>下载 PNG</button></div><small role="status">直接从扫描图识别轮廓。相连的图案会一起提取。</small></aside></div>'
 const [zoom,fit,exit,bg,save]=dlg.querySelectorAll('button')
 const page=dlg.querySelector('#pointPage'),result=dlg.querySelector('#pointResult'),msg=dlg.querySelector('small')
 const auto=dlg.querySelector('input'),photo=img.cloneNode()
 photo.alt='点按插图提取透明贴纸';photo.draggable=false
 page.append(photo)
 document.body.append(dlg)
 dlg.showModal()
 let worker,waiting=false,blob,name
 function finish(text){waiting=false;photo.style.cursor='';msg.textContent=text}
 function reset(){
  photo.style.width='';photo.style.maxHeight='';photo.style.maxWidth=''
  page.scrollTo(0,0)
 }
 fit.onclick=reset
 zoom.onclick=()=>{
  const ratio=Math.min(4*img.naturalWidth,photo.width*1.5)
  photo.style.maxWidth='none';photo.style.width=ratio+'px';photo.style.maxHeight='none'
 }
 exit.onclick=()=>dlg.close()
 dlg.onclose=()=>{worker?.terminate();dlg.remove()}
 bg.onclick=()=>result.classList.toggle('dark')
 save.onclick=()=>download(blob,name)
 photo.onclick=e=>{
  if(waiting)return
  const rect=photo.getBoundingClientRect(),w=img.naturalWidth,h=img.naturalHeight
  const x=Math.floor((e.clientX-rect.left)*w/rect.width),y=Math.floor((e.clientY-rect.top)*h/rect.height)
  if(w*h>44000000){finish('原图过大，请先裁切。');return}
  waiting=true;photo.style.cursor='progress';save.disabled=true
  msg.textContent='正在提取轮廓…'
  result.replaceChildren()
  try{
   if(worker){worker.postMessage({x,y});return}
   worker=new Worker(new URL('./point-worker.js',import.meta.url),{type:'module'})
   worker.onerror=()=>{worker.terminate();worker=null;finish('未能读取插图，请重新打开原图。')}
   worker.onmessage=({data:cut})=>{
    if(cut.error){finish(cut.error);return}
    const c=surface(cut.width,cut.height)
    c.getContext('2d').putImageData(new ImageData(cut.data,c.width,c.height),0,0)
    result.replaceChildren(c)
    name='插图-'+cut.x+'-'+cut.y+'.png'
    c.toBlob(file=>{
     if(!dlg.open)return
     if(!file){finish('无法生成 PNG，请重试。');return}
     blob=file;save.disabled=false
     finish(c.width+' × '+c.height+' px　可继续点取其他插图')
     if(auto.checked)download(blob,name)
    })
   }
   const c=surface(w,h),g=c.getContext('2d')
   g.drawImage(img,0,0)
   const image=g.getImageData(0,0,w,h)
   c.width=0
   worker.postMessage({image,x,y},[image.data.buffer])
  }catch{worker?.terminate();worker=null;finish('无法读取原图，请重新打开。')}
 }
}
