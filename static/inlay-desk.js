import {inkRecord,replayInk} from './ink-record.mjs'
import {prepareRepairs,localPlans,inlayCanvas,describeInlay} from './inlay.mjs'
import {inkCanvas} from './bank-source.mjs'

const names={original:'原印',single:'单枚',fused:'融合'}
const percent=v=>(v*100).toFixed(1)+'%'
export function inlayDesk({model,base,q,list,el,button,show,refresh,current,download,goReview}){
 const view=model.replay||model,{review,items}=view
 const local=!model.whole
 const method=button(local?'切到整字替换':'切到局部修补',()=>{
  model.whole=local;model.inlayFilter='all';model.inlayLimit=0;refresh(true)
 })
 if(local&&!review.repairs.results){
  const wait=el('p','正在配准已核同字，查找局部缺损…')
  list.replaceChildren(wait,method)
  prepareRepairs(view).then(()=>{if(current()&&wait.isConnected)refresh()}).catch(err=>{wait.textContent=err.message})
  return
 }
 const plans=local?localPlans(view):review.plans(),counts=review.count(plans)
 const labels=local?{original:'原印',single:'单枚修补',fused:'多枚修补'}:names
 const total=plans.size,swaps=total-counts.original
 const bar=el('div',null,'inlayBar'),message=el('p')
 const input=el('input')
 input.type='file';input.accept='.json';input.hidden=true
 const load=button('导入核样',()=>input.click())
 const save=button('存核样',async()=>{
  try{
   const value=await inkRecord(view,base.image)
   download(new Blob([JSON.stringify(value)],{type:'application/json'}),base.name+'-核样.json')
  }catch{message.textContent='核样记录未保存，请在安全连接下重试。'}
 })
 save.disabled=!review.approved.size
 const print=button('下载原位稿',()=>{
  if(!current())return
  print.disabled=true
  const c=inlayCanvas(view.img,plans)
  c.toBlob(blob=>{
   c.width=0;print.disabled=false
   if(blob)download(blob,base.name+(local?'-局部修补.png':'-原位嵌字.png'))
   else message.textContent='图像过大，未能生成原位稿。'
  })
 })
 print.disabled=!swaps;print.className='solid'
 const filter=el('select')
 filter.setAttribute('aria-label','按原位嵌字决定筛选')
 for(const [key,title] of Object.entries({all:'全部',fused:labels.fused,single:labels.single,original:'保留原印'})){
  filter.add(new Option(title+' '+(key==='all'?total:counts[key]),key))
 }
 filter.value=model.inlayFilter||'all'
 filter.onchange=()=>{model.inlayFilter=filter.value;model.inlayLimit=0;refresh()}
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  load.disabled=true;message.textContent='正在核对原图并重新配准…'
  try{
   if(file.size>24000000)throw Error('文件过大，请选择「存核样」生成的 JSON 文件。')
   const replay=await replayInk(JSON.parse(await file.text()),model,base.image)
   if(!current()||!bar.isConnected)return
   model.replay=replay;model.inlayFilter='all';refresh(true)
  }catch(err){
   message.textContent=err instanceof SyntaxError?'请导入「存核样」生成的 JSON 文件。':err.message
  }finally{input.value='';load.disabled=false}
 }
 bar.append(filter,method,load,input,save,print)
 if(model.replay)bar.append(button('回本页核样',()=>{model.replay=null;model.inlayFilter='all';refresh(true)}))
 message.textContent=(local?'局部修补只改疑似磨损处。':'整字替换沿用原印重合度择样。')+(model.replay?'导入预览，未改校勘稿。调整后请存核样。':'仅使用已核的原位和供字。')+
  (total?'整页按原图坐标嵌回，筛选只影响列表。':'先在「同字融合」核准同字样本，或导入这张原图的核样记录。')
 list.replaceChildren(bar,message);list.scrollTop=0
 if(!total){list.append(button('去核样',goReview));return}
 const data=[...plans.values()]
 if(local)data.sort((a,b)=>Number(a.mode==='original')-Number(b.mode==='original')||a.id-b.id)
 const shown=data.filter(p=>(filter.value==='all'||filter.value===p.mode)&&
  (!q||q.includes(items[p.id].ch)||String(p.id)===q))
 if(!shown.length){list.append(el('p','当前筛选没有对应字样。'));return}
 function point(p,original=false){show(view.out[p.id],false,view,original?null:p)}
 function patch(p,alpha,label){
  const frame=el('div',null,'fuseTile')
  if(alpha)frame.append(inkCanvas({width:p.box[2]-p.box[0],height:p.box[3]-p.box[1],alpha}))
  else frame.append(el('span','—'))
  frame.append(el('small',label))
  return frame
 }
 let i=0
 const more=button('显示更多',append)
 function append(){
  more.remove()
  const end=Math.min(shown.length,Math.max(i+60,model.inlayLimit||0))
  while(i<end){
   const p=shown[i++],t=p.test
   const row=el('div',null,'bankEntry inlayRow')
   if(local)row.classList.add('localRepair')
   row.dataset.id=p.id;row.dataset.mode=p.mode;row.tabIndex=0
   const text=el('div',null,'inlayText'),choice=el('select')
   const title=items[p.id].ch+'　'+labels[p.mode]
   text.append(el('strong',title),el('small',p.reason))
   const tip=local?(p.sources?.length||0)+' 枚参照':t?'单枚 '+percent(t.scores[1])+(t.gain?' · 融合 '+percent(t.fusedScores[1]):''):'无有效配准'
   text.append(el('small','№ '+p.id+'　'+tip))
   row.title=local?'参照编号　'+(p.sources||[]).map(e=>e.id).join('、'):'与原印的笔画重合度　'+tip
   const orig=el('canvas'),[l,y,r,b]=p.box
   orig.width=r-l;orig.height=b-y;orig.getContext('2d').drawImage(view.img,l,y,r-l,b-y,0,0,r-l,b-y)
   const holder=el('div',null,'fuseTile');holder.append(orig,el('small','原印'))
   holder.onmouseenter=()=>point(p,true);holder.onmouseleave=()=>point(p)
   row.onmouseenter=row.onfocus=()=>point(p)
   row.onclick=ev=>{if(!ev.target.closest('select'))point(p,holder.contains(ev.target))}
   choice.add(new Option('自动','auto'));choice.add(new Option('用单枚','single'));choice.add(new Option('留原印','original'))
   choice.value=review.keep.has(p.id)?'original':review.singleOnly.has(p.id)?'single':'auto'
   choice.setAttribute('aria-label',items[p.id].ch+' '+p.id+' 的嵌字决定')
   choice.onchange=()=>{
    if(!current())return
    const scroll=list.scrollTop
    model.inlayLimit=i
    review.prefer(p.id,choice.value);refresh();list.scrollTop=scroll
    const next=list.querySelector('[data-id="'+p.id+'"]')
    next?.querySelector('select').focus({preventScroll:true})
    if(next)point((local?localPlans(view):review.plans()).get(p.id))
   }
   if(local){
    const result=patch(p,p.trial?.old,'结果')
    if(p.pixels)result.querySelector('canvas').getContext('2d').putImageData(p.pixels,0,0)
    else result.firstChild.replaceWith(orig.cloneNode())
    if(!p.pixels)result.querySelector('canvas').getContext('2d').drawImage(orig,0,0)
    row.append(holder,patch(p,p.trial?.anchor,'参照'),result,text,choice)
   }
   else row.append(holder,patch(p,t?.single,'单枚'),patch(p,t?.fused,'融合'),text,choice)
   list.append(row)
  }
  if(i<shown.length)list.append(more)
 }
 append();point(data[0])
}
export function exportDecisions(model){
 const view=model.replay||model
 if(!model.whole)return {source:model.replay?'record':'page',method:'local',entries:Array.from(localPlans(view).values(),p=>({
  id:p.id,ch:view.items[p.id].ch,box:p.box,mode:p.mode,reason:p.reason,sources:p.sources||[],
  add:p.pixels?p.patch.add:0,erase:p.pixels?p.patch.erase:0
 }))}
 return {method:'whole',source:model.replay?'record':'page',thresholds:[96,128,160],
  entries:Array.from(view.review.plans().values(),p=>{
   const e=view.out[p.id],merge=view.review.merged(e)
   return {...describeInlay(p),ch:view.items[p.id].ch,donor:e.donor,sources:merge?.sources}
  })}
}
