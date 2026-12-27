import test from 'node:test'
import assert from 'node:assert/strict'
import {imagePoint,inkSlots,fitLine} from '../static/glyph-geometry.mjs'

test('显示尺寸含小数且已滚动时，框选还原到原图像素边界',()=>{
 const view={width:250.25,height:121.75,left:-31.25,top:-120.5}
 assert.deepEqual(imagePoint(view,2000,1000,{clientX:93.875,clientY:-59.625}),[1000,500])
 assert.deepEqual(imagePoint(view,2000,1000,{clientX:-35,clientY:45}),[0,1000])
})

test('竖排跳过中间留白、远处杂字和散点，保留前后两组正文',()=>{
 const profile=new Uint32Array(950)
 profile.fill(12,0,320);profile.fill(12,340,460);profile.fill(1,500,600);profile.fill(8,830,900)
 const slots=inkSlots(profile,20,22)
 assert.deepEqual(slots[17],[360,380])
 assert.equal(slots.at(-1)[1],460)
 assert.equal(inkSlots(new Uint32Array(120),20,6),undefined)
 assert.equal(inkSlots(profile,20,2),undefined)
})

test('右起标题按墨迹反向对齐，多识一字不挤走后续字位',()=>{
 const cells=Array.from({length:5},(_,i)=>({a:'字',b:i===2?'':'字',box:[100-i*20,10,120-i*20,38]}))
 const count=fitLine(cells,{dir:'h',rtl:true},(x,y,w,h)=>new Uint8ClampedArray(w*h*4),inkSlots)
 assert.equal(count,4)
 assert.deepEqual(cells[3].box,[45,10,70,38])
 assert.equal(fitLine(cells,{turn:45,dir:'h',rtl:true},()=>assert.fail(),inkSlots),undefined)
})
