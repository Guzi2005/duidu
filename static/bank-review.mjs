import {maskKeyFor} from './crop-data.mjs'
import {inlayPlans} from './inlay.mjs'
import {combine} from './type-fusion.mjs'
import {inkCanvas} from './bank-source.mjs'

// Approval follows one crop and label, never a character code, confidence
// threshold, or another page. Keep it separate from text edits and undo.
export function reviewBank(model,key,notice){
 const {items,out,donors,scan}=model
 const singleOnly=new Set(),approved=new Set(),excluded=new Set(),tiles=new Map(),groups=new Map()
 const keep=new Set(),pairs=new Map()
 let plan
 const storage=key+'/review-1'
 const token=id=>items[id].ch+'@'+out[id].box.join(',')+maskKeyFor(out[id])
 const status=id=>approved.has(id)?'confirmed':excluded.has(id)?'excluded':'pending'
 let saved
 try{if(key)saved=JSON.parse(localStorage.getItem(storage))}catch{}
 for(const e of model.all){
  const mark=saved?.[token(e.id)]
  if(mark===1)approved.add(e.id)
  if(mark===-1)excluded.add(e.id)
  if(mark===1&&saved?.['single/'+token(e.id)])singleOnly.add(e.id)
  if(mark===1&&saved?.['keep/'+token(e.id)])keep.add(e.id)
 }
 for(const e of donors){
  const ch=items[e.id].ch
  if(!groups.has(ch))groups.set(ch,{ch,ids:new Set(),targets:[]})
  const g=groups.get(ch)
  g.targets.push(e)
  g.ids.add(e.donor);g.ids.add(e.id)
  for(const p of out[e.donor].peers||[])if(p.id!==e.id)g.ids.add(p.id)
 }
 const repairs={baseline:true}
 function set(ids,value){
  repairs.batch=null;repairs.plans=null;repairs.results=null;repairs.hints=null
  for(const id of ids){
   approved.delete(id);excluded.delete(id)
   if(value===1)approved.add(id)
   if(value===-1)excluded.add(id)
  }
  const affected=new Set()
  for(const id of ids){
   if(value!==1){singleOnly.delete(id);keep.delete(id)}
   affected.add(items[id].ch)
  }
  for(const ch of affected)for(const e of groups.get(ch)?.targets||[]){
   tiles.delete(e.id);pairs.delete(e.id)
  }
  persist()
 }
 function preferSingle(id){
  prefer(id,singleOnly.has(id)?'auto':'single')
 }
 function prefer(id,choice){
  if(!approved.has(id))return
  keep.delete(id);singleOnly.delete(id)
  if(choice==='single')singleOnly.add(id)
  if(choice==='original')keep.add(id)
  persist()
 }
 function persist(){
  plan=null;repairs.plans=null
  if(!key)return
  try{
   const marks={}
   for(const id of approved)marks[token(id)]=1
   for(const id of excluded)marks[token(id)]=-1
   for(const id of singleOnly)marks['single/'+token(id)]=1
   for(const id of keep)marks['keep/'+token(id)]=1
   localStorage.setItem(storage,JSON.stringify(marks))
  }catch{notice('该页核样结果只在本次打开时生效，请导出字库。')}
 }
 function merged(e){
  if(!tiles.has(e.id)){
   const res=combine(scan,items,out,e,approved)
   tiles.set(e.id,res?{...res,canvas:inkCanvas(res)}:null)
  }
  return tiles.get(e.id)
 }
 function usable(e,fusion){
  return fusion?approved.has(e.id)&&approved.has(e.donor):!excluded.has(e.id)&&!excluded.has(e.donor)
 }
 function plans(){
  return plan??=inlayPlans(model,api,pairs)
 }
 function count(entries=plans()){
  const tally={single:0,fused:0,original:0}
  for(const p of entries.values())tally[p.mode]++
  return tally
 }
 const order=[...groups.values()].sort((a,b)=>b.targets.length-a.targets.length||b.ids.size-a.ids.size)
 const api={repairs,status,set,singleOnly,preferSingle,merged,usable,count,order,approved,excluded,keep,prefer,plans}
 return api
}
