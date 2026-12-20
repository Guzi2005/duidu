import test from 'node:test'
import assert from 'node:assert/strict'
import {paperLayout} from '../static/paper-layout.mjs'
import {maskKey} from '../static/ocr-mask.mjs'

test('画册沿图缩进，轮廓变化使识别缓存失效',()=>{
 const cols=paperLayout('xplor',1976,2550).filter(a=>a.kind==='column')
 assert.equal(cols.length,2)
 const c=cols[1]
 assert.ok(c.outline.some(([x,y])=>y>.8&&x>.45&&x<.6))
 assert.notEqual(maskKey(c,[],'eng'),maskKey({...c,outline:null},[],'eng'))
})
test('头版横竖混排与图片保护，示例不预填 OCR 结果',()=>{
 const items=paperLayout('people',3431,4900)
 assert.equal(items.filter(i=>i.kind==='image').length,2)
 assert.deepEqual(new Set(items.map(i=>i.dir)),new Set(['h','v']))
 assert.ok(items.every(({rows,box:[x,y,r,b]})=>!rows.length&&x>=0&&y>=0&&r<=3431&&b<=4900&&r>x&&b>y))
 assert.deepEqual(paperLayout(undefined,3431,4900),[])
})
