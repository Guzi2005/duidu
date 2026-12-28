import test from 'node:test'
import assert from 'node:assert/strict'
import {applyInk,collisions,comparePrint,choosePrint,overlapScores} from '../static/ink-choice.mjs'
import {cut} from '../static/type-fusion.mjs'
import {recordItems,inkRecord,replayInk} from '../static/ink-record.mjs'
import {reviewBank} from '../static/bank-review.mjs'

const good={fit:{score:.84},scores:[.8,.83,.84],ratio:1,fusedRatio:1,gain:[.013,.02,.01],reverse:[.012,.028,.014]}
const choose=(patch={},options={})=>choosePrint({...good,...patch},options).mode
test('单枚与原印完全一致时两边的墨量单位相同，不以融合打破平局',()=>{
 const width=22,gray=new Uint8Array(width*width).fill(250)
 for(let j=3;j<19;j++)for(let k=3;k<19;k++)if(j%6<2||k%7<2)gray[j*width+k]=23
 const ink=cut({gray,width},{box:[0,0,width,width],white:250})
 const test=comparePrint(ink,ink,ink)
 assert.equal(test.ratio,1)
 assert.equal(test.fusedRatio,1)
 assert.deepEqual(test.scores,[1,1,1])
 assert.equal(choosePrint(test).mode,'single')
 assert.equal(choosePrint(comparePrint(ink,ink,null)).mode,'single')
})
test('双向、三档墨色、改善幅度共同决定融合，分歧时退回单枚',()=>{
 assert.equal(choose(),'fused')
 for(const patch of [{reverse:[.05,-.01,.04]},{gain:[-.02,.03,.04]},{reverse:[.002,.007,.002]},
  {gain:[.03,0,.03]},{fusedRatio:1.4},{gain:null}])assert.equal(choose(patch),'single')
 assert.deepEqual(overlapScores([100,140,180],[0,140,180]),[.8,1,1])
})
test('重叠、墨量失衡、低相关和手动决定均有保护，单枚也必须过关',()=>{
 for(const patch of [{fit:{score:.66}},{scores:[1,.61,1]},{ratio:1.2,fusedRatio:1.3}])assert.equal(choose(patch),'original')
 assert.equal(choose({},{keep:true}),'original')
 assert.equal(choose({},{collision:true,singleOnly:true}),'original')
 assert.equal(choose({},{singleOnly:true}),'single')
 assert.equal(choose({ratio:.7},{singleOnly:true}),'original')
 assert.equal(choosePrint(null).mode,'original')
 assert.deepEqual(collisions([[0,0,10,10],[10,0,12,10],[5,5,9,8],[0,10,12,19]].map((box,id)=>({id,box}))),new Set([0,2]))
})
test('对照原墨色和纸色只动允许的笔画像素，不改透明区或手擦区域',()=>{
 const pixels=Uint8ClampedArray.from([245,230,202,255,22,18,14,255,40,41,42,255,50,60,70,90,150,139,128,255])
 const rest=pixels.slice(8)
 assert.ok(applyInk(pixels,[0,255,255,220,120],[255,0,0,0,120],[1,1,0,1,1]))
 assert.deepEqual([...pixels.slice(0,8)],[22,18,14,255,245,230,202,255])
 assert.deepEqual(pixels.slice(8),rest)
 assert.equal(applyInk(pixels,[0,0],[255,0],[1,1]),false)
})
test('核样记录使用本页扫描数据重新取样，拒绝别页、异常字框及非单字',async()=>{
 const box=[0,0,12,12],raw={width:12,height:12,gray:new Uint8Array(144),left:0,top:0}
 const item={box,ch:'文',group:'v',score:91,region:0,adjacent:[]}
 const out=[{box,id:0,crop:{removed:[3]}}],items=[item],model={items,all:out,out,scan:raw,donors:[]}
 const review=model.review=reviewBank(model,null)
 review.set([0],1);review.prefer(0,'original')
 const record=await inkRecord(model,new Blob(['pageA']))
 assert.equal(record.samples[0].preference,'original')
 assert.equal(recordItems(record,raw)[0].crop.gray[3],255)
 assert.equal(recordItems(record,raw)[0].crop.gray[4],0)
 await assert.rejects(replayInk(record,model,new Blob(['pageB'])),/不一致/)
 for(const change of [{sample:[0,0,16,16]},{ch:'文字'},{group:null},{removed:'3'}])
  assert.throws(()=>recordItems({...record,samples:[{...record.samples[0],...change}]},raw))
 review.prefer(0,'single');assert.ok(!review.keep.has(0)&&review.singleOnly.has(0))
 review.set([0],-1);assert.ok(!review.singleOnly.has(0))
})
