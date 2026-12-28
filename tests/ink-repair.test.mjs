import test from 'node:test'
import assert from 'node:assert/strict'
import {repairBatch,mendPrint} from '../static/ink-repair.mjs'
import {simulateWear,wearKinds} from '../tools/ink-wear.mjs'
import {assess} from '../tools/ink-recovery.mjs'

const w=30,gray=new Uint8Array(w*w).fill(249)
for(let y=4;y<26;y++)for(let x=4;x<26;x++)
 if(x<7||x>=23||y<7||y>=23||x>=14&&x<17||y>=14&&y<17)gray[y*w+x]=9
const sample=id=>({id,group:'v',ch:'田',box:[id*w,0,id*w+w,w],gray})
const blank=()=>new Uint8Array(gray.length)
test('模拟磨损可复现、保留对照，不改原始取样',()=>{
 const original=gray.slice()
 for(let i=0;i<wearKinds.length;i++){
  const result=simulateWear(gray,w,i,2,55)
  assert.deepEqual(result,simulateWear(gray,w,i,2,55))
  if(i)assert.notDeepEqual(result,original)
  else assert.deepEqual(result,original)
 }
 assert.deepEqual(gray,original)
})
test('相同字面不动墨，排除自身、重叠印迹、异字和异组',()=>{
 const a=sample(1),b=sample(2)
 const results=repairBatch([a,b,sample(3),{...sample(4),box:a.box},{...sample(5),group:'h'},{...sample(6),ch:'甲'}])
 assert.deepEqual(results.get(1).sources.map(s=>s.id),[2,3])
 assert.equal(results.get(1).patch,null)
 assert.ok(!results.has(5))
 assert.ok(!results.has(6))
 assert.equal(mendPrint(blank(),w,[]),null)
})
test('只补断处，原字不进入参照，磨损前底稿仅用于评估',()=>{
 const broken=gray.slice()
 for(let y=9;y<13;y++)for(let x=14;x<17;x++)broken[y*w+x]=251
 const samples=[{...sample(0),gray:broken},sample(1),sample(2),sample(3)]
 const result=repairBatch(samples).get(0)
 assert.ok(result.patch.add>=6)
 assert.equal(result.patch.erase,0)
 assert.ok(result.patch.alpha[10*w+15]>160)
 for(let i=0;i<gray.length;i++)if(gray[i]===broken[i])assert.equal(result.patch.alpha[i],result.old[i])
 const runs=assess(samples.slice(1),[sample(1)])
 assert.equal(runs.length,17)
 assert.ok(runs.every(e=>!e.sources.includes(e.id)))
 assert.equal(runs[0].after,1)
 assert.ok(runs.some(e=>e.after>e.before))
})

import {touchesNeighbor} from '../static/inlay.mjs'
test('修补点不能进入未修的邻字，字框重叠处以外的笔画仍可修补',()=>{
 const p={id:1,box:[5,7,15,17],trial:{old:new Uint8Array(100)},patch:{alpha:new Uint8Array(100)}}
 const plans=new Map([[1,p],[2,{id:2,box:[7,0,16,9]}]])
 p.patch.alpha[21]=255
 assert.equal(touchesNeighbor(p,plans),false)
 p.patch.alpha[12]=255
 assert.equal(touchesNeighbor(p,plans),true)
})

const votes=alpha=>Array.from({length:3},()=>({score:.9,alpha}))

test('同字参照即使一致，也不能把仍与主笔相连的细锋当成飞墨',()=>{
 const old=blank(),ref=blank()
 for(let y=4;y<27;y+=4){
  for(let x=3;x<=19;x++)old[y*w+x]=ref[y*w+x]=255
  old[y*w+20]=old[y*w+21]=255
 }
 assert.equal(mendPrint(old,w,votes(ref)),null)
 // Genuine detached specks elsewhere should not cause nearby tips to be cut.
 for(let y=4;y<27;y+=4)old[y*w+25]=255
 const patch=mendPrint(old,w,votes(ref))
 assert.equal(patch.erase,6)
 for(let y=4;y<27;y+=4){
  assert.equal(patch.alpha[y*w+25],0)
  assert.equal(patch.alpha[y*w+21],255)
 }
})
test('不把同字横画间距差异、偏移轮廓当断画补齐',()=>{
 const old=blank(),ref=blank()
 for(let y=5;y<27;y+=5)for(let x=4;x<=25;x++){
  old[y*w+x]=ref[(y+1)*w+x]=255
  old[(y+2)*w+x]=ref[(y+2)*w+x]=255
 }
 assert.equal(mendPrint(old,w,votes(ref)),null)
})
test('参照间的自然留白不算原样的额外缺损',()=>{
 const old=blank(),ref=blank()
 for(let y=5;y<27;y+=6)for(let x=4;x<=25;x++){
  old[y*w+x]=ref[y*w+x]=255
  old[(y+2)*w+x]=ref[(y+2)*w+x]=255
  if(x===14||x===15)ref[(y+1)*w+x]=255
 }
 assert.equal(mendPrint(old,w,votes(ref)),null)
})

test('补断笔不向完全空白的页边延伸，淡墨仍算字面范围',()=>{
 const old=blank(),ref=blank()
 for(let y=1;y<26;y++)for(let x=13;x<=16;x++){
  ref[y*w+x]=255
  if(y>=8)old[y*w+x]=255
 }
 assert.equal(mendPrint(old,w,votes(ref)),null)
 for(let y=1;y<8;y++)for(let x=13;x<=16;x++)old[y*w+x]=83
 const result=mendPrint(old,w,votes(ref))
 assert.ok(result.add>=12)
})
