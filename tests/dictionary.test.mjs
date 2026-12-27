import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {wordbook,searchWiki,mergeEvents,parseWordbook,wordHits} from '../static/dictionary.mjs'
import {matchLines,attachReadings} from '../static/ndl.mjs'

const rows=JSON.parse(readFileSync(new URL('../static/wiki-terms.json',import.meta.url))).rows
const event=(line,action='确认',seen='着物',page='a')=>({uid:page+line+action,action,form:'着物',seen,page,line,offset:3,label:'书',time:line,context:'',authority:'Wikidata:Q483444'})
test('规范词条按日本语异名、本地编号检索，作品主题不当作同义词',()=>{
 assert.equal(searchWiki(rows,'ねじ梅')[0].id,'asset/WW-PAT-NEJIUME')
 assert.equal(searchWiki(rows,'着物')[0].name,'和服')
 assert.equal(searchWiki(rows,'WW-PAT-PLUM')[0].name,'梅纹')
 assert.ok(!searchWiki(rows,'floral patterns').some(r=>r.name==='捻梅'))
 assert.equal(new Set(rows.map(t=>t.id)).size,rows.length)
 assert.ok(rows.every(t=>t.href.startsWith('#/')))
})
test('只累计不同位置，三处后等人审定，驳回可退回临时',()=>{
 const log=[event(0),event(0),event(1,'跳过'),event(2,'审定')]
 const get=()=>wordbook(log).get('着物')
 assert.equal(get().uses.size,1)
 assert.equal(get().state,'临时')
 log.push(event(1,'订正','看物'),event(1,'确认','着物','b'))
 assert.equal(get().state,'待审定')
 log.push(event(4,'审定'))
 assert.equal(get().state,'已审定')
 assert.deepEqual(wordHits([{value:'𠮷野の看物と着物'}],[get()]).map(h=>[h.seen,h.offset]),[['看物',4],['着物',7]])
 log.push(event(1,'驳回'))
 assert.equal(get().state,'临时')
 assert.equal(get().errors.size,0)
 log.push(event(5,'移除'))
 assert.equal(get(),undefined)
})
test('词典合并幂等并拒绝畸形内容',()=>{
 const data=[event(0),event(1)]
 assert.deepEqual(mergeEvents(data,parseWordbook(JSON.stringify(data))),data)
 assert.throws(()=>parseWordbook('[{"form":"着物"}]'))
 assert.throws(()=>parseWordbook(JSON.stringify([{...event(0),seen:123}])))
})
test('复读限于双向单行匹配，跳过拆行、错向、旁注，保留编辑',()=>{
 const r={box:[0,0,50,800],variants:{OvisOCR3:'總'},value:'総',evidenceText:'総'}
 const main={box:[3,6,52,804],text:'總'}
 const ruby={box:[53,2,76,804],text:'そう'}
 const part={box:[2,1,52,386],text:'一'}
 const side={box:[5,2,806,52],text:'二'}
 assert.equal(matchLines([r],[part,side,ruby]).length,0)
 assert.equal(matchLines([r,r],[main]).length,0)
 assert.equal(matchLines([r],[main,main]).length,0)
 assert.equal(attachReadings({rows:[r]},[main,ruby]),1)
 assert.equal(r.variants['NDLOCR-Lite'],'總')
 assert.equal(r.value,'総')
 assert.equal(r.evidenceText,undefined)
})
