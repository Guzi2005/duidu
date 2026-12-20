import test from 'node:test'
import assert from 'node:assert/strict'
import {horizontal} from '../static/regions.mjs'

function line(text){
 const bbox=(x0,x1,y0=2,y1=22)=>({x0,x1,y0,y1})
 const symbol=(text,bbox)=>({text,bbox,confidence:94})
 return {text,bbox:bbox(1,63),words:[
  {symbols:[symbol('I',bbox(1,5)),symbol(':',bbox(7,9,8,20))]},
  {symbols:[symbol('W',bbox(16,39)),symbol('O',bbox(43,63))]}
 ]}
}
test('英文空格与标点保留比例字框，栏目偏移只应用一次',()=>{
 const r=horizontal(line('I:  WO\n'),b=>[b.x0+100,b.y0+30,b.x1+100,b.y1+30])
 assert.equal(r.text,'I: WO')
 assert.deepEqual(r.cells,[[101,32,105,52],[107,38,109,50],[109,32,116,52],[116,32,139,52],[143,32,163,52]])
 assert.deepEqual(r.heat,[0,0,0,0,0])
})
test('文字与引擎字框不符时避免错配',()=>{
 assert.equal(horizontal(line('I: WORD')).cells,undefined)
})
test('汉字间的引擎空格不占据字框',()=>{
 const l=line('乡 遇 蕲 春')
 l.words.flatMap(w=>w.symbols).forEach((s,i)=>s.text='乡遇蕲春'[i])
 const r=horizontal(l)
 assert.equal(r.text,'乡遇蕲春')
 assert.equal(r.cells.length,4)
})
