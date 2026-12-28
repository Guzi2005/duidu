import test from 'node:test'
import assert from 'node:assert/strict'
import {pressPlan,proofCells} from '../static/press-type.mjs'
import {paperLayout,advertisement} from '../static/paper-layout.mjs'
import {pressJobs,columnStrips,sh11Review} from '../static/sh11-review.mjs'
import {inkBands} from '../static/restore.mjs'

const line=(box,text,extra={})=>({box,text,value:text,regionIndex:0,...extra})

test('粗框、漏字和噪声不使繁体竖排跳字号，邻列保持间隔',()=>{
 const rows=[line([0,0,27,240],'繁體直排字例'),line([2,0,66,240],'二'),line([39,0,72,240],'1234かな')]
 const plan=pressPlan(rows,[{box:[0,0,72,240],dir:'v'}],'chi_tra')
 assert.equal(plan.size,3)
 assert.deepEqual(new Set([...plan.values()].map(p=>p.face)),new Set(['tc']))
 assert.equal(new Set([...plan.values()].map(p=>p.size)).size,1)
 let right=0
 for(const r of rows){
  const {boxes,size}=proofCells(plan.get(r),r,Array.from(r.value,()=>r.box))
  assert(size<24)
  assert(boxes[0][0]>=right&&boxes[0][2]<=72)
  right=boxes[0][2]
  for(let i=1;i<boxes.length;i++)assert(boxes[i][1]>=boxes[i-1][3])
 }
})

test('横排保留从右向左次序和留白，改字和矫正不改原坐标',()=>{
 const r=line([0,0,160,28],'甲乙丙',{pageScale:2,orig:[0,0,80,14]})
 const plan=pressPlan([r],[{dir:'h',box:r.orig}],'chi_sim').get(r)
 const raw=[[130,0,158,28],[128,0,158,28],[1,0,26,28]]
 const copy=structuredClone(raw)
 const out=proofCells(plan,r,raw)
 assert.equal(out.size,plan.size*2)
 assert(out.boxes[0][0]>out.boxes[1][2])
 assert(out.boxes[1][0]-out.boxes[2][2]>50)
 r.value='甲乙丙丁'
 assert.equal(proofCells(plan,r,[...raw,raw[2]]).size,out.size)
 assert.deepEqual(raw,copy)
})

test('分组按栏目和标题区分，不干预保护字、斜排或独立的西文行',()=>{
 const cols=[{dir:'v',box:[0,0,95,400]},{dir:'h',box:[104,0,504,20]},{dir:'h',turn:45,box:[80,40,120,80]}]
 const a=line([0,0,25,400],'正文文字',{typeBlock:0,typeBox:[0,0,25,400]})
 const b=line([25,0,95,400],'標題',{typeBlock:1,typeBox:[25,0,95,400],typeRole:'title'})
 const c=line(cols[1].box,'橫排文字',{regionIndex:1,typeBlock:0})
 const plan=pressPlan([a,b,c,{...a,preserve:true},line(cols[2].box,'斜排',{regionIndex:2})],cols,'chi_tra')
 assert.equal(plan.size,3)
 assert(plan.get(b).size>plan.get(a).size*2)
 assert(!plan.get(c).vertical)
 assert.equal(pressPlan([{...c,text:'Latin'}],cols,'eng').size,0)
})

test('同一竖列绕图的上下两段共用字距，校勘不挪动远字',()=>{
 const a=line([0,0,24,80],'甲乙丙'),b=line([1,152,24,240],'丁戊己')
 const plan=pressPlan([a,b],[{dir:'v',box:[0,0,24,240]}],'chi_sim')
 assert(plan.get(a).size>18)
 const raw=[[0,0,21,18],[0,2,24,21],[0,57,23,79]]
 const {boxes}=proofCells(plan.get(a),a,raw)
 assert.equal((boxes[2][1]+boxes[2][3])/2,68)
 assert(boxes[1][1]>=boxes[0][3])
})

test('消除只接通同列小间隙，保留大段空白、异列和非中文原字框',()=>{
 const row=line([0,0,50,150],'甲乙丙丁',{cells:[[0,0,20,20],[0,30,20,50],[0,110,20,130],[26,131,46,149]]})
 const original=structuredClone(row)
 assert.deepEqual(inkBands(row),[[0,0,20,50],...row.cells.slice(2)])
 assert.deepEqual(inkBands({...row,text:'abcd'}),row.cells)
 assert.deepEqual(row,original)
})

test('申报细栏按原栏目还原，多列右起，题字和调整过的框保留',()=>{
 const page={paperSample:'sh11',w:2382,h:3700}
 const template=paperLayout('sh11',page.w,page.h)
 const [title,mill,corner]=[template[1],template[2],template[14]]
 const {parts,collect}=pressJobs(page,'chi_tra',[title,mill,corner])
 assert.equal(parts[0],title)
 assert(parts.slice(1,7).every((r,i)=>r.single&&r.box[2]===(i?parts[i].box[0]:mill.box[2])))
 assert(parts.slice(7).every(r=>r.box[0]>=corner.box[0]&&r.box[3]<=corner.box[3]))
 const out=collect(parts.map((p,i)=>({rows:[{text:String(i),box:p.box}],rules:[p.box]})))
 assert.equal(out.length,3)
 assert.deepEqual(out[1].rows.map(r=>r.text),['1','2','3','4','5','6'])
 assert.equal(out[1].rules.length,6)
 assert(out[2].rows.some(r=>r.typeRole==='title'))
 assert(!('typeBlock' in out[0].rows[0]))
 const manual=[{...mill,auto:false},{...mill,box:[0,0,30,30]},{...mill,reviewed:true},{...mill,transcript:'校文'},template[15]]
 assert.deepEqual(pressJobs(page,'chi_tra',manual).parts,manual)
 assert.deepEqual(pressJobs({},'chi_tra',[mill]).parts,[mill])
 assert.deepEqual(pressJobs(page,'jpn',[mill]).parts,[mill])
 const old=advertisement(page.w,page.h,true)[14]
 assert(pressJobs(page,'chi_tra',[old]).parts.length>1)
})

test('斜边分条由两种读法共用，窄条不越过原图边界',()=>{
 const a=sh11Review().find(p=>p.outline&&p.cuts)
 const strips=columnStrips(a)
 assert.equal(strips.length,a.cuts.length+1)
 assert.equal(strips[0].box[3],a.box[3])
 assert(strips.at(-1).box[3]<a.box[3])
 assert(strips.every(s=>s.single&&!s.outline&&s.box[0]>=a.box[0]&&s.box[2]<=a.box[2]))
})

test('申报天缘丸收在末字，陈胶两段小字与穿栏大字分开识读',()=>{
 for(const scale of [1,.5,1.5]){
  const sample=sh11Review(2382*scale,3700*scale)
  const t=sample.find(a=>a.label==='天缘丸 · 下段'),j=sample.find(a=>a.label==='陈胶 · 正文 · 1')
  const first=columnStrips(t)[0]
  assert.equal(first.box[1],sample.find(a=>a.label==='天缘丸 · 右侧').box[3])
  assert.equal(first.box[3],Math.round(1716*scale))
  assert.ok(t.separateLines&&j.separateLines)
  const parts=columnStrips(j)
  assert.equal(parts.length,6)
  assert.deepEqual(parts.map(a=>a.box),[[925,692,951,919],[902,692,925,919],[902,919,951,1202],
   [925,1202,951,1819],[902,1202,925,1819],[902,1819,951,1873]].map(b=>b.map(v=>Math.round(v*scale))))
  const cut=columnStrips({...j,box:parts[3].box})
  assert.equal(cut.length,1)
  assert.deepEqual(cut[0].box,parts[3].box)
 }
})
