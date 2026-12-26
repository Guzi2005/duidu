// Path-order independent comparison. Rasterise centre lines and compare
// symmetric distances so splitting a stroke does not change its identity.
function matchingWorker(){
 const N=24,db=[];
 function encode(lines){
  const pts=lines.flat(),xs=pts.map(t=>t[0]),ys=pts.map(t=>t[1]);
  const a=Math.min(...xs),b=Math.min(...ys),w=Math.max(...xs)-a,h=Math.max(...ys)-b;
  const z=(N-3)/Math.max(1,w,h),dist=new Uint8Array(N*N).fill(9),idx=[];
  for(const path of lines){
   for(let i=0;i<path.length;i++){
    const [x,y]=path[i], [u,v]=path[i+1]||path[i],n=Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))*z*2)||1;
    for(let j=0;j<=n;j++){
     const k=Math.round((x+(u-x)*j/n-a-w/2)*z+11.5)+N*Math.round((y+(v-y)*j/n-b-h/2)*z+11.5);
     if(dist[k]){dist[k]=0;idx.push(k)}
    }
   }
  }
  for(let i=0;i<dist.length;i++)dist[i]=Math.min(dist[i],(dist[i-N]??9)+1,(dist[i-1]??9)+1);
  for(let i=dist.length-1;i>=0;i--)dist[i]=Math.min(dist[i],(dist[i+N]??9)+1,(dist[i+1]??9)+1);
  return {idx:Uint16Array.from(idx),dist}
 }
 function cost(a,b){
  let total=0;
  for(let i=0;i<a.idx.length;i++)total+=b.dist[a.idx[i]];
  return total/a.idx.length
 }
 onmessage=({data})=>{
  if(data.library){for(const [c,[rad,,paths]] of Object.entries(data.library))db.push([c,rad,encode(paths)]);return}
  const {id,lines,lock}=data,query=encode(lines),scores=[];
  for(const [c,rad,record] of db){
   if(lock&&rad!==lock)continue;
   scores.push([c,cost(query,record)+cost(record,query)])
  }
  postMessage({id,hits:scores.sort((a,b)=>a[1]-b[1]).slice(0,12).map(t=>t[0])})
 }
}
function thinScan(image){
 // Zhang-Suen thinning followed by path tracing between endpoints and junctions.
 const n=image.width,pixels=image.data,lum=[],hist=new Uint32Array(256);
 let sum=0;
 for(let i=0;i<pixels.length;i+=4){
  const g=Math.round(pixels[i]*.3+pixels[i+1]*.59+pixels[i+2]*.11);
  lum.push(g);hist[g]++;sum+=g
 }
 let count=0,left=0,best=0,threshold=128;
 for(let k=0;k<255;k++){
  count+=hist[k];left+=hist[k]*k;if(!count||count===lum.length)continue;
  const score=(left*lum.length-sum*count)**2/count/(lum.length-count);
  if(score>best){best=score;threshold=k}
 }
 if(!best)return [];
 const ink=Uint8Array.from(lum,(v,i)=>v<=threshold&&i%n>0&&i%n<n-1&&i>=n&&i<n*(n-1));
 const dir=[-n,1-n,1,n+1,n,n-1,-1,-1-n];
 for(let round=0;round<n;round++){
  let changed=false;
  for(let phase=0;phase<2;phase++){
   const remove=[];
   for(let i=n;i<ink.length-n;i++)if(ink[i]){
    const a=dir.map(d=>ink[i+d]),m=a.reduce((s,v)=>s+v,0);
    if(m<2||m>6||a.filter((v,j)=>!v&&a[(j+1)%8]).length!==1)continue;
    const [t,,r,,b,,l]=a;
    if(phase?(t*r*l||t*b*l):(t*r*b||r*b*l))continue;
    remove.push(i)
   }
   if(remove.length)changed=true;for(const k of remove)ink[k]=0
  }
  if(!changed)break
 }
 const links=new Map(),points=new Map(),lines=[];
 for(let i=0;i<ink.length;i++)if(ink[i]){
  links.set(i,dir.flatMap((d,k)=>ink[i+d]&&(!(k%2)||!(ink[i+dir[k-1]]||ink[i+dir[(k+1)%8]]))?[i+d]:[]));
  points.set(i,[(i%n+.5)*480/n,(Math.floor(i/n)+.5)*480/n])
 }
 function simplify(path){
  const a=path[0],b=path.at(-1),x=b[0]-a[0],y=b[1]-a[1];
  let far=6,split=0;
  for(let i=1;i<path.length-1;i++){
   const u=path[i][0]-a[0],v=path[i][1]-a[1];
   const d=Math.abs(u*y-v*x)/(Math.hypot(x,y)||1);
   if(d>far){far=d;split=i}
  }
  return split?[...simplify(path.slice(0,split+1)).slice(0,-1),...simplify(path.slice(split))]:[a,b]
 }
 const walked=new Set();
 for(const ends of [true,false])for(const [i,neighbors] of links){
  if(ends&&neighbors.length===2)continue;
  for(const j of neighbors){
   const path=[points.get(i)];let a=i,b=j;
   while(!walked.has(a*ink.length+b)){
    walked.add(a*ink.length+b);walked.add(b*ink.length+a);path.push(points.get(b));
    if(links.get(b).length!==2||b===i)break;
    [a,b]=[b,links.get(b).find(v=>v!==a)]
   }
   if(path.length<3)continue;
   if(path[0]===path.at(-1)){
    const mid=path.length>>1;
    lines.push([...simplify(path.slice(0,mid+1)).slice(0,-1),...simplify(path.slice(mid))])
   }else lines.push(simplify(path))
  }
 }
 return lines
}
const board=$('shapePad'),brush=board.getContext('2d'),radical=$('shapeRad');
let graph,selected,gesture,historyForm,futureForm,reference,formWorker,loadForms,revision=0,session=0,formReady=false,queryTimer;
const shaping=()=>manual.classList.contains('shaping');
function startForm(){
 session++;reference=null;referenceTask=null;underlay=null;formReady=false;graph={lines:[],fixed:[],rad:'',lock:'',label:''};historyForm=[];futureForm=[];
 radical.value='';selected=gesture=null;$('shapeHits').replaceChildren();modeForm('type')
}
function endForm(){session++;revision++;clearTimeout(queryTimer);gesture=null}
function chooseTyped(c){
 entry.value=c;validInk();
 if(shaping()){loadCandidate(c);board.focus({preventScroll:true})}
 else{entry.focus();entry.select()}
}
function library(){
 if(!loadForms)loadForms=new Promise((resolve,reject)=>{
  const tag=document.createElement('script');tag.src='shape-data.js';
  tag.onload=()=>{tag.remove();resolve()};tag.onerror=()=>{loadForms=null;reject(Error('笔画库未载入'))};
  document.head.append(tag)
 });
 return loadForms
}
function beginWorker(){
 if(formWorker)return;
 const url=URL.createObjectURL(new Blob(['('+matchingWorker.toString()+')()'],{type:'text/javascript'}));
 formWorker=new Worker(url);URL.revokeObjectURL(url);
 formWorker.onmessage=({data})=>{
  if(data.id!==revision||!manual.open||!shaping())return;
  const area=$('shapeHits'),label=document.createElement('small');
  label.textContent=data.hits.length?'修形候选':'没有符合偏旁的字';area.replaceChildren(label);
  for(const c of data.hits){
   const b=document.createElement('button');b.textContent=c;b.classList.toggle('on',entry.value===c);
   b.onclick=()=>{entry.value=c;validInk();for(const btn of area.querySelectorAll('button'))btn.classList.toggle('on',btn===b)};
   area.append(b)
  }
 };
 formWorker.onerror=()=>$('shapeHits').textContent='检索不可用，可直接输入汉字';
 formWorker.postMessage({library:window.strokeLibrary})
}
function searchForm(){
 const id=++revision;clearTimeout(queryTimer);
 const lines=graph.lines.filter(l=>l.length>1);
 if(!lines.length){$('shapeHits').textContent='从锚点拖出笔画后显示候选';return}
 if(!formWorker)return;
 $('shapeHits').textContent='检索中…';
 queryTimer=setTimeout(()=>formWorker.postMessage({id,lines,lock:graph.lock}),65)
}
function vertices(){return new Set(graph.lines.flat())}
function frozen(){
 return new Set(graph.lock&&graph.lock===graph.rad?graph.fixed.flatMap(i=>graph.lines[i]||[]):[])
}
function remember(){
 futureForm=[];historyForm.push(structuredClone(graph));if(historyForm.length>80)historyForm.shift()
}
function paintForm(){
 const ctx=brush,locked=frozen(),active=selected?.node;
 ctx.setTransform(2,0,0,2,0,0);ctx.fillStyle='white';ctx.fillRect(0,0,480,480);
 if(reference){ctx.globalAlpha=+$('shapeOpacity').value/100;ctx.filter='grayscale(1)';ctx.drawImage(reference,0,0);ctx.filter='none';ctx.globalAlpha=1}
 ctx.strokeStyle='#0002';ctx.lineWidth=1;ctx.setLineDash([4,6]);ctx.beginPath();ctx.moveTo(240,0);ctx.lineTo(240,480);ctx.moveTo(0,240);ctx.lineTo(480,240);ctx.stroke();ctx.setLineDash([]);
 ctx.lineCap=ctx.lineJoin='round';
 graph.lines.forEach((l,i)=>{
  ctx.beginPath();for(const p of l)ctx.lineTo(...p);
  ctx.lineWidth=selected?.line===i?4:2.6;
  ctx.strokeStyle=graph.lock&&graph.rad===graph.lock&&graph.fixed.includes(i)?'#656e71':selected?.line===i?'#004a50':'#087f82';ctx.stroke()
 });
 if(gesture?.kind==='add'&&gesture.moved){ctx.strokeStyle='#087f82';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(...gesture.node);ctx.lineTo(...gesture.end);ctx.stroke()}
 for(const p of vertices()){
  ctx.beginPath();ctx.arc(...p,active===p?6:locked.has(p)?3:4.3,0,2*Math.PI);
  ctx.strokeStyle=locked.has(p)?'#656e71':'#006f72';ctx.lineWidth=1.8;
  ctx.fillStyle=active===p?'#007d80':locked.has(p)?'#ddd':'white';ctx.fill();ctx.stroke()
 }
 $('shapeState').textContent=graph.label+'　'+vertices().size+' 点';
 $('shapeUndo').disabled=!historyForm.length;
 $('shapeRemove').disabled=!active||locked.has(active);
 $('shapeCut').disabled=selected?.line==null||!!(graph.lock&&graph.rad===graph.lock&&graph.fixed.includes(selected.line));
 $('shapeLock').setAttribute('aria-pressed',!!graph.lock);$('shapeLock').textContent=graph.lock?'解锁':'锁定';
 radical.disabled=!!graph.lock
}
function replaceForm(lines,label,rad='',fixed=[]){
 remember();selected=gesture=null;graph={lines,label,rad,fixed,lock:graph.lock};
 radical.value=graph.lock||rad;paintForm();searchForm()
}
function loadCandidate(c){
 const item=window.strokeLibrary?.[c];
 if(!item){$('shapeState').textContent='未收录该字，可提取骨架';return}
 const [rad,indices,paths]=item;
 if(graph.lock&&graph.lock!==rad){$('shapeState').textContent='请先解锁偏旁';return}
 const pts=paths.flat(),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
 const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
 const box=reference?.inkBox||[50,50,380,380];
 const scale=Math.min(box[2]/Math.max(1,w),box[3]/Math.max(1,h));
 const cx=box[0]+box[2]/2,cy=box[1]+box[3]/2;
 replaceForm(paths.map(l=>l.map(([a,b])=>[cx+(a-x-w/2)*scale,cy+(b-y-h/2)*scale])),c,rad,indices||[])
}
async function readReference(){
 const token=session;
 const box=bounds(rows[sel])[char],url=$('photo').src;
 const source=url.startsWith('blob:')?$('photo'):await loadScan(page).catch(()=>null);
 if(token!==session||!manual.open)return;
 if(source){
  reference=getCanvas(480,480);const c=reference.getContext('2d'),[l,t,u,v]=box;
  const z=444/Math.max(u-l,v-t);
  c.fillStyle='white';c.fillRect(0,0,480,480);
  c.drawImage(source,l,t,u-l,v-t,240-(u-l)*z/2,240-(v-t)*z/2,(u-l)*z,(v-t)*z);
  const pixels=c.getImageData(0,0,480,480).data;
  let left=480,top=480,right=0,bottom=0;
  for(let i=0;i<pixels.length;i+=4)if(pixels[i]<155){
   const x=i/4%480,y=Math.floor(i/1920);
   left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
  }
  if(right-left>100&&bottom-top>100)reference.inkBox=[left+12,top+12,right-left-24,bottom-top-24]
 }
 return reference
}
function getReference(){return referenceTask??=readReference()}
async function prepareForm(){
 const token=session;
 await Promise.all([library().then(beginWorker),getReference()]);
 if(token!==session||!manual.open||!shaping())return;
 beginWorker();formReady=true;$('shapeTrace').disabled=!reference;$('shapeLoad').disabled=false;
 const current=entry.value.trim();
 if(window.strokeLibrary[current])loadCandidate(current);
 else if(reference)traceForm();else replaceForm([],'空白');
 historyForm=[];futureForm=[];paintForm()
}
function traceForm(){
 if(!reference)return;
 const canvas=getCanvas(104,104),ctx=canvas.getContext('2d');
 ctx.drawImage(reference,0,0,104,104);
 const lines=thinScan(ctx.getImageData(0,0,104,104));
 if(lines.length)replaceForm(lines,'原字骨架');else $('shapeState').textContent='未提取到笔画'
}
function modeForm(mode){
 manual.dataset.input=mode;
 $('partsBox').hidden=mode!=='parts';
 $('inputLabel').textContent=mode==='parts'?'选字':mode==='type'?'打字或拆字':'选字';
 const original=$('inkOriginal');
 if(mode==='parts')manual.querySelector('.inkCols').prepend(original);
 else $('partsBox').parentElement.prepend(original);
 const enabled=mode==='shape';
 manual.classList.toggle('shaping',enabled);
 for(const b of $('inkModes').children)b.setAttribute('aria-pressed',b.dataset.mode===mode);
 for(const id of ['shapeTools','shapeHits','shapeArea'])$(id).hidden=!enabled;
 $('inkWriting').hidden=enabled||mode==='parts';
 if(enabled){
  if(!formReady){
   $('shapeTrace').disabled=$('shapeLoad').disabled=true;$('shapeState').textContent='载入中…';
   prepareForm().catch(e=>{$('shapeState').textContent=e.message})
  }else{paintForm();searchForm()}
  board.focus({preventScroll:true})
 }else if(manual.open){
  if(mode==='parts'){
   $('firstPart').value=$('nextPart').value=entry.value='';entry.placeholder='请选择候选';typedInk();$('firstPart').focus();return
  }
  if(mode==='type'){entry.placeholder='输入一个字';validInk()}
  if(mode==='write'){entry.placeholder='待选字';suggestInk();pad.tabIndex=0;pad.focus({preventScroll:true})}
  else{entry.focus();entry.select()}
 }
}
for(const input of [$('firstPart'),$('nextPart')]){
 input.oninput=e=>{
  if(e.isComposing)return;
  const first=$('firstPart').value.trim(),next=$('nextPart').value.trim();
  entry.value='';validInk();
  const parts=first+next;
  const hits=window.inkParts?.[parts]||'';
  choicesInk(hits);
  $('inkHint').textContent=!first||!next?'请输入两个部件':hits?'点击候选字确认选择':'未找到组合，可切换手写';
 };
 input.oncompositionend=()=>input.oninput({});
}
for(const b of $('inkModes').children)b.onclick=()=>modeForm(b.dataset.mode);
$('shapeLoad').onclick=()=>loadCandidate(entry.value.trim());
$('shapeTrace').onclick=traceForm;
$('shapeBlank').onclick=()=>replaceForm([],'空白');
$('shapeOpacity').oninput=paintForm;
$('shapeLock').onclick=()=>{
 const aliases={'氵':'水','扌':'手','亻':'人','忄':'心','灬':'火','犭':'犬','艹':'艸','衤':'衣','礻':'示','讠':'言','钅':'金','饣':'食','纟':'糸','辶':'辵','刂':'刀','⻊':'足'};
 const raw=radical.value.trim(),value=aliases[raw]||raw;
 if(!graph.lock&&(!value||!Object.values(window.strokeLibrary||{}).some(v=>v[0]===value))){
  $('shapeState').textContent='请输入一个有效偏旁';radical.focus();return
 }
 remember();graph.lock=graph.lock?'':value;radical.value=value;selected=null;paintForm();searchForm()
};
$('shapeUndo').onclick=()=>travelForm(false);
function travelForm(redo){
 const from=redo?futureForm:historyForm,to=redo?historyForm:futureForm;
 if(gesture||!formReady||!from.length)return;
 to.push(graph);graph=from.pop();selected=null;radical.value=graph.lock||graph.rad;paintForm();searchForm()
};
function deleteForm(stroke){
 if(!selected||gesture||$(stroke?'shapeCut':'shapeRemove').disabled)return;
 remember();const fixed=[],lines=[];
 graph.lines.forEach((l,i)=>{
  if(stroke&&i===selected.line)return;
  const next=stroke?l:l.filter(p=>p!==selected.node);
  if(next.length){
   if(graph.fixed.includes(i))fixed.push(lines.length);
   lines.push(next)
  }
 });
 graph.lines=lines;graph.fixed=fixed;selected=null;paintForm();searchForm()
}
$('shapeRemove').onclick=()=>deleteForm(false);
$('shapeCut').onclick=()=>deleteForm(true);
function coords(e){
 const b=board.getBoundingClientRect();
 return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height].map(v=>Math.min(475,Math.max(5,v*480)))
}
const distanceForm=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function nearestNode(q,skip){
 let best=null,dist=11;
 graph.lines.forEach((l,line)=>l.forEach(p=>{
  const d=distanceForm(q,p);if(p!==skip&&(d<dist||d===dist&&best&&graph.lines[best.line].length===1)){best={node:p,line};dist=d}
 }));return best
}
function nearestLink(q){
 let best=null,dist=8;
 graph.lines.forEach((l,line)=>l.slice(1).forEach((b,i)=>{
  const a=l[i],x=b[0]-a[0],y=b[1]-a[1];
  const u=((q[0]-a[0])*x+(q[1]-a[1])*y)/(x*x+y*y||1);
  if(u<=0||u>=1)return;
  const node=[a[0]+u*x,a[1]+u*y],d=distanceForm(node,q);
  if(d<dist){best={line,i,node};dist=d}
 }));return best
}
board.onpointerdown=e=>{
 if(gesture||e.button!==0||!formReady)return;
 board.focus({preventScroll:true});board.setPointerCapture(e.pointerId);
 const q=coords(e),hit=nearestNode(q),edge=hit?null:nearestLink(q);
 const move=hit&&selected?.node===hit.node&&!frozen().has(hit.node);
 gesture={id:e.pointerId,start:q,node:hit?.node,hit,edge,kind:move?'move':hit?'add':'point',moved:false};
};
board.onpointermove=e=>{
 const q=coords(e),g=gesture;
 if(!g){const n=nearestNode(q);board.style.cursor=n&&n.node===selected?.node?'move':nearestLink(q)?'copy':'crosshair';return}
 if(g.id!==e.pointerId||(!g.moved&&distanceForm(q,g.start)<4))return;
 if(!g.moved&&g.kind==='move')remember();
 g.moved=true;g.end=nearestNode(q,g.node)?.node||q;
 if(g.kind==='move')g.node.splice(0,2,...q);paintForm()
};
board.onpointerup=e=>{
 const g=gesture;if(!g||g.id!==e.pointerId)return;
 board.onpointermove(e);gesture=null;
 if(g.hit&&!g.moved)selected=selected?.node===g.node?null:g.hit;
 else if(g.kind==='move'){
  const target=nearestNode(coords(e),g.node)?.node;
  if(target)for(const l of graph.lines)for(let j=0;j<l.length;j++)if(l[j]===g.node)l[j]=target;
  selected={node:target||g.node,line:g.hit.line}
 }else if(g.kind==='add'){
  if(distanceForm(g.node,g.end)>3){
   remember();
   const fixed=[];
   graph.lines=graph.lines.filter((l,i)=>{
    if(l.length===1&&(l[0]===g.node||l[0]===g.end))return false;
    if(graph.fixed.includes(i))fixed.push(l)
    return true
   });
   graph.fixed=fixed.map(l=>graph.lines.indexOf(l));
   graph.lines.push([g.node,g.end]);selected=null
  }
 }else if(g.edge){
  const {line,i,node}=g.edge;
  if(graph.lock&&graph.rad===graph.lock&&graph.fixed.includes(line))return;
  remember();graph.lines[line].splice(i+1,0,node);selected={line,node}
 }else{
  remember();graph.lines.push([g.start]);selected=null
 }
 paintForm();searchForm()
};
board.onlostpointercapture=board.onpointercancel=()=>{
 if(!gesture)return;
 if(gesture.moved&&gesture.kind==='move')graph=historyForm.pop();
 gesture=selected=null;paintForm()
};
manual.addEventListener('keydown',e=>{
 if(!shaping()||e.target instanceof HTMLInputElement||e.isComposing)return;
 if(e.defaultPrevented)return;
 if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();deleteForm(e.shiftKey)}
});
