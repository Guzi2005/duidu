import {cutRegions,hierarchy} from '../static/region-tree.mjs'
import {blocks} from '../static/news.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
const w=1000,h=1500
function sheet(){
 const pixels=new Uint8Array(w*h*4).fill(255)
 function ink(x,y,r,b){
  for(let j=y;j<b;j++)for(let i=x;i<r;i++)pixels[(j*w+i)*4+1]=0
 }
 return {pixels,ink}
}
test('空白页不生成空栏目',()=>assert.equal(blocks(sheet().pixels,w,h).regions.length,0))
test('跨栏标题下的两栏正文独立排序',()=>{
 const {pixels,ink}=sheet()
 for(let x=45;x<930;x+=44)ink(x,20,x+35,100)
 ink(35,130,965,133)
 for(const x of [40,535])for(let y=165;y<1450;y+=22)ink(x,y,x+424,y+10)
 const result=blocks(pixels,w,h)
 const {regions}=result
 const nodes=hierarchy(cutRegions(result,r=>({...r,rows:[]})))
 const body=nodes.filter(n=>n.item.kind==='column').slice(1)
 assert.ok(body[0].parent)
 assert.equal(body[0].parent,body[1].parent)
 assert.equal(nodes.filter(n=>n.item.kind==='rule').length,result.rules.length)
 assert.equal(regions.length,3)
 assert.ok(regions[0].box[2]>900)
 assert.ok(regions[1].box[2]<regions[2].box[0])
})
test('传统报纸竖排右栏优先',()=>{
 const {pixels,ink}=sheet()
 for(const x of [30,550])for(let i=x;i<x+415;i+=22)ink(i,50,i+11,1440)
 const {dir,regions}=blocks(pixels,w,h)
 assert.equal(dir,'v')
 assert.ok(regions[0].box[0]>500)
})
