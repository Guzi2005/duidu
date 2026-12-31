import {sourceMap,typesetText} from './ad-prose.mjs'
// The portable gallery has no dependencies or network requests. Read the
// character index on the original pixels regardless of the cleaning layer.
function mountGallery(sourceMap,typesetText){
 const $=id=>document.getElementById(id)
 const data=JSON.parse($('data').textContent),s=data.source
 const title=[s.paper,s.date,s.issue&&'第 '+s.issue+' 号',s.page&&'第 '+s.page+' 版'].filter(Boolean).join('　')
 const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text||'';return n}
 $('source').textContent=title
 if(/^https?:\/\//.test(s.url)){
  const a=el('a','查看原报 ↗');a.href=s.url;a.rel='noopener';a.target='_blank';$('source').append('　',a)
 }
 const list=$('list'),q=$('find'),dialog=$('detail'),pic=$('image'),mark=$('mark')
 let view=[],at=0,clean=false
 const match=(t,k)=>t.ch===k||t.code===k.toUpperCase()
 const byId=new Map(),proof=$('proof'),lens=$('lens')
 const key='duidu-offline-ads-2/'+data.page
 // Only reuse a correction when both the original text and bounds agree.
 let edits={}
 try{edits=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
 const baseline=new Map()
 for(const c of data.cards){
  const start=JSON.stringify([c.box,c.reading.title,c.reading.body])
  baseline.set(c,start)
  const saved=edits[c.id]
  if(saved?.start===start&&typeof saved.body==='string'&&typeof saved.title==='string'){
   Object.assign(c.reading,{title:saved.title,body:saved.body,source:'edited'})
   c.title=saved.title;c.transcript=saved.body;c.checked=false
  }
 }
 function keep(c){
  edits[c.id]={start:baseline.get(c),title:c.reading.title,body:c.reading.body}
  try{localStorage.setItem(key,JSON.stringify(edits));$('state').textContent='校改已存本机，可导出卡片集。'}
  catch{$('state').textContent='请导出卡片集以保留校改。'}
 }
 $('export').onclick=()=>{
  const a=el('a')
  const out={...data,cards:data.cards.map(({orig,clean,...card})=>card)}
  a.href=URL.createObjectURL(new Blob([JSON.stringify(out)],{type:'application/json'}))
  a.download=(s.paper||'报刊')+'-校改卡片集.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 }
 let zoomImage,zoomCard
 function hover(c,ref,ch,e,detail){
  proof.hidden=true
  if(!ref){
   if(detail){locate(null);if(ch)$('position').textContent=/[，。；：、！？]/.test(ch)?'标点不占字位':'此字暂无可靠坐标'}
   return
  }
  const localBox=ref.box.map((v,i)=>v-c.box[i%2])
  if(detail){
   locate({ch,box:ref.box,localBox,code:ref.approx?'近似位置':ref.registration==='ink'?'墨迹配准':ref.registration?'已核字框':'原图'})
   mark.scrollIntoView({block:'nearest',inline:'nearest'})
   return
  }
  if(zoomCard!==c){zoomImage=new Image();zoomImage.src=c.orig;zoomCard=c}
  const [x,y,r,b]=localBox,g=lens.getContext('2d'),W=lens.width,H=lens.height
  const scale=Math.min(4,82/(r-x),82/(b-y))
  const ox=W/2-(x+r)*scale/2,oy=H/2-(y+b)*scale/2
  const draw=()=>{
   g.fillStyle='#fff';g.fillRect(0,0,W,H);g.imageSmoothingEnabled=false
   g.drawImage(zoomImage,ox,oy,zoomImage.width*scale,zoomImage.height*scale)
   g.fillStyle='#00bad849';g.fillRect(ox+x*scale,oy+y*scale,(r-x)*scale,(b-y)*scale)
  }
  if(zoomImage.complete&&zoomImage.naturalWidth)draw()
  else zoomImage.onload=draw
  proof.hidden=false
  proof.querySelector('small').textContent=ch+' · '+(ref.approx?'近似位置':ref.registration==='ink'?'墨迹配准':ref.registration?'已核字框':'原印')+'　'+ref.box.slice(0,2).map(Math.round).join('，')
  proof.style.left=Math.max(4,Math.min(innerWidth-proof.offsetWidth-6,e.clientX-proof.offsetWidth/2))+'px'
  proof.style.top=(e.clientY>proof.offsetHeight+40?e.clientY-proof.offsetHeight-22:e.clientY+23)+'px'
 }
 function present(host,c,part,detail){
  const title=part==='title',text=c.reading[part],links=sourceMap(text,c.ocr,title,c.reading.inferredTitle)
  const edit=(pos,len)=>{
   const input=el(title?'input':'textarea')
   input.className='correction';input.setAttribute('aria-label',title?'校改标题':'校改正文')
   input.value=text;input.style.height=Math.max(title?50:140,host.offsetHeight+18)+'px'
   input.style.maxHeight='68vh'
   host.hidden=true;host.after(input)
   input.focus({preventScroll:true});input.setSelectionRange(pos,pos+len)
   input.onkeydown=e=>{
    e.stopPropagation()
    if(e.isComposing)return
    if(e.key==='Escape'){e.preventDefault();input.value=text;input.blur()}
    if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();input.blur()}
   }
   input.onblur=()=>{
    input.remove();host.hidden=false
    const value=input.value.trim()
    if(!value||value===text)return
    c.reading[part]=value;c.reading.source='edited'
    if(title){c.title=value;c.checked=false}
    else c.transcript=value
    keep(c)
    const item=byId.get(c)
    if(item){
     present(item.querySelector(title?'h2':'p'),c,part,false)
     item.querySelector('small').textContent=[c.category,'编辑稿'].filter(Boolean).join(' · ')
    }
    if(detail)present(host,c,part,true)
   }
  }
  typesetText(host,text||(title?'未题名':'暂无正文'),links,(ref,ch,e)=>hover(c,ref,ch,e,detail),edit)
 }
 function illustrate(card,c){
  if(!c.figures?.length)return
  const strip=el('figure')
  for(const f of c.figures){
   const a=el('a'),im=el('img')
   im.src=a.href=f.src;im.alt=f.label
   a.download=f.label+'-'+f.box[0]+'.png';a.title=f.label+' · 下载透明 PNG'
   a.append(im);strip.append(a)
  }
  card.append(strip)
 }
 function render(){
  byId.clear();proof.hidden=true
  const k=q.value.trim()
  list.replaceChildren()
  view=data.cards.filter(c=>!k||[c.reading.title,c.reading.body,c.category,c.advertiser,c.note,c.id].some(v=>v.includes(k))||
   c.verified.some(t=>match(t,k))||c.ocr.some(r=>r.text.includes(k)))
  $('count').textContent=view.length+' / '+data.cards.length+' 张'
  for(const [i,c] of view.entries()){
   const card=el('article'),top=el('div'),btn=el('button','对照原图 ↗')
   const hits=c.verified.filter(t=>match(t,k)).length
   const tag=c.reading.source==='edited'?'编辑稿':c.reading.source==='ocr'?'自动断句':'待识别'
   top.append(el('small',[c.id.startsWith('ad-')?c.id.slice(3):'',c.category,tag,hits?hits+' 枚命中':''].filter(Boolean).join('　·　')),btn)
   btn.onclick=()=>show(i)
   const head=el('h2'),body=el('p')
   byId.set(c,card);card.append(top,head);illustrate(card,c);card.append(body)
   present(head,c,'title',false);present(body,c,'body',false)
   list.append(card)
  }
 }
 function locate(t){
  mark.hidden=!t
  if(!t){$('position').textContent='在图上移动，查看已核字码。';return}
  const [x,y,r,b]=t.localBox,c=view[at],w=c.box[2]-c.box[0],h=c.box[3]-c.box[1]
  Object.assign(mark.style,{left:x/w*100+'%',top:y/h*100+'%',width:(r-x)/w*100+'%',height:(b-y)/h*100+'%'})
  $('position').textContent=t.ch+'　'+t.code+(t.id!=null?'　原印 № '+t.id:'')+'　原页 '+t.box.map(Math.round).join('，')
 }
 function point(e){
  const c=view[at],r=pic.getBoundingClientRect()
  const x=(e.clientX-r.left)/r.width*(c.box[2]-c.box[0]),y=(e.clientY-r.top)/r.height*(c.box[3]-c.box[1])
  locate(c.verified.find(({localBox:[l,t,u,b]})=>x>=l&&x<u&&y>=t&&y<b))
 }
 pic.onpointermove=pic.onclick=point
 function update(){
  const c=view[at]
  pic.src=clean&&c.clean?c.clean:c.orig
  $('toggle').hidden=!c.clean
  $('toggle').textContent=clean?'显示原图':'显示净版'
  $('save').href=pic.src;$('save').download=c.id+(clean&&c.clean?'-净版':'-原印')+'.png'
 }
 function show(i){
  at=(i+view.length)%view.length
  const c=view[at],k=q.value.trim()
  clean=false;update()
  present($('title'),c,'title',true)
  $('meta').textContent=[title,c.advertiser,c.category,c.checked?'已核题名和范围':'题名和范围待核','原页 '+c.box.join('，')].filter(Boolean).join(' · ')
  present($('notes'),c,'body',true);$('remark').textContent=c.note
  $('ocr').textContent=c.ocr.map(r=>r.text).join('\n')||'暂无机器初读。'
  const tray=$('tray'),base=new Image()
  tray.replaceChildren()
  base.onload=()=>{
   if(c!==view[at])return
   const glyphs=c.verified.slice().sort((a,b)=>Number(match(b,k))-Number(match(a,k)))
   for(const t of glyphs){
    const [x,y,r,b]=t.localBox,btn=el('button'),tile=el('canvas')
    tile.width=r-x;tile.height=b-y
    if(t.cutout){
     const im=new Image()
     im.onload=()=>tile.getContext('2d').drawImage(im,0,0)
     im.src=t.cutout
    }else tile.getContext('2d').drawImage(base,-x,-y)
    btn.append(tile,el('small',t.ch+' '+t.code));btn.title='№ '+t.id
    if(match(t,k))btn.className='hit'
    btn.onmouseenter=btn.onfocus=()=>{
     locate(t)
     mark.scrollIntoView({block:'nearest',inline:'nearest'})
    }
    btn.onclick=()=>{locate(t);mark.scrollIntoView({block:'center',inline:'center'})}
    tray.append(btn)
   }
  }
  const first=c.verified.find(t=>match(t,k))
  pic.onload=()=>{if(first&&view[at]===c&&!mark.hidden)mark.scrollIntoView({block:'nearest',inline:'nearest'})}
  base.src=c.orig;locate(first)
  if(!dialog.open)dialog.showModal()
  $('stage').scrollTo(0,0);dialog.querySelector('aside').scrollTo(0,0)
 }
 $('toggle').onclick=()=>{clean=!clean;update()}
 $('size').onclick=()=>{$('frame').classList.toggle('pixel');$('size').textContent=$('frame').classList.contains('pixel')?'适合':'原尺寸'}
 $('prev').onclick=()=>show(at-1);$('next').onclick=()=>show(at+1)
 $('close').onclick=()=>dialog.close()
 dialog.onkeydown=e=>{if(e.key==='ArrowLeft')show(at-1);if(e.key==='ArrowRight')show(at+1)}
 q.oninput=render;render()
}
export function gallery(data,crop,img,clean){
 const cards=[]
 let pixels=0
 for(const c of data.cards){
  const [x,y,r,b]=c.box
  if((pixels+=(r-x)*(b-y))>90000000)throw Error('请减少重复的大面积选框。')
  const orig=crop(img,c.box).toDataURL()
  const edited=data.strokes.length?crop(clean,c.box).toDataURL():orig
  const verified=c.verified.map(t=>{
   const [l,u,a,d]=t.box
   return l<x||u<y||a>r||d>b?{...t,cutout:crop(img,t.box).toDataURL()}:t
  })
  cards.push({...c,verified,orig,clean:edited===orig?null:edited})
 }
 const json=JSON.stringify({...data,cards}).replaceAll('<','\\u003c')
 return `<!DOCTYPE html><html lang="zh"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>对读 · 横排广告卡片</title><style>
textarea{resize:none;overflow:auto}
*{box-sizing:border-box}body,dialog{font:16px/1.55 "Songti SC",SimSun,serif;color:#202120;background:#faf9f6}
body{max-width:1280px;margin:auto;padding:24px}h1,h2{font-weight:400;margin:6px 0}small,p{color:#646560}
a{color:#00748a}button,input{border:1px solid #cacac7;background:white;font:inherit;padding:6px 10px;cursor:pointer;color:inherit}input{cursor:text;max-width:100%}
button:hover,.hit{background:#def6f8}header{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid #333}
#list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin:24px 0;align-items:start}
article{background:white;border-top:2px solid #252625;padding:18px clamp(16px,2.1vw,34px) 25px;overflow-wrap:anywhere}
article>div{display:flex;align-items:center;justify-content:space-between;gap:12px}
figure{display:flex;gap:14px;justify-content:center;align-items:center;margin:15px 0 20px;flex-wrap:wrap}
figure a{display:flex;justify-content:center;flex:1;min-width:85px}
figure img{max-width:100%;height:clamp(178px,26vh,280px);object-fit:contain}
figure a:hover{background:#00b5d910}
.linkedText{cursor:text;overflow-wrap:anywhere}
.located:hover{background:#00b5d940}
.correction{width:100%;font:inherit;line-height:1.9;padding:4px;outline:1px solid #009eb6;border:0;background:#f2fcfd}
#proof{background:white;box-shadow:0 6px 22px #13292f38;position:fixed;z-index:5;pointer-events:none;padding:7px}
#lens{width:230px;max-width:75vw;display:block}
#proof small,#remark{display:block;color:#00778e;margin:4px 0}
article button{font-size:14px;flex:none;color:#00748a;border:none}
article h2{font-size:clamp(22px,2.2vw,29px);line-height:1.4;margin:14px 0 18px}
article p,#notes{font-size:17px;line-height:1.9;text-align:justify;white-space:pre-wrap;color:#212524;margin:0 0 .85em}
article p:last-child{margin-bottom:0}article p::selection{background:#b9ecf5}
dialog{width:min(1400px,97vw);max-width:98vw;height:94dvh;max-height:97dvh;border:0;padding:12px}
dialog::backdrop{background:#0006}dialog[open]{display:grid;grid-template: auto minmax(0,1fr) / minmax(0,1fr) clamp(320px,32vw,460px);gap:10px}
pre{white-space:pre-wrap;overflow-wrap:anywhere}dialog header{grid-column:1/-1;padding:0 0 8px}#close{margin-left:auto}#stage,aside{overflow:auto}
#stage{background:#e9e8e4}#frame{position:relative;width:fit-content;max-width:100%;margin:auto}
#image{display:block;max-width:100%}#frame.pixel{max-width:none;width:max-content}
#mark{position:absolute;background:#00b2d752;pointer-events:none}
#position{display:block;background:#fff;padding:6px;color:#00768d;position:sticky;top:0;z-index:1}
pre{font:inherit;white-space:pre-wrap;overflow-wrap:anywhere}
#tray{display:grid;grid-template-columns:repeat(auto-fit,minmax(84px,1fr));gap:4px;margin-top:12px}
#tray canvas{width:56px;height:56px;object-fit:contain;image-rendering:pixelated}#tray small{display:block;font-size:12px}
@media(max-width:800px){#list{grid-template-columns:1fr}body{padding:12px}dialog[open]{grid-template:auto minmax(0,1fr) 40dvh/100%}header{gap:4px;font-size:14px}button{padding:4px}}
</style><small>对读　/　报刊文献</small><h1>横排广告卡片</h1><p id="source"></p>
<header><input id="find" type="search" placeholder="查题名、内文、汉字或 U+4E4B"><span id="count"></span><small>悬停看原印，双击校改。回车保存，Shift＋回车换行。点击插图下载。</small><button id="export">导出校改</button><small id="state">文字与断句待核</small></header><div id="proof" hidden><canvas id="lens" width="320" height="200"></canvas><small></small></div><main id="list"></main>
<dialog id="detail"><header><button id="prev">上一张</button><button id="next">下一张</button><button id="size">原尺寸</button><button id="toggle"></button><a id="save">下载图片</a><button id="close">关闭</button></header>
<div id="stage"><div id="frame"><img id="image" alt="广告原件"><div id="mark" hidden></div></div></div>
<aside><small id="position"></small><h2 id="title"></h2><small id="meta"></small><p id="notes"></p><small id="remark"></small><details><summary>机器初读 · 未核</summary><pre id="ocr"></pre></details><div id="tray"></div></aside></dialog>
<script type="application/json" id="data">${json}</script><script>(${mountGallery.toString()})(${sourceMap.toString()},${typesetText.toString()})</script></html>`
}
