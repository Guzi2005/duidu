import test from 'node:test'
import assert from 'node:assert/strict'
import {verticalSign,cropOverrides,loadCrops} from '../static/vertical-print.mjs'
import {wordbook} from '../static/dictionary.mjs'
import {japaneseMark} from '../static/japanese.mjs'
const render=c=>verticalSign(japaneseMark(c),[10,50,65,105],60,'#111','serif')
test('竖排句读、引号和括号的显示不依赖字体竖排替换表',()=>{
 for(const [a,b] of [['︒','。'],['︑','、'],['﹁','「'],['﹂','」'],['︵','('],['︙','…']]){
  assert.equal(render(a),render(b))
  assert.ok(render(a))
 }
 assert.notEqual(render('「'),render('」'))
 assert.match(render('。'),/cx="0.29" cy="-0.29"/)
 assert.match(render('('),/rotate\(90\)/)
 assert.equal(render('々'),'')
})
test('框选保存在源字序号，插入字符不挤占相邻字框',()=>{
 const row={text:'𠮷野'}
 const auto=[[1,2,3,4],[2,3,4,5],[3,4,5,6]]
 const crop=[3,3,5,5]
 globalThis.localStorage={getItem:()=>JSON.stringify({1:crop,2:crop,0:[7,7,2,2]})}
 try{loadCrops(row,'test')}finally{delete globalThis.localStorage}
 assert.deepEqual(row.jpCrops,{1:crop})
 assert.deepEqual(cropOverrides(row,auto,[0,-1,1]),[auto[0],auto[1],crop])
})
test('书内专业词摘录不占人工确认次数',()=>{
 const log=[0,1,2,3].map(line=>({action:'摘录',form:'同色調',seen:'同色調',line,offset:0,page:'p',authority:''}))
 const term=wordbook(log).get('同色調')
 assert.equal(term.sources.size,4);assert.equal(term.uses.size,0)
 assert.equal(term.state,'临时')
})
