import test from 'node:test'
import assert from 'node:assert/strict'
import {protectedRects,ruleRects,maskKey} from '../static/ocr-mask.mjs'

test('插图、题头、分隔线和原图整块保护，装饰框只保护四边',()=>{
 const kinds=['image','heading','rule','keep']
 const regions=kinds.map((kind,i)=>({kind,box:[i*10,0,i*10+8,10]}))
 const rects=protectedRects([...regions,{kind:'column',box:[0,0,300,300]},{kind:'frame',box:[50,50,150,150]}])
 assert.deepEqual(rects.slice(0,4),regions.map(r=>r.box))
 assert.deepEqual(rects.slice(4),[[50,50,150,56],[50,144,150,150],[50,56,56,144],[144,56,150,144]])
})

test('识别栏内横竖细线，跳过短笔画和实心块',()=>{
 const w=240,p=new Uint8ClampedArray(w*w*4).fill(255)
 const ink=(x,y,r,b)=>{for(let j=y;j<b;j++)for(let i=x;i<r;i++)p[4*(j*w+i)+1]=0}
 ink(12,16,203,18);ink(20,5,21,227);ink(30,40,180,90);ink(60,145,115,146)
 assert.deepEqual(ruleRects(p,w,w),[[12,15,203,19],[19,5,22,227]])
})

test('只在字库、方向、栏框和相交的保护区变化时重算',()=>{
 const c={box:[0,0,100,100],dir:'v'},key=maskKey(c,[],'chi_tra')
 assert.equal(maskKey(c,[[100,0,105,90]],'chi_tra'),key)
 assert.notEqual(maskKey(c,[[99,0,105,90]],'chi_tra'),key)
 assert.notEqual(maskKey(c,[],'eng'),key)
 assert.notEqual(maskKey({...c,dir:'h'},[],'chi_tra'),key)
 assert.notEqual(maskKey({...c,box:[5,5,90,90]},[],'chi_tra'),key)
})
