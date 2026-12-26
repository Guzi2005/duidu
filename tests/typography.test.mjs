import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {scriptOf,printFonts,regionalFonts} from '../static/print-fonts.mjs'
import {align,profile,advances} from '../static/strip-match.mjs'
import {printLine,lineSizes} from '../static/typeset.mjs'
test('繁体语境、假名与中西文分开',()=>{
 assert.equal(scriptOf('大補氣血'),'tc')
 assert.equal(scriptOf('美最時洋行'),'tc')
 assert.equal(scriptOf('中央日報'),'tc')
 assert.equal(scriptOf('明德','chi_tra'),'tc')
 assert.equal(scriptOf('中华人民共和国'),'sc')
 assert.equal(scriptOf('學び','chi_tra'),'jp')
 assert.equal(scriptOf('Old Style'),'en')
})
test('台港字重和西文正斜体有独立字族、许可和字库',()=>{
 const all=[...regionalFonts,...printFonts]
 for(const i of [0,2])assert.equal(new Set(all.map(f=>f.font[i])).size,all.length)
 for(const {pkg,weight} of all){
  const dir='node_modules/@fontsource/'+pkg+'/'
  assert(fs.existsSync(dir+'LICENSE'))
  assert(fs.existsSync(dir+(weight==='italic'?'400-italic':weight)+'.css'))
 }
})
test('全大写按大写字高取基线，AV 字偶保留字距',()=>{
 const ctx={measureText:t=>({width:t==='AV'?119:t.length*65,actualBoundingBoxAscent:70,actualBoundingBoxDescent:t==='Hg'?20:0})}
 const [line]=printLine(ctx,'serif',{value:'AV',box:[0,0,119,70]},[],70)
 assert.equal(line.size,100)
 assert.equal(line.y,70)
 assert.equal(advances(ctx,['A','V'])[1].kern,-11)
 const rows=[{value:'AV',box:[0,0,119,70]},{value:'Avg',box:[0,70,119,151]}]
 assert.deepEqual([...lineSizes(rows,()=>true).values()],[70,81])
})
test('整行匹配对轻微间距变化宽容，仍区分不同笔画',()=>{
 const raster=dx=>{
  const im=new Uint8ClampedArray(120*60*4).fill(255)
  for(let i=0;i<7200;i++){
   const x=i%120,y=i/120|0
   if(y>=10&&y<50&&(x>=12&&x<20||x>=41+dx&&x<52+dx||x>=97&&x<108||y<15&&x>40&&x<108))im.fill(0,i*4,i*4+3)
  }
  return profile(im,120,60,3)
 }
 const a=raster(0)
 assert.equal(align(a,a),1)
 assert(align(a,raster(2))>align(a,raster(22)))
 assert.equal(profile(new Uint8Array(640),16,10,4),null)
})
