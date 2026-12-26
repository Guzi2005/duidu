import {printLine} from './typeset.mjs'
import {paintGlyph,sample} from './glyphs.js'
import {fonts,rank,family,load,latinText,groups,inGroup} from './match.js'
const dialog=document.createElement('dialog')
dialog.id='faceDialog';dialog.setAttribute('aria-label','字体识别与试排')
dialog.innerHTML='<div class="faceBar"><strong>字体识别</strong><small id="matchStatus" role="status"></small><label id="traceLabel"><input type="checkbox" id="typeTrace">描红</label><input id="typeOpacity" hidden type="range" min="15" max="95" value="48" aria-label="描红浓淡"><button id="fontFile">添加字体</button><input type="file" hidden accept=".otf,.ttf,.woff,.woff2" id="pickFont"><button id="faceClose">关闭</button></div>'+
 '<div class="faceFilters"><select id="typeGroup" aria-label="字体类别"></select><input id="typeQuery" type="search" placeholder="搜索字体名" aria-label="搜索字体名"><small id="typeCount"></small></div><div class="faceGrid"><div id="fontList" aria-label="字体列表"></div><div class="proofPair"><figure><figcaption>原稿</figcaption><canvas></canvas></figure><figure><figcaption>OCR 试排 <span id="trialName"></span></figcaption><canvas></canvas></figure></div></div>'+
 '<div class="faceBar"><small id="rankNote">填色越长，字形越接近</small><button id="byRank">按相似度排列</button><button class="solid" id="useFace">应用字体</button></div>'
document.body.append(dialog)
const get=id=>dialog.querySelector('#'+id)
for(const [k,v] of Object.entries(groups))get('typeGroup').add(new Option(v,k))
const list=get('fontList'),status=get('matchStatus')
const [scan,trial]=dialog.querySelectorAll('canvas')
get('faceClose').onclick=()=>dialog.close()
get('fontFile').onclick=()=>get('pickFont').click()
let revision=0
dialog.onclose=()=>revision++
export function showPicker({image,text,boxes,auto,current,apply,register,recommend}){
 const token=++revision
 const active=()=>revision===token&&dialog.open
 const chars=Array.from(text),items=new Map(),scores=new Map()
 let lead=-1,manual=false,key=current||'auto',touched=false
 const n=Math.min(chars.length,boxes.length)
 if(!n)return
 list.replaceChildren()
 get('useFace').hidden=!apply
 get('byRank').disabled=true
 get('rankNote').textContent='填色越长，字形越接近'
 status.textContent='正在比对字形…'
 const left=Math.min(...boxes.map(b=>b[0])),top=Math.min(...boxes.map(b=>b[1]))
 const w=Math.max(...boxes.map(b=>b[2]))-left,h=Math.max(...boxes.map(b=>b[3]))-top
 const z=Math.min(1400/Math.max(1,w),380/Math.max(1,h))
 for(const c of [scan,trial]){c.width=Math.ceil(w*z)+24;c.height=Math.ceil(h*z)+24}
 const paper=scan.cloneNode(),overlay=scan.cloneNode()
 paper.getContext('2d').drawImage(image,left,top,w,h,12,12,w*z,h*z)
 const fontFor=id=>fonts.find(f=>f[0]===id)
 const inkBoxes=boxes.map(box=>{
  const [x,y,r,b]=box,ref=sample(image,box)
  if(!ref)return box
  const f=Math.max(1,r-x,b-y)/104
  return ref.box.map((v,j)=>(j%2?(y+b)/2:(x+r)/2)+(v-56)*f)
 })
 const trace=get('typeTrace'),opacity=get('typeOpacity')
 function composite(){
  const ctx=scan.getContext('2d')
  ctx.clearRect(0,0,scan.width,scan.height)
  ctx.drawImage(paper,0,0)
  if(trace.checked){
   ctx.globalAlpha=Number(opacity.value)/100
   ctx.drawImage(overlay,0,0)
   ctx.globalAlpha=1
  }
 }
 trace.onchange=()=>{opacity.hidden=!trace.checked;composite()}
 composite()
 opacity.oninput=composite
 function choose(id){
  key=id
  for(const [k,button] of items)button.setAttribute('aria-pressed',String(id===k))
  const font=fontFor(id==='auto'?auto:id)||fontFor('song')
  get('trialName').textContent=font[1]
  const paint=()=>{
   if(!active()||key!==id)return
   const ctx=trial.getContext('2d')
   ctx.clearRect(0,0,trial.width,trial.height);ctx.textAlign='center'
   ctx.fillStyle='#151515'
   if(latinText(text)&&w>h){
    const runs=printLine(ctx,family(font),{value:text,box:[left,top,left+w,top+h],cells:boxes},boxes,h)
    for(const run of runs||[]){
     ctx.save();ctx.textAlign='left';ctx.font=run.size*z+'px '+family(font)
     ctx.translate(12+(run.x-left)*z,12+(run.y-top)*z)
     ctx.scale(run.width*z/Math.max(.01,ctx.measureText(run.text).width),1)
     ctx.fillText(run.text,0,0);ctx.restore()
    }
   }else inkBoxes.forEach(([x,y,r,b],i)=>{
    if(chars[i]?.trim())paintGlyph(ctx,family(font),chars[i],[12+(x-left)*z,12+(y-top)*z,12+(r-left)*z,12+(b-top)*z])
   })
   const red=overlay.getContext('2d')
   red.globalCompositeOperation='copy'
   red.drawImage(trial,0,0)
   red.globalCompositeOperation='source-in'
   red.fillStyle='#d12822'
   red.fillRect(0,0,overlay.width,overlay.height)
   composite()
  }
  if(font[0].startsWith('local'))paint()
  document.fonts.load('36px '+family(font),text).then(paint).catch(()=>{})
 }
 function add(font){
  const [id,name]=font,button=document.createElement('button'),title=document.createElement('span'),score=document.createElement('small')
  title.textContent=name;button.title=font[2]||name
  if(id!=='auto'){
   button.disabled=true
   load(font,/[a-z]/i.test(name)?'A':'文').then(ok=>{
    if(!active())return
    button.disabled=!ok
    if(!ok){score.textContent='未安装';title.style.fontFamily='inherit'}
   }).catch(()=>{score.textContent='加载失败'})
  }
  button.append(title)
  if(id!=='auto'){
   const sample=document.createElement('span')
   sample.className='faceExample';sample.style.fontFamily=family(font)
   sample.textContent=chars.filter(c=>/[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Han}ぁ-ヿ]/u.test(c)).slice(0,2).join('')
   button.append(sample)
  }
  button.append(score);items.set(id,button);list.append(button)
  button.onclick=()=>{manual=true;touched=true;choose(id)}
 }
 list.onscroll=()=>{if(get('byRank').disabled&&list.scrollTop>0)touched=true}
 function reorder(){
  const order=[...items].sort(([a],[b])=>(scores.get(b)??-1)-(scores.get(a)??-1))
  for(const [,el] of order)list.append(el)
  list.scrollTop=0
 }
 if(auto){add(['auto','智能推荐']);scores.set('auto',2)}
 for(const f of fonts)add(f)
 const category=get('typeGroup'),query=get('typeQuery')
 category.value='all';query.value=''
 function filter(){
  const q=query.value.trim().toLowerCase()
  let n=0
  for(const f of fonts){
   const show=inGroup(f,category.value)&&f.join(' ').toLowerCase().includes(q)
   items.get(f[0]).hidden=!show
   if(show)n++
  }
  get('typeCount').textContent=n+' 款'
  list.scrollTop=0
 }
 category.onchange=query.oninput=filter;filter()
 get('byRank').onclick=reorder
 get('useFace').onclick=()=>{apply?.(key);dialog.close()}
 get('pickFont').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  const id='local'+fonts.length
  try{
   const face=await new FontFace(id,await file.arrayBuffer()).load()
   if(!active())return
   document.fonts.add(face)
   const font=[id,file.name,id]
   fonts.push(font);register?.(font);add(font);category.value='all';query.value='';filter();manual=true;touched=true;choose(id);list.scrollTop=list.scrollHeight;rank({image,text,boxes,useLine:true},rate,[font]).then(finish)
   get('rankNote').textContent='本机文件仅本次打开有效'
  }catch{status.textContent='字体文件无法打开'}
 }
 dialog.showModal();choose(key)
 function rate(id,score){
  if(!active())return
  const btn=items.get(id),width=(score*100).toFixed(1)+'%'
  btn.lastChild.textContent=width
  btn.style.setProperty('--score',width)
  btn.title=fontFor(id)[2]+'　相似度 '+width
  btn.setAttribute('aria-label',fontFor(id)[1]+'，相似度 '+width)
  scores.set(id,score)
  if(score>lead){
   lead=score
   status.textContent='暂列第一　'+fontFor(id)[1]+'　比对中…'
   if(!manual&&!auto)choose(id)
   if(auto&&key==='auto'){auto=id;choose('auto')}
  }
 }
 rank({image,text,boxes,useLine:true},rate).then(finish)
 function finish(){
  if(!active())return
  const best=[...scores].filter(([id])=>id!=='auto').sort((a,b)=>b[1]-a[1])[0]
  status.textContent=best?'最接近　'+fontFor(best[0])[1]:'请选择清晰的文字'
  get('byRank').disabled=!best
  if(best&&auto){
   auto=best[0]
   recommend?.(auto,best[1])
   if(key==='auto')choose('auto')
  }
  if(!touched)reorder()
 }
}
