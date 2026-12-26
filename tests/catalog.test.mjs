import test from 'node:test'
import assert from 'node:assert/strict'
import {extract,validISBN,recommend,parseRecords} from '../static/catalog.mjs'

test('卷册、译者、作者与原作分开，出版和印刷分别著录',()=>{
 const text='书名：旧城\n原题名：Old City\n作者：甲\n译者：乙\n卷册：第 2 卷\n丛书：城市\n版次：2020年5月第1版 2023年6月第6次印刷\nISBN 978-7-5594-4754-8'
 const b={current:{},text,...extract(text)}
 assert.deepEqual(b.proposed,{题名:'旧城',原题名:'Old City',责任者:'甲',译者:'乙',卷册:'第 2 卷',丛书:'城市',出版时间:'2020-05',版次:'第1版',印刷时间:'2023-06',书号:'9787559447548'})
 assert.equal(recommend(b,'题名').action,'采纳')
 assert.equal(recommend(b,'书号').action,'采纳')
 assert.equal(recommend({...b,current:{题名:'城'}},'题名').action,'存疑')
})
test('书号校验、同页多号及未标明日期',()=>{
 assert.ok(validISBN('753052318X'))
 assert.ok(!validISBN('9787559447549'))
 const text='ISBN 9787559447548（全套）\nISBN 9787121443657\n© 1989'
 const b={current:{},text,...extract(text)}
 assert.equal(recommend(b,'书号').action,'存疑')
 assert.equal(b.proposed.出版时间,undefined)
})
test('外部书目不能指定核准结果或读取本机路径',()=>{
 const item={id:'a',title:'卷一',verified:['出版社'],proposed:{出版社:'甲'},proof:['file:///private']}
 const [b]=parseRecords([item])
 assert.deepEqual(b.proof,[])
 assert.equal(recommend(b,'出版社').action,'存疑')
 for(const sources of [['javascript:alert(1)'],['file:///private']])assert.throws(()=>parseRecords([{...item,sources}]))
 assert.throws(()=>parseRecords([item,item]))
 assert.throws(()=>parseRecords([{...item,id:'__proto__'}]))
})
test('CIP 出版项和版次不同保留两条线索',()=>{
 const b=extract('旧城 / 甲著. — 北京：示例出版社，2001.11\n2001年12月第1版')
 assert.equal(b.proposed.出版地,'北京')
 assert.deepEqual(b.conflicts.出版时间,['2001-11','2001-12'])
})
test('核验行定位跨页、跨行、书号及未命中',async()=>{
 const {locate}=await import('../static/catalog.mjs')
 const book={current:{},proposed:{书号:'9787559447548',出版社:'甲乙丙出版社',出版时间:'2020-05'},lines:[[{text:'甲乙丙',box:[5,2,35,15]},{text:'出版社',box:[3,17,40,29]}],[{text:'ISBN 978-7-5594-4754-8',box:[1,2,40,10]},{text:'2020年5月第1版',box:[6,27,120,40]}]]}
 assert.deepEqual(locate(book,'出版社'),{page:0,box:[3,2,40,29]})
 assert.equal(locate(book,'书号').page,1)
 assert.equal(locate(book,'出版时间').box[1],27)
 assert.equal(locate(book,'译者'),null)
})
