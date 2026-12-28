import test from 'node:test'
import assert from 'node:assert/strict'
import {reading,plainText,joinWraps,cardBoxes} from '../static/ad-flow.mjs'
import {cardRecord} from '../static/ad-data.mjs'

test('horizontal reading keeps logical order and removes the headline from the body',()=>{
 const rows=[['title','最新式'],['title','榨油機器'],['ad','每小時可出潔白麪粉五'],['body','十磅至一百五十磅'],['caption','附圖'],['byline','茂成洋行'],['byline','謹啓']]
 const r=reading({},rows.map(([role,text])=>({role,text})))
 assert.equal(r.title,'最新式榨油機器')
 assert.equal(r.body,'每小時可出潔白麪粉五十磅至一百五十磅。\n\n附圖\n\n茂成洋行謹啓')
 assert.equal(plainText([{reading:r}]),r.title+'\n\n'+r.body)
})
test('preserve paragraphs, join embedded breaks and split English words',()=>{
 assert.equal(joinWraps('此機\r\n乃英國\n \n名廠\n製造'),'此機乃英國\n\n名廠製造')
 assert.equal(joinWraps('The new\nprint-\ning press'),'The new printing press')
 assert.equal(joinWraps('第1\n23號'),'第123號')
 assert.equal(reading({},[{text:'原稿'},{text:'　　另段'}]).body,'原稿\n\n另段')
})
test('keep user edits across recognition and retain automatic text',()=>{
 const r=reading({title:'自訂',transcript:'甲\n乙'},[{role:'title',text:'題字'},{text:'正文'}])
 assert.deepEqual(r,{title:'自訂',body:'甲\n乙',source:'edited',automatic:'正文'})
})
test('infer a prominent first title only when there is a smaller body',()=>{
 const row={box:[0,0,90,35],text:'新廣告'},line={box:[0,40,90,55],text:'原文'}
 assert.equal(reading({},[row,line]).title,'新廣告')
 assert.equal(reading({},[line]).body,'原文')
 assert.equal(reading({},[line,line]).title,'')
})
test('group boundaries and title-led columns yield cards in editor order',()=>{
 const column=(role,box)=>({kind:'column',role,box})
 assert.deepEqual(cardBoxes([column('title',[10,0,40,10]),column('ad',[20,10,40,60]),column('body',[10,10,20,60]),
  column('title',[0,0,10,10]),column('body',[0,10,10,60]),{kind:'group',box:[0,60,40,80]},
  {...column('body',[10,60,40,80]),parent:'g'}]),[[10,0,40,60],[0,0,10,60],[0,60,40,80]])
})
test('separate cards with different recognition sources do not steal one another’s rows',()=>{
 const rows=[{role:'body',text:'舊稿',box:[2,3,4,5]}]
 const card={box:[0,0,50,50],ocr:rows}
 const result=cardRecord(card,[{rows:[{text:'別卡',box:[55,10,75,50]}]}],[])
 assert.equal(result.reading.body,'舊稿')
})
