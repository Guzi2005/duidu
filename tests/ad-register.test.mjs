import test from 'node:test'
import assert from 'node:assert/strict'
import {registerRows,verifiedIndex} from '../static/ad-register.mjs'
import {sourceMap} from '../static/ad-prose.mjs'
test('register only single cells, translate tile coordinates, preserve prior and text',()=>{
 const scan={width:40,height:40,data:new Uint8Array(1600).fill(255)}
 for(let y=10;y<30;y++)for(let x=11;x<31;x++)if(x<14||y<13||y>=27||x>=28)scan.data[y*40+x]=0
 const card=[50,80,90,120],glyph={ch:'口',box:[56,86,82,112],estimated:true}
 const rows=[{text:'口',glyphs:[structuredClone(glyph)]}]
 assert.equal(registerRows(scan,[...rows,...rows],card),0)
 assert.equal(registerRows(scan,rows,card),1)
 assert.deepEqual(rows[0].glyphs[0].priorBox,glyph.box)
 assert.deepEqual(sourceMap('口',rows)[0].box,[60,89,82,111])
 assert.equal(sourceMap('日',rows)[0],null)
 assert.equal(registerRows(scan,rows,card),0)
 scan.data.fill(255)
 rows[0].glyphs=[glyph]
 assert.equal(registerRows(scan,rows,card),0)
 assert.equal(registerRows(scan,rows,card,verifiedIndex([{ch:'口',box:[57,87,82,112]}])),1)
 assert.equal(rows[0].glyphs[0].registration,'verified')
})
test('shared physical boxes cannot establish individual positions',()=>{
 const rows=[{text:'上海',glyphs:[{box:[1,2,3,4]},{box:[1,2,3,4]}]}]
 assert.ok(sourceMap('上海',rows).every(m=>m.approx))
})
