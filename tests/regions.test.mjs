import test from 'node:test'
import assert from 'node:assert/strict'
import {annotations,parseRegions,clampBox} from '../static/regions.mjs'
test('IIIF 矩形、阅读方向和标记类型往返',()=>{
 const region={kind:'column',label:'第一栏',dir:'vl',box:[10,20,110,320],rows:[]}
 const data=annotations([region],200,400,'test')
 assert.deepEqual(parseRegions(JSON.stringify(data),200,400),[region])
 assert.deepEqual(parseRegions(JSON.stringify(data),100,200)[0].box,[5,10,55,160])
})
test('百分比、像素和边界裁切',()=>{
 const parse=data=>parseRegions(JSON.stringify(data),1000,2000)[0].box
 assert.deepEqual(parse({target:{selector:{value:'xywh=percent:10,5,60,30'}}}),[100,100,700,700])
 assert.deepEqual(parse({bbox:[-1,100,80,2000]}),[0,100,79,2000])
 assert.deepEqual(parse({x:10,y:1,width:120,height:45}),[10,1,130,46])
 assert.equal(clampBox([0,0,0,5],20,20),undefined)
 assert.throws(()=>parse({box:[0,0,'10',2]}))
})
test('多边形外接框按来源图尺寸缩放',()=>{
 const data={imageWidth:500,imageHeight:500,shapes:[{label:'版画',points:[[5,4],[50,2],[40,42]]}]}
 assert.deepEqual(parseRegions(JSON.stringify(data),1000,1500)[0].box,[10,6,100,126])
})
