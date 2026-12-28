import {inkRecord,replayInk} from './ink-record.mjs'
import {crossHints,prepareRepairs,localPlans,inlayCanvas,describeInlay} from './inlay.mjs'
import {inkCanvas} from './bank-source.mjs'

const names={original:'原印',single:'单枚',fused:'融合'}
const percent=v=>(v*100).toFixed(1)+'%'
export function inlayDesk({model,base,q,list,el,button,show,hintEntry,refresh,current,download,goReview}){
 const view=model.replay||model,{review,items}=view
 const local=!model.whole
 const method=button(local?'切到整字替换':'切到局部修补',()=>{
  model.cross=false;model.whole=local;model.inlayFilter='all';model.inlayLimit=0;refresh(true)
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
 if(local){
  for(const [key,title] of [['forms','同字多组'],['big','大字样本'],['guide','有大字参照']]){
   const n=[...plans.values()].filter(p=>matches(p,key)).length
   if(n)filter.add(new Option(title+' '+n,key))
  }
 }
 function matches(p,key){
  const t=p.trial?.type
  if(key==='forms')return !!t?.other.length
  if(key==='big')return !!t?.large
  if(key==='guide')return !!t?.guide
  return key==='all'||key===p.mode
 }
 filter.value=model.inlayFilter||'all'
 if(!filter.value)filter.value='all'
 filter.onchange=()=>{model.inlayFilter=filter.value;model.inlayLimit=0;refresh()}
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  load.disabled=true;message.textContent='正在核对原图并重新配准…'
  try{
   if(file.size>24000000)throw Error('文件过大，请选择「存核样」生成的 JSON 文件。')
   const replay=await replayInk(JSON.parse(await file.text()),model,base.image)
   if(!current()||!bar.isConnected)return
   model.cross=false;model.replay=replay;model.inlayFilter='all';refresh(true)
  }catch(err){
   message.textContent=err instanceof SyntaxError?'请导入「存核样」生成的 JSON 文件。':err.message
  }finally{input.value='';load.disabled=false}
 }
 bar.append(filter,method,load,input,save,print)
 if(local&&total&&!model.cross){
  const state=review.repairs
  bar.append(button(state.baseline?'试用跨号修补':'只用同号修补',()=>{
   state.baseline=!state.baseline;state.plans=null
   model.inlayFilter='all';refresh()
  }))
 }
 if(local&&total)bar.append(button(model.cross?'回到修补':'跨号辨字',()=>{model.cross=!model.cross;refresh(true)}))
 if(model.replay)bar.append(button('回本页核样',()=>{model.cross=false;model.replay=null;model.inlayFilter='all';refresh(true)}))
 message.textContent=(local?(review.repairs.baseline?'只用同号修补。大字可辅助辨字，字体关系待核。':'跨号试验 · 同字不一定同字体，大字最多一票。'):'整字替换沿用原印重合度择样。')+(model.replay?'导入预览，未改校勘稿。调整后请存核样。':'仅使用已核的原位和供字。')+
  (total?'整页按原图坐标嵌回，筛选只影响列表。':'先在「同字融合」核准同字样本，或导入这张原图的核样记录。')
 list.replaceChildren(bar,message);list.scrollTop=0
 if(!total){list.append(button('去核样',goReview));return}
 if(model.cross&&local){
  filter.hidden=true
  message.textContent='用已核大字比对本页未核小字，正在排除同号参照冲突…'
  crossHints(model,view).then(hints=>{
   if(!current()||!bar.isConnected)return
   const entries=hints.filter(h=>!q||q.includes(h.from)||q.includes(h.large.ch)||String(h.id)===q)
   const strong=entries.filter(h=>h.corroborated),weak=entries.filter(h=>!h.corroborated)
   message.textContent='跨号异读 '+entries.length+' 处，同号印迹也支持 '+strong.length+' 处。悬停对照，单击采用，双击改字。'
   if(entries.length)show(model.out[(strong[0]||weak[0]).id])
   for(const h of strong)list.append(hintEntry(h,view))
   if(weak.length){
    const detail=el('details'),summary=el('summary','仅大字支持或同号证据弱 · '+weak.length+' 处')
    detail.open=!strong.length
    detail.append(summary)
    for(const h of weak)detail.append(hintEntry(h,view))
    list.append(detail)
   }
   if(!entries.length)list.append(el('p','没有符合条件的异读。请确认已有较大字号的核样，并检查搜索条件。'))
  }).catch(e=>{message.textContent=e.message})
  return
 }
 const data=[...plans.values()]
 if(filter.value==='forms'||filter.value==='big'){
  message.textContent='按字形相似度分组。组号取自组内首枚编号，单枚暂存待比。分组不代表同一实体铅字。'
  data.sort((a,b)=>items[a.id].ch.localeCompare(items[b.id].ch,'zh')||
   (a.trial?.type.cluster??a.id)-(b.trial?.type.cluster??b.id))
 }else if(local)data.sort((a,b)=>Number(a.mode==='original')-Number(b.mode==='original')||a.id-b.id)
 const shown=data.filter(p=>matches(p,filter.value)&&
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
   const tip=local?(p.sources?.length||0)+' 枚同号':t?'单枚 '+percent(t.scores[1])+(t.gain?' · 融合 '+percent(t.fusedScores[1]):''):'无有效配准'
   text.append(el('small','№ '+p.id+'　'+tip))
   row.title=local?'参照编号　'+(p.sources||[]).map(e=>e.id).join('、'):'与原印的笔画重合度　'+tip
   const type=local&&p.trial?.type
   if(type){
    text.append(el('small',(type.large?'大字 · ':'')+(type.count>1?'形组 '+type.cluster+' · '+type.count+' 枚':'单枚待比')))
    if(type.guide){
     const id=type.guide.id
     const ref=el('small','对照大字 № '+id+' · '+percent(type.guide.score))
     ref.title='悬停定位大字，数值为配准分'
     ref.tabIndex=0
     ref.onmouseenter=ref.onfocus=()=>show(view.out[id],false,view)
     ref.onmouseleave=ref.onblur=()=>point(p)
     ref.onclick=e=>{e.stopPropagation();show(view.out[id],false,view)}
     ref.style.color='#007b94'
     text.append(ref)
    }
   }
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
 append();point(shown[0])
}
export function exportDecisions(model){
 const view=model.replay||model
 if(!model.whole)return {source:model.replay?'record':'page',method:'local',strategy:view.review.repairs.baseline?'same-size':'grouped',crossHints:view.review.repairs.hints,entries:Array.from(localPlans(view).values(),p=>({
  id:p.id,ch:view.items[p.id].ch,box:p.box,mode:p.mode,reason:p.reason,sources:p.sources||[],
  type:p.trial?.type,guideUsed:!!(!view.review.repairs.baseline&&p.pixels&&p.trial.type?.guide&&!view.review.singleOnly.has(p.id)),
  add:p.pixels?p.patch.add:0,erase:p.pixels?p.patch.erase:0
 }))}
 return {method:'whole',source:model.replay?'record':'page',thresholds:[96,128,160],
  entries:Array.from(view.review.plans().values(),p=>{
   const e=view.out[p.id],merge=view.review.merged(e)
   return {...describeInlay(p),ch:view.items[p.id].ch,donor:e.donor,sources:merge?.sources}
  })}
}
