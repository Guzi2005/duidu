// The portable gallery has no dependencies or network requests. Read the
// character index on the original pixels regardless of the cleaning layer.
function mountGallery(){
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
 function render(){
  const k=q.value.trim()
  list.replaceChildren()
  view=data.cards.filter(c=>!k||[c.title,c.category,c.advertiser,c.note,c.transcript,c.id].some(v=>v.includes(k))||
   c.verified.some(t=>match(t,k))||c.ocr.some(r=>r.text.includes(k)))
  $('count').textContent=view.length+' / '+data.cards.length+' 张'
  for(const [i,c] of view.entries()){
   const btn=el('button'),im=el('img')
   im.src=c.orig;im.alt=c.title;im.loading='lazy'
   const hits=c.verified.filter(t=>match(t,k)).length
   btn.append(im,el('strong',c.title||'未题名'),el('small',[c.category,c.checked?'已核题名和范围':'题名和范围待核',hits?hits+' 枚命中':c.verified.length+' 枚已核字'].filter(Boolean).join(' · ')))
   btn.onclick=()=>show(i)
   list.append(btn)
  }
 }
 function locate(t){
  mark.hidden=!t
  if(!t){$('position').textContent='在图上移动，查看已核字码。';return}
  const [x,y,r,b]=t.localBox,c=view[at],w=c.box[2]-c.box[0],h=c.box[3]-c.box[1]
  Object.assign(mark.style,{left:x/w*100+'%',top:y/h*100+'%',width:(r-x)/w*100+'%',height:(b-y)/h*100+'%'})
  $('position').textContent=t.ch+'　'+t.code+'　原印 № '+t.id+'　原页 '+t.box.join('，')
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
  $('title').textContent=c.title||'未题名'
  $('meta').textContent=[title,c.advertiser,c.category,c.checked?'已核题名和范围':'题名和范围待核','原页 '+c.box.join('，')].filter(Boolean).join(' · ')
  $('notes').textContent=[c.note,c.transcript].filter(Boolean).join('\n')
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
 const json=JSON.stringify({...data,cards,verified:undefined,strokes:undefined}).replaceAll('<','\\u003c')
 return `<!DOCTYPE html><html lang="zh"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>对读 · 广告图册</title><style>
*{box-sizing:border-box}body,dialog{font:16px/1.55 "Songti SC",SimSun,serif;color:#202120;background:#faf9f6}
body{max-width:1280px;margin:auto;padding:24px}h1,h2{font-weight:400;margin:6px 0}small,p{color:#646560}
a{color:#00748a}button,input{border:1px solid #cacac7;background:white;font:inherit;padding:6px 10px;cursor:pointer;color:inherit}input{cursor:text;max-width:100%}
button:hover,.hit{background:#def6f8}header{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid #333}
#list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(245px,100%),1fr));gap:26px 18px;margin:24px 0}
#list button{border:none;text-align:left;display:flex;flex-direction:column;padding:10px;gap:6px}
#list img{width:100%;height:270px;object-fit:contain;background:#eeeDE8}
#list strong{font-size:19px;font-weight:400}dialog{width:min(1400px,97vw);max-width:98vw;height:94dvh;max-height:97dvh;border:0;padding:12px}
dialog::backdrop{background:#0006}dialog[open]{display:grid;grid-template: auto minmax(0,1fr) / minmax(0,1fr) 300px;gap:10px}
pre{white-space:pre-wrap;overflow-wrap:anywhere}dialog header{grid-column:1/-1;padding:0 0 8px}#close{margin-left:auto}#stage,aside{overflow:auto}
#stage{background:#e9e8e4}#frame{position:relative;width:fit-content;max-width:100%;margin:auto}
#image{display:block;max-width:100%}#frame.pixel{max-width:none;width:max-content}
#mark{position:absolute;background:#00b2d752;pointer-events:none}
#position{display:block;background:#fff;padding:6px;color:#00768d;position:sticky;top:0;z-index:1}
pre{font:inherit;white-space:pre-wrap;overflow-wrap:anywhere}
#tray{display:grid;grid-template-columns:repeat(auto-fit,minmax(84px,1fr));gap:4px;margin-top:12px}
#tray canvas{width:56px;height:56px;object-fit:contain;image-rendering:pixelated}#tray small{display:block;font-size:12px}
@media(max-width:750px){body{padding:12px}dialog[open]{grid-template:auto minmax(0,1fr) 30dvh/100%}header{gap:4px;font-size:14px}button{padding:4px}}
</style><small>对读　/　报刊文献</small><h1>广告图册</h1><p id="source"></p>
<header><input id="find" type="search" placeholder="查题名、内文、汉字或 U+4E4B"><span id="count"></span><small>点卡片查看原版，悬停字样定位。机器初读仅供检索。</small></header><main id="list"></main>
<dialog id="detail"><header><button id="prev">上一张</button><button id="next">下一张</button><button id="size">原尺寸</button><button id="toggle"></button><a id="save">下载图片</a><button id="close">关闭</button></header>
<div id="stage"><div id="frame"><img id="image" alt="广告原件"><div id="mark" hidden></div></div></div>
<aside><small id="position"></small><h2 id="title"></h2><small id="meta"></small><pre id="notes"></pre><details><summary>机器初读 · 未核</summary><pre id="ocr"></pre></details><div id="tray"></div></aside></dialog>
<script type="application/json" id="data">${json}</script><script>(${mountGallery.toString()})()</script></html>`
}
