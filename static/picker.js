import {fonts,rank,family,load} from './match.js'
const dialog=document.createElement('dialog')
dialog.id='faceDialog';dialog.setAttribute('aria-label','字体识别与试排')
dialog.innerHTML='<div class="faceBar"><strong>字体识别</strong><small id="matchStatus" role="status"></small><button id="fontFile">添加字体</button><input type="file" hidden accept=".otf,.ttf,.woff,.woff2" id="pickFont"><button id="faceClose">关闭</button></div>'+
 '<div class="faceGrid"><div id="fontList" aria-label="字体列表"></div><div class="proofPair"><figure><figcaption>原稿</figcaption><canvas></canvas></figure><figure><figcaption>OCR 试排 <span id="trialName"></span></figcaption><canvas></canvas></figure></div></div>'+
 '<div class="faceBar"><small id="rankNote">分值表示字形相似度，非识别概率</small><button id="byRank">按相似度排列</button><button class="solid" id="useFace">应用字体</button></div>'
document.body.append(dialog)
const get=id=>dialog.querySelector('#'+id)
const list=get('fontList'),status=get('matchStatus')
const [scan,trial]=dialog.querySelectorAll('canvas')
get('faceClose').onclick=()=>dialog.close()
get('fontFile').onclick=()=>get('pickFont').click()
let revision=0
dialog.onclose=()=>revision++
export function showPicker({image,text,boxes,auto,current,apply,register}){
 const token=++revision
 const active=()=>revision===token&&dialog.open
 const chars=Array.from(text),items=new Map(),scores=new Map()
 let key=current||'auto',touched=false
 const n=Math.min(chars.length,boxes.length)
 if(!n)return
 list.replaceChildren()
 get('useFace').hidden=!apply
 get('byRank').disabled=true
 get('rankNote').textContent='分值表示字形相似度，非识别概率'
 status.textContent='正在比对字形…'
 const left=Math.min(...boxes.map(b=>b[0])),top=Math.min(...boxes.map(b=>b[1]))
 const w=Math.max(...boxes.map(b=>b[2]))-left,h=Math.max(...boxes.map(b=>b[3]))-top
 const z=Math.min(1400/Math.max(1,w),380/Math.max(1,h))
 for(const c of [scan,trial]){c.width=Math.ceil(w*z)+24;c.height=Math.ceil(h*z)+24}
 scan.getContext('2d').drawImage(image,left,top,w,h,12,12,w*z,h*z)
 const fontFor=id=>fonts.find(f=>f[0]===id)
 function choose(id){
  key=id
  for(const [k,button] of items)button.setAttribute('aria-pressed',String(id===k))
  const font=fontFor(id==='auto'?auto:id)||fontFor('song')
  get('trialName').textContent=font[1]
  const paint=()=>{
   if(!active()||key!==id)return
   const ctx=trial.getContext('2d')
   ctx.clearRect(0,0,trial.width,trial.height);ctx.textAlign='center'
   boxes.forEach(([x,y,r,b],i)=>{
    const size=Math.min(b-y,(r-x)*.99)*z
    ctx.font=size+'px '+family(font)
    ctx.fillText(chars[i],12+((x+r)/2-left)*z,12+((y+b)/2-top)*z+size*.34)
   })
  }
  paint()
  document.fonts.load('36px '+family(font),text).then(paint).catch(()=>{})
 }
 function add(font){
  const [id,name]=font,button=document.createElement('button'),title=document.createElement('span'),score=document.createElement('small')
  title.textContent=name;button.title=font[2]||name
  if(id!=='auto'){
   title.style.fontFamily=family(font)
   button.disabled=true
   load(font,name).then(ok=>{
    if(!active())return
    button.disabled=!ok
    if(!ok){score.textContent='未安装';title.style.fontFamily='inherit'}
   }).catch(()=>{score.textContent='加载失败'})
  }
  button.append(title)
  if(id!=='auto'){
   const sample=document.createElement('span')
   sample.className='faceExample';sample.style.fontFamily=family(font)
   sample.textContent=chars.filter(c=>/[\p{Script=Han}ぁ-ヿ]/u.test(c)).slice(0,2).join('')
   button.append(sample)
  }
  button.append(score);items.set(id,button);list.append(button)
  button.onclick=()=>{touched=true;choose(id)}
 }
 list.onscroll=()=>{if(get('byRank').disabled&&list.scrollTop>0)touched=true}
 function reorder(){
  const order=[...items].sort(([a],[b])=>(scores.get(b)??-1)-(scores.get(a)??-1))
  for(const [,el] of order)list.append(el)
  list.scrollTop=0
 }
 if(auto){add(['auto','按原稿匹配']);scores.set('auto',2)}
 for(const f of fonts)add(f)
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
   fonts.push(font);register?.(font);add(font);touched=true;choose(id);list.scrollTop=list.scrollHeight
   get('rankNote').textContent='本机文件仅本次打开有效'
  }catch{status.textContent='字体文件无法打开'}
 }
 dialog.showModal();choose(key)
 rank({image,text,boxes},(id,score)=>{
  if(!active())return
  const btn=items.get(id);btn.lastChild.textContent=(score*100).toFixed(1)
  scores.set(id,score)
 }).then(()=>{
  if(!active())return
  const best=[...scores].filter(([id])=>id!=='auto').sort((a,b)=>b[1]-a[1])[0]
  status.textContent=best?'最接近　'+fontFor(best[0])[1]:'请选择清晰的汉字或假名'
  get('byRank').disabled=!best
  if(!touched){reorder();if(!auto&&best)choose(best[0])}
 })
}


