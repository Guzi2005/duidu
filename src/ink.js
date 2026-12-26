const manual=$('manual'),pad=$('inkPad'),pen=pad.getContext('2d'),entry=$('inkInput');
let inkIndex,inkPending,inkPast=[],inkFuture=[],paths=[],pointer=null,inkTimer,composing=false;
function loadInk(){
 if(!inkPending)inkPending=new Promise((resolve,reject)=>{
  const tag=document.createElement('script');tag.src='ink-data.js';
  tag.onerror=reject;
  tag.onload=()=>{
   const raw=Uint8Array.from(atob(window.inkBytes),v=>v.charCodeAt(0)),view=new DataView(raw.buffer);
   window.inkBytes=null;inkIndex=[];
   for(let i=0;i<raw.length;){
    const c=String.fromCodePoint(view.getUint32(i,true)),n=raw[i+4];i+=5;
    (inkIndex[n]??=[]).push([c,raw.subarray(i,i+12*n)]);i+=12*n
   }
   resolve()
  };document.head.append(tag)
 });
 return inkPending
}
function features(strokes){
 const pts=strokes.flat(),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
 const lo=Math.min(...xs),hi=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
 const z=238/Math.max(hi-lo,bottom-top,1),out=[];
 for(const line of strokes){
  const lengths=[0];for(let j=1;j<line.length;j++)lengths.push(lengths[j-1]+Math.hypot(line[j][0]-line[j-1][0],line[j][1]-line[j-1][1]));
  for(let i=0,j=1;i<6;i++){
   const dist=lengths.at(-1)*i/5;
   while(j<line.length-1&&lengths[j]<dist)j++;
   const [x,y]=line[j-1],[a,b]=line[j]||line[0],u=(dist-lengths[j-1])/(lengths[j]-lengths[j-1]||1);
   out.push(128+(x+(a-x)*u-(hi+lo)/2)*z,128+(y+(b-y)*u-(top+bottom)/2)*z)
  }
 }
 return out
}
function matchInk(paths){
 const v=features(paths),n=paths.length,ranks=[];
 function cost(b,i,j){
  let err=0;
  for(let k=0;k<12;k++){const d=v[12*i+k]-b[12*j+k];err+=d*d}
  return err/12
 }
 for(let m=Math.max(1,n-1);m<=n+1;m++)for(const [c,b] of inkIndex[m]||[]){
  // Align strokes, allowing skipped or joined strokes and adjacent swaps.
  let prev=Array.from({length:m+1},(_,j)=>j*4800),older;
  for(let i=1;i<=n;i++){
   const next=[4800*i];
   for(let j=1;j<=m;j++){
    let score=Math.min(prev[j-1]+cost(b,i-1,j-1),Math.min(prev[j],next[j-1])+4800);
    if(i>1&&j>1&&Math.abs(i-j)<=1)score=Math.min(score,older[j-2]+cost(b,i-2,j-1)+cost(b,i-1,j-2)+420);
    next.push(score)
   }
   older=prev;prev=next
  }
  ranks.push([c,prev[m]/Math.max(n,m)])
 }
 return ranks.sort((a,b)=>a[1]-b[1]).slice(0,14).map(x=>x[0])
}
let inkRevision=0;
function choicesInk(chars){
 const list=$('inkList'),unique=[...new Set(chars)];
 const buttons=unique.map((c,i)=>{
  const b=list.children[i]||document.createElement('button');
  if(b.textContent!==c){
   b.textContent=c;b.title='U+'+c.codePointAt(0).toString(16).toUpperCase();
   b.onclick=()=>{inkRevision++;chooseTyped(c)}
  }
  return b
 });
 // Update existing slots in place. No empty frame between two results.
 for(const b of buttons)if(!b.parentElement)list.append(b);
 while(list.children.length>buttons.length)list.lastElementChild.remove();
 list.scrollLeft=0
}
function validInk(){
 const v=entry.value.trim(),ok=Array.from(v).length===1;
 $('inkApply').disabled=!ok;
 $('inkHint').textContent=ok?'':v?'请选择一个字，或只输入一个字。':manual.dataset.input==='write'?'从下方选择候选字':'可输入部件，如 足+先';
 return ok
}
function typedInk(){
 inkRevision++;clearTimeout(inkTimer);validInk();
 const key=entry.value.trim().replace(/[+＋\s]/g,'');
 if(Array.from(key).length>1)choicesInk(window.inkParts?.[key]||'');
 else choicesInk([])
}
let referenceTask=null,underlay=null;
const traceOn=$('traceOn'),traceAlpha=$('traceAlpha');
async function updateGuide(){
 const token=session;
 $('traceLevel').hidden=!traceOn.checked;
 paintInk();
 if(!traceOn.checked||underlay)return;
 try{
  const src=await getReference();
  if(token!==session||!manual.open||!traceOn.checked)return;
  if(!src)throw Error();
  const layer=getCanvas(600,600),ctx=layer.getContext('2d');
  ctx.drawImage(src,0,0,600,600);
  const im=ctx.getImageData(0,0,600,600),px=im.data;
  for(let i=0;i<px.length;i+=4){
   const gray=.299*px[i]+.587*px[i+1]+.114*px[i+2];
   px[i+3]=(244-gray)*1.15;px[i]=203;px[i+1]=48;px[i+2]=42
  }
  ctx.putImageData(im,0,0);underlay=layer;paintInk()
 }catch{
  if(token!==session)return;
  traceOn.checked=false;$('traceLevel').hidden=true;$('inkHint').textContent='无法读取原字，可继续手写。'
 }
}
traceOn.onchange=()=>{
 if(traceOn.checked&&manual.dataset.input!=='write')modeForm('write');
 updateGuide()
};
traceAlpha.oninput=()=>paintInk();
function paintInk(){
 pen.clearRect(0,0,600,600);
 if(underlay&&traceOn.checked){
  pen.save();pen.globalAlpha=Number(traceAlpha.value)/100;pen.drawImage(underlay,0,0);pen.restore()
 }
 pen.strokeStyle='#171717';pen.lineWidth=14;pen.lineJoin=pen.lineCap='round';
 for(const line of paths){
  pen.beginPath();pen.moveTo(...line[0]);for(const pt of line)pen.lineTo(...pt);
  pen.lineTo(line.at(-1)[0]+.01,line.at(-1)[1]);pen.stroke()
 }
 $('inkCount').textContent=paths.length?paths.length+' 笔':'在格内写一个字';
 $('inkBack').disabled=!inkPast.length;$('inkClear').disabled=!paths.length
}
function penRaster(){
 // Repaint the actual pen paths only. Do not feed the red tracing underlay to OCR.
 const c=getCanvas(180,180),g=c.getContext('2d');
 g.fillStyle='white';g.fillRect(0,0,180,180);
 g.scale(.3,.3);g.lineWidth=19;g.lineCap=g.lineJoin='round';
 for(const line of paths){
  g.beginPath();g.moveTo(...line[0]);
  for(const pt of line)g.lineTo(...pt);
  g.lineTo(line.at(-1)[0]+.01,line.at(-1)[1]);g.stroke()
 }
 const rgb=g.getImageData(0,0,180,180).data,data=new Uint8Array(180*180);
 for(let i=0;i<data.length;i++)data[i]=rgb[i*4];
 return {w:180,h:180,data}
}
function suggestInk(){
 clearTimeout(inkTimer);paintInk();
 const request=++inkRevision;
 if(!paths.length){choicesInk([]);return}
 const current=()=>request===inkRevision&&manual.open&&pointer===null&&manual.dataset.input==='write';
 inkTimer=setTimeout(()=>{
  if(!current())return;
  const kind=$('inkScript').value;
  const traditional=()=>inkIndex?matchInk(paths):[];
  const r=rows[sel],vertical=kind==='vmark'||kind!=='mark'&&r.box[3]-r.box[1]>r.box[2]-r.box[0];
  if(kind==='zh'){
   const base=traditional();
   choicesInk([...base.slice(0,3),...penPunctuation(paths,vertical),...base.slice(3)]);return
  }
  const fallback=()=>{
   const base=traditional(),marks=penPunctuation(paths,vertical);
   choicesInk(kind==='jp'?[...base.slice(0,3),...marks,...base.slice(3)]:[...'。、，．？！「」『』（）【】…：；・',...base])
  };
  // If a cold model download is slow, leave a usable first row.
  if(!$('inkList').children.length)inkTimer=setTimeout(()=>{if(current())fallback()},600);
  try{
   recognizePen(penRaster(),kind,vertical,({guess,kanji,symbols,error})=>{
    if(!current())return;
    clearTimeout(inkTimer);
    if(error){fallback();$('inkHint').textContent='扩展字库不可用，仍可选字。';return}
    const marks=[...new Set([...penPunctuation(paths,vertical),...symbols.map(r=>r.glyph)])];
    const variants=marks.flatMap(c=>japaneseMarkChoices(c));
    const shapes=kanji.map(r=>r.glyph);
    const base=kind==='jp'?traditional():[];
    const topMarks=paths.length<=3&&symbols[0]?.score>.6?marks.slice(0,3):[];
    const leading=kanji[0]?.score>.86?shapes.slice(0,2):[];
    choicesInk(kind==='jp'?[...leading,...guess.slice(0,2),...topMarks,...base.slice(0,2),...shapes,...guess,...marks.slice(0,4),...base]:
     [...marks.slice(0,3),...variants.slice(0,4),...marks,...variants,...'。、，．！？「」『』（）【】…：；・'])
   })
  }catch{clearTimeout(inkTimer);fallback()}
 },190)
}
$('inkScript').onchange=()=>{
 if(manual.dataset.input!=='write')modeForm('write');
 else suggestInk();
 pad.focus({preventScroll:true})
};
function inkPoint(e){
 const b=pad.getBoundingClientRect();
 return [(e.clientX-b.left)*600/b.width,(e.clientY-b.top)*600/b.height]
}
pad.onpointerdown=e=>{
 if(pointer!==null||e.button!==0||paths.length>=40)return;
 if(manual.dataset.input!=='write')modeForm('write');
 inkRevision++;pointer=e.pointerId;pad.setPointerCapture(pointer);clearTimeout(inkTimer);pad.focus({preventScroll:true});rememberInk();
 entry.value='';validInk();paths.push([inkPoint(e)]);paintInk()
};
pad.onpointermove=e=>{if(pointer===e.pointerId){paths.at(-1).push(inkPoint(e));paintInk()}};
pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
 if(pointer!==e.pointerId)return;
 if(e.type==='pointerup')paths.at(-1).push(inkPoint(e));
 pointer=null;suggestInk()
};
function rememberInk(){
 inkPast.push(paths.slice());if(inkPast.length>80)inkPast.shift();inkFuture=[]
}
function travelInk(redo){
 const from=redo?inkFuture:inkPast,to=redo?inkPast:inkFuture;
 if(pointer!==null||!from.length)return;
 to.push(paths);paths=from.pop();suggestInk();pad.focus({preventScroll:true})
}
$('inkBack').onclick=()=>travelInk(false);
$('inkClear').onclick=()=>{
 if(pointer!==null||!paths.length)return;
 rememberInk();paths=[];suggestInk();pad.focus({preventScroll:true})
};
function historyKey(e){
 if(!(e.ctrlKey||e.metaKey)||e.altKey||e.isComposing||e.keyCode===229)return;
 const key=e.key.toLowerCase();
 if(key==='z')return e.shiftKey?'redo':'undo';
 if(key==='y'&&!e.shiftKey)return 'redo'
}
manual.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.isComposing||composing||e.keyCode===229)return;
 if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){
  e.preventDefault();if(!e.repeat)$('inkApply').click();return
 }
 if(e.target.matches('input:not([type=checkbox]):not([type=range]),textarea,[contenteditable]'))return;
 const action=historyKey(e);
 if(action&&(shaping()||manual.dataset.input==='write')){
  e.preventDefault();
  if(shaping())travelForm(action==='redo');else travelInk(action==='redo');
  return
 }
 if(manual.dataset.input==='write'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&['Delete','Backspace'].includes(e.key)){
  e.preventDefault();if(!e.repeat)$(e.shiftKey?'inkClear':'inkBack').click()
 }
});
entry.oncompositionstart=()=>composing=true;
entry.oncompositionend=()=>{composing=false;typedInk()};
entry.oninput=()=>{if(!composing)typedInk()};
function manualEdit(){
 closeChoices();stopMotion();paintMark(markTarget());
 const r=rows[sel],box=bounds(r)[char];if(!box)return;
 const list=$('reverseList'),hits=r.lookup?.[sourceMap(r)[char]]||[];
 list.hidden=!hits.length;list.replaceChildren();
 const label=document.createElement('small');label.textContent='字库反查';list.append(label);
 hits.forEach(([c,score,font,pad,support],i)=>{
  const btn=document.createElement('button');btn.textContent=c;
  const name=fonts.find(f=>f[0]===font)?.[1]||font;
  btn.title='第 '+(i+1)+' 名，'+name+'，相似度 '+score.toFixed(3)+'，'+support+' 款字体排入前三';
  btn.onclick=()=>chooseTyped(c);list.append(btn)
 });
 const [x,y,a,b]=box,z=Math.min(.88/(b-y),.52/(a-x));
 Object.assign($('inkPhoto').style,{width:page.w*z/1.75*100+'%',height:page.h*z*100+'%',left:50-(x+a)*z/3.5*100+'%',top:50-(y+b)*z*50+'%'});
 $('inkPhoto').src=$('photo').src;
 const w=(a-x)*z*100/1.75,h=(b-y)*z*100;
 Object.assign($('inkOriginal').querySelector('i').style,{left:(100-w)/2+'%',top:(100-h)/2+'%',width:w+'%',height:h+'%'});
 const japanese=page.lang==='jpn'||rows.some(row=>/[ぁ-ヿ]/.test(row.value));
 const target=Array.from(r.value)[char];
 $('inkScript').value=isJapaneseMark(target)?(r.box[3]-r.box[1]>r.box[2]-r.box[0]?'vmark':'mark'):japanese?'jp':'zh';
 inkPast=[];inkFuture=[];paths=[];pointer=null;composing=false;entry.value=Array.from(r.value)[char];validInk();suggestInk();
 startForm();manual.showModal();updateGuide();entry.focus();entry.select();
 loadInk().then(()=>{if(!manual.open)return;if(manual.dataset.input==='parts')$('firstPart').oninput({});else if(paths.length)suggestInk();else typedInk()}).catch(()=>$('inkHint').textContent='手写字库未载入，可直接打字。')
}
$('inkCancel').onclick=()=>manual.close();
manual.onclose=()=>{inkRevision++;endForm();clearTimeout(inkTimer);pointer=null};
$('inkApply').onclick=()=>{
 if(composing||!validInk())return;
 const chars=Array.from(rows[sel].value);chars[char]=entry.value.trim();
 manual.close();approveChar(chars.join(''))
};
entry.onkeydown=e=>{if(e.key==='Enter'&&!composing&&!e.isComposing&&e.keyCode!==229){e.preventDefault();e.stopPropagation();if(!e.repeat)$('inkApply').click()}};
$('inkDelete').onclick=()=>{
 const chars=Array.from(rows[sel].value);chars.splice(char,1);
 const anchor=char-1;manual.close();change(chars.join(''),false);nextChar(1,anchor)
};

__SHAPE__
