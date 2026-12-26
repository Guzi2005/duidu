import {surface} from './restore.mjs'
import {outlinePath} from './paper-layout.mjs'

import {separate} from './cutout.mjs'
export function stickers(img,regions,current,download,say){
 const list=regions.filter(a=>a.kind==='image')
 if(current&&!list.includes(current))list.unshift(current)
 if(!list.length)return say('先用矩形或套索选中一幅插图，再点「插图贴纸」。')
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
