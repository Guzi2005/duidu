import test from 'node:test'
import assert from 'node:assert/strict'
import {areas,heal,ringGuard} from '../static/restore.mjs'
import {containsCentre,combine} from '../static/selection.mjs'
import {annotations,parseRegions} from '../static/regions.mjs'
import {maskKey,protectedRects} from '../static/ocr-mask.mjs'
import {paperLayout} from '../static/paper-layout.mjs'
import clip from 'polygon-clipping'

const a={kind:'image',box:[0,0,100,100],polygons:[[[[0,0],[1,0],[1,1],[0,1]],[[.25,.25],[.25,.75],[.75,.75],[.75,.25]]]]}
test('同外框异轮廓会使 OCR 缓存失效，图像孔洞、投影与标注往返保留',()=>{
 const rects=protectedRects([a]),col={kind:'column',box:a.box,dir:'v'}
 assert.notEqual(maskKey(col,rects,'chi_tra'),maskKey(col,[a.box],'chi_tra'))
 const [back]=parseRegions(JSON.stringify(annotations([a],100,100,'sample')),100,100)
 assert.deepEqual(back.polygons,a.polygons)
 assert.equal(containsCentre(back,[40,40,60,60]),false)
 assert.equal(containsCentre(back,[5,5,10,10]),true)
 const result=areas({regions:[back]},(x,y)=>[x+10,y+20])
 assert.match(result.exclude[0],/^M10,20.*ZM35,45/)
 const part=combine(clip,back,[[0,0],[50,0],[50,100],[0,100]],'intersect')
 assert.equal(containsCentre(part,[32,40,42,60]),false)
 assert.equal(containsCentre(part,[12,40,22,60]),true)
})
test('深色、浅色、彩色笔画修补不越过保护边界，不漂白纸底',()=>{
 const w=90,h=60
 for(const [tone,bg,fg] of [['dark',[205,199,173],[20,20,20]],['light',[18,20,38],[250,245,241]],['color',[200,200,200],[210,25,10]]]){
  const d=new Uint8ClampedArray(w*h*4).fill(255),mask=d.slice()
  for(let i=0;i<w*h;i++){
   d.set(i%w>=40&&i%w<=46?fg:bg,i*4)
   if(i%w===45)mask[i*4+3]=0
  }
  heal(d,w,h,mask,{tone,grow:2})
  for(let i=0;i<w*h;i++)assert.deepEqual([...d.slice(i*4,i*4+3)],i%w===45?fg:bg)
 }
})
test('连续环线与不相连的短笔画分开保护',()=>{
 const w=80,d=new Uint8Array(w*w*4).fill(255)
 for(let i=0;i<w;i++)d.set([200,0,0],(w*i+i)*4)
 d.set([200,0,0],32*4)
 const guard=ringGuard(d,w,w,'color',40)
 assert.equal(guard[32],2);assert.equal(guard[81],3)
})
test('申报广告版保留斜排图注，正文绕开包装，原始样张不包含预填文字',()=>{
 const set=paperLayout('sh11',740,1150)
 assert(set.every(r=>!r.rows.length))
 const ad=set.find(r=>r.label.includes('绕图'))
 assert(!containsCentre(ad,[556,700,590,740]))
 assert(containsCentre(ad,[556,824,590,860]))
 assert(set.some(a=>a.kind==='column'&&a.role==='caption'&&a.turn===45&&a.preserve&&a.outline))
})

import {artInk} from '../static/art-ink.mjs'
test('镂空反白时去掉外纸，空心补笔只闭合短间隔',()=>{
 const w=44,h=44,im=new Uint8ClampedArray(w*h*4).fill(255)
 const at=(x,y)=>(y*w+x)*4
 for(let y=6;y<=36;y++)for(let x=6;x<=36;x++)if(x===6||x===9||x===36||y===6||y===36)im.fill(0,at(x,y),at(x,y)+3)
 const disc=im.slice(),hollow=im.slice()
 artInk(disc,w,h,'disc');artInk(hollow,w,h,'hollow')
 assert.equal(disc[at(0,0)],255)
 assert.equal(disc[at(20,20)],0)
 assert.equal(hollow[at(8,20)],0)
 assert.equal(hollow[at(20,20)],255)
})
test('题字保留、每栏字体与校字结果可导出导入，保护掩膜覆盖转录栏',()=>{
 const a={kind:'column',box:[10,20,80,40],preserve:true,rtl:true,art:'disc',regionFont:'long-cang',transcript:'大補',rows:[{cells:[[50,20,80,40],[10,20,50,40]]}]}
 const [b]=parseRegions(JSON.stringify(annotations([a],100,100,'sample')),100,100)
 for(const k of ['preserve','art','regionFont','rtl','transcript'])assert.equal(b[k],a[k])
 assert.equal(b.rows[0].text,a.transcript)
 assert.deepEqual(b.rows[0].cells,a.rows[0].cells)
 assert.deepEqual(protectedRects([b]),[a.box])
 assert.equal(areas({regions:[b]}).exclude.length,1)
})
test('重建重复网纹时保留受保护的原图与图案相位',()=>{
 const w=144,h=96,src=new Uint8ClampedArray(w*h*4).fill(255),allowed=src.slice()
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=4*(w*y+x)
  src.fill((x%7<3)!==(y%5<2)?211:231,k,k+3)
  if(x<8)allowed[k+3]=0
 }
 const run=texture=>{
  const d=src.slice()
  let error=0
  for(let y=33;y<65;y++)for(let x=56;x<72;x++)d.fill(0,4*(w*y+x),4*(w*y+x)+3)
  heal(d,w,h,allowed,{texture})
  for(let i=0;i<d.length;i+=4){
   if(!allowed[i+3])assert.equal(d[i],src[i])
   error+=Math.abs(d[i]-src[i])
  }
  return error
 }
 const base=run(false)
 assert(base>0)
 assert(run(true)<base*.25)
})
