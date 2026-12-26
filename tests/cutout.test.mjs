import test from 'node:test'
import assert from 'node:assert/strict'
import {separate} from '../static/cutout.mjs'
import {paperLayout} from '../static/paper-layout.mjs'

test('贴纸外纸透明，断线内白底保留，纯墨模式保留半色调',()=>{
 const w=25,im=new Uint8ClampedArray(w*w*4).fill(255)
 const at=(x,y)=>4*(y*w+x)
 for(let i=4;i<=20;i++)for(const k of [at(i,4),at(i,20),at(4,i),at(20,i)])im.fill(0,k,k+3)
 im.fill(255,at(12,4),at(14,4))
 im.fill(128,at(12,12),at(12,12)+3)
 const ink=im.slice()
 separate(im,w,w)
 assert.equal(im[3],0)
 assert.equal(im[at(5,11)+3],255)
 assert.equal(im[at(4,11)+3],255)
 assert.equal(im[at(3,11)+3],0)
 separate(ink,w,w,true)
 assert.equal(ink[at(5,11)+3],0)
 assert.equal(ink[at(12,12)+3],127)
 assert.equal(ink[at(4,11)+3],255)
})
test('申报药瓶为各自独立的轮廓，避开左右邻栏',()=>{
 const bottles=paperLayout('sh11',2382,3700).filter(a=>a.label.endsWith('瓶'))
 assert.deepEqual(bottles.map(a=>a.box),[[89,1970,376,2363],[1204,1971,1491,2367]])
 assert(bottles.every(a=>a.outline.length>20&&a.outline.flat().every(v=>v>=0&&v<=1)))
})

import {pointCut} from '../static/point-cut.mjs'
test('仅用原图和点击位置分离两幅插图，保留内部纸色，排除邻栏',()=>{
 const w=400,h=250,im=new Uint8ClampedArray(w*h*4).fill(255)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const d=Math.hypot(x-100,y-120)
  if((d<60&&d>52)||(x>200&&x<335&&y>80&&y<190)||x===180){
   const k=4*(y*w+x);im.fill(0,k,k+3)
  }
 }
 const a=pointCut(im,w,h,100,120),b=pointCut(im,w,h,260,130)
 assert.deepEqual([a.x,a.y,a.width,a.height],[41,61,119,119])
 assert.deepEqual([b.x,b.y,b.width,b.height],[201,81,134,109])
 assert.equal(a.data[3],0)
 assert.equal(a.data[(59*a.width+59)*4+3],255)
 assert.equal(a.data[(59*a.width+59)*4],255)
 assert.equal(pointCut(im,w,h,399,0),null)
})
