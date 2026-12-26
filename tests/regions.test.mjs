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

import {rotation,corners} from '../static/deskew.mjs'
test('斜排角度和六列校改可随标注往返，字位随图缩放',()=>{
 const rows=Array.from({length:6},(_,i)=>({text:'字',box:[10+i,20,24+i,34],cells:[[10+i,20,24+i,34]]}))
 const column={box:[0,0,200,200],kind:'column',role:'caption',turn:45,reviewed:true,outline:corners.bl,dir:'v',rows}
 const [a]=parseRegions(JSON.stringify(annotations([column],200,200,'case')),400,400)
 assert.equal(a.turn,45);assert.equal(a.role,'caption');assert(a.preserve&&a.reviewed)
 assert.equal(a.rows.length,6);assert.deepEqual(a.rows[5].cells,[[30,40,58,68]])
})
test('顺、逆斜排的字符中心逆变换回原始版面',()=>{
 for(const angle of [45,-45,27.5,90]){
  const {width,height,a,inverse}=rotation([100,50,420,190],angle)
  const [x,y]=inverse(width/2+30*Math.cos(a)-10*Math.sin(a),height/2+30*Math.sin(a)+10*Math.cos(a))
  assert(Math.abs(x-290)<1e-6&&Math.abs(y-130)<1e-6)
 }
})

import {trimDivider} from '../static/deskew.mjs'
test('斜排副本隔离边线外的角码，保留两侧都有正文的分栏',()=>{
 const w=150,h=300
 for(const both of [false,true]){
  const a=new Uint8ClampedArray(w*h*4).fill(255)
  function ink(x,y){a.fill(0,(y*w+x)*4,(y*w+x)*4+3)}
  for(let y=65;y<210;y++)ink(45,y)
  ink(12,122)
  for(let y=30;y<260;y+=20)for(let x=65;x<105;x++){ink(x,y);if(both)ink(x-64,y)}
  trimDivider(a,w,h)
  assert.equal(a[(122*w+12)*4],both?0:255)
  assert.equal(a[(110*w+80)*4],0)
 }
})
