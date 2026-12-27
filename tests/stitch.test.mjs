import test from 'node:test'
import assert from 'node:assert/strict'
import {tiles,plan,stitchRows} from '../static/stitch.mjs'
const regions=['a','b','c'].map((uid,i)=>({kind:'column',box:[i*100,10,i*100+40,90],uid}))
const pair={id:'pair',target:'a',source:'c',dir:'down',label:'合栏'}
test('非相邻栏目拼接不包含中间栏，支持四向、连续拼接、拆分',()=>{
 for(const [dir,xy] of Object.entries({down:[0,80],up:[0,0],left:[0,0],right:[40,0]})){
  const items=tiles({regions,joins:[{...pair,dir}]})
  assert.deepEqual(items.map(r=>r.id),['pair','b'])
  const c=plan(items[0]).parts.find(r=>r.id==='c')
  assert.deepEqual([c.x,c.y],xy)
 }
 const joins=[pair,{id:'all',target:'b',source:'pair',dir:'left'}]
 const p=plan(tiles({regions,joins})[0])
 assert.deepEqual([p.w,p.h],[80,160])
 assert.deepEqual(p.parts.map(r=>r.id),['a','c','b'])
 assert.equal(tiles({regions,joins:[]}).length,3)
})
test('字框平移，校改共享，原页坐标保留',()=>{
 const rows=regions.map(r=>({box:r.box,cells:[r.box],value:r.uid,checked:new Set()}))
 const view=stitchRows(rows,tiles({regions,joins:[pair]})[0])
 assert.deepEqual(view.map(r=>r.value),['a','c'])
 assert.equal(view[1].sourceRow,rows[2])
 assert.deepEqual(view[1].cells,[[0,80,40,160]])
 view[1].value='改';view[1].checked=new Set([0])
 assert.equal(rows[2].value,'改')
 assert.ok(rows[2].checked.has(0))
 assert.deepEqual(rows[2].box,[200,10,240,90])
})
