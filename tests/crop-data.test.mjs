import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cropKey,moveBox,editPatch,checkBox,limits,maskKeyFor} from '../static/crop-data.mjs'
import {buildBank,previewCrop} from '../static/press-bank.mjs'
import {cut} from '../static/type-fusion.mjs'
import {evidence,periodicalHints} from '../static/periodical.mjs'

test('修字框限制在原字邻域及版心以内，可沿单边、角或整体移动',()=>{
 const box=[4,1,24,21],b=limits(box,30,30)
 assert.deepEqual(b,[0,0,30,30])
 assert.deepEqual(moveBox(box,b,'move',80,-80),[10,0,30,20])
 assert.deepEqual(moveBox(box,b,'nw',-12,-15),[0,0,24,21])
 assert.deepEqual(moveBox(box,b,'s',5,-30),[4,1,24,9])
 assert.equal(checkBox([1,1,9,10],b),true)
 for(const v of [[20,20,18,18],[1,1,40,22],['1',1,9,9],[0,0,1,2],null])assert.equal(checkBox(v,b),false)
 assert.notEqual(cropKey({line:0,j:0,box}),cropKey({line:0,j:1,box}))
})
test('只在该字贴片补入框外原墨、去除邻字，采样与嵌回共用手修框',()=>{
 const gray=new Uint8Array(40*40).fill(255)
 for(let y=4;y<30;y++)gray.fill(0,y*40+10,y*40+13)
 for(let y=9;y<12;y++)gray.fill(0,y*40+4,y*40+26)
 const scan={width:40,height:40,gray},raw={left:0,top:0,...scan}
 const box=[2,2,29,32],item={ch:'十',line:2,j:0,box:[2,8,29,32],score:93}
 const copy=gray.slice()
 const v=editPatch(raw,box,new Set([9*40+25,9*40+24,0,9999]),40)
 assert.deepEqual(v.removed,[384,385])
 assert.notEqual(maskKeyFor({crop:v}),maskKeyFor({crop:editPatch(raw,box,[],40)}))
 const [e]=buildBank({...scan,items:[{...item,crop:v}]})
 assert.deepEqual(e.box,box)
 assert.equal(e.white,previewCrop(v).white)
 assert.equal(cut(scan,e).alpha[(4-2)*27+10-2],255)
 assert.equal(cut(scan,e).alpha[(9-2)*27+25-2],0)
 assert.deepEqual(gray,copy)
 assert.equal(previewCrop({...v,gray:new Uint8Array(v.gray.length).fill(255)}),undefined)
})
test('旧报用例仅采信同行两读一致的邻字，分歧或用例不足时不提示',()=>{
 const counts={中華民:[8,2],中華:[12,1],華民:[0,8]}
 const cells=[{line:0,a:'中',b:'中',same:true},{line:0,a:'溺',b:'華'},{line:0,a:'民',b:'民',same:true}]
 const original=structuredClone(cells)
 assert.deepEqual(periodicalHints([{cells}],counts),{1:{ch:'華',term:'中華民',label:'晶报 8 · 申报 2'}})
 assert.deepEqual(cells,original)
 cells[0].line=1;cells[2].same=false
 assert.deepEqual(periodicalHints([{cells}],counts),{})
 assert.equal(evidence(null,'中','民','溺','華'),null)
 assert.equal(evidence({中華:[1,1]},'中',null,'溺','華'),null)
 assert.equal(evidence({中華:[12,1],溺民:[9,4]},'中','民','溺','華'),null)
})
test('两套公开校录数据已生成可追溯的字组计数',()=>{
 const model=JSON.parse(readFileSync(new URL('../static/periodical-counts.json',import.meta.url)))
 assert.equal(model.sources[0].folds,80)
 assert.equal(model.sources[1].used,370)
 assert.deepEqual(model.counts['機器'],[10,1])
 assert.deepEqual(model.counts['服藥'],[9,0])
})
