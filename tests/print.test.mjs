import test from 'node:test'
import assert from 'node:assert/strict'
import {words,spacing,lineSizes,printLine} from '../static/typeset.mjs'
import clip from 'polygon-clipping'
import {combine,validShape} from '../static/selection.mjs'
import {parseRegions,annotations} from '../static/regions.mjs'
import {printFonts} from '../static/print-fonts.mjs'

test('保留西文引号、连字符、小数与俄文标点',()=>{
 const s=spacing("They ’ ve paid 3 . 14 , « Москва » !")
 assert.equal(s,"They’ve paid 3.14, «Москва»!")
 assert.deepEqual(words("l’école, Санкт-Петербург! 4:30").map(r=>r.text),["l’école,","Санкт-Петербург!","4:30"])
 assert.equal(spacing('原文 。'),'原文 。')
})
test('单字框异常不影响相邻行字号和标点基线',()=>{
 const rows=[35,27,34,36].map((h,i)=>({value:'fish, now!',box:[0,i*44,180,i*44+h]}))
 const sizes=lineSizes(rows,()=>true)
 assert.equal(new Set(sizes.values()).size,1)
 const ctx={measureText:t=>({width:t.length*50,actualBoundingBoxAscent:70,actualBoundingBoxDescent:20})}
 const runs=printLine(ctx,'serif',rows[0],[],sizes.get(rows[0]))
 assert.equal(runs.length,2)
 assert.equal(runs[0].size,runs[1].size)
 assert.equal(runs[0].y,runs[1].y)
 assert.ok(runs[1].x>=runs[0].x+runs[0].width)
 assert.equal(new Set(printFonts.map(f=>f.font[0])).size,printFonts.length)
})
test('叠加、减去和不相连的选区在导出导入后保留',()=>{
 const box=(x,y,w)=>[[x,y],[x+w,y],[x+w,y+w],[x,y+w]]
 let a=combine(clip,null,box(10,10,50),'new')
 a=combine(clip,a,box(40,30,40),'add')
 a=combine(clip,a,box(20,20,10),'subtract')
 a=combine(clip,a,box(92,92,5),'add')
 assert.ok(validShape(a.polygons))
 assert.equal(a.polygons.length,2)
 assert.equal(a.polygons[0].length,2)
 assert.deepEqual(a.box,[10,10,97,97])
 const json=annotations([{kind:'column',dir:'h',...a}],100,100,'sample')
 assert.deepEqual(parseRegions(JSON.stringify(json),200,200)[0].polygons,a.polygons)
 assert.throws(()=>combine(clip,a,box(0,0,100),'subtract'))
})
