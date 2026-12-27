import test from 'node:test'
import assert from 'node:assert/strict'
import {deskProgress} from '../static/desk-files.mjs'
import {rubyDownloads} from '../static/ruby.mjs'

function example(){
 const values=new Map(),messages=[],status={}
 const batch=['A','B'].map(key=>({key,saved:'原稿',rows:[
  {at:0,value:'同',checked:new Set()},
  {at:2,value:'𠮷野',checked:new Set([1])}
 ]}))
 const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)}
 const open=(book='demo')=>deskProgress({book,batch,storeKey:p=>p.key,status,notify:s=>messages.push(s),storage})
 return {values,messages,status,batch,storage,open}
}

test('保存记住字位、确认和旧文件版本，浏览其他页的暂存不移动书签',()=>{
 const {values,batch,open}=example()
 const progress=open()
 assert.equal(progress.read(),null)
 assert.equal(progress.persist(1,{row:batch[1].rows[1],char:1}),true)
 assert.equal(progress.persist(0),true)
 assert.deepEqual(JSON.parse(values.get('B')),{edits:[[0,'同',[]],[2,'𠮷野',[1]]],saved:'原稿'})
 assert.deepEqual(open().read(),{index:1,row:1,char:1})
 assert.equal(open('second').read(),null)
 batch[1].rows[1].value='𠮷'
 assert.equal(open().read().char,-1)
 batch[1].key='new-layout'
 assert.equal(open().read(),null)
})
test('拼接页回到源行，坏书签不阻塞打开',()=>{
 const {values,batch,open}=example()
 values.set('duidu/resume/1/demo','{')
 assert.equal(open().read(),null)
 open().persist(0,{row:{sourceRow:batch[0].rows[1]},char:0})
 assert.deepEqual(open().read(),{index:0,row:1,char:0})
})
test('存储不足明确区分草稿与位置失败，不触发下载',()=>{
 const {values,messages,storage,batch,open}=example()
 const position={row:batch[0].rows[0],char:0}
 const put=storage.setItem
 storage.setItem=()=>{throw Error()}
 assert.equal(open().persist(0,position),false)
 assert.equal(values.size,0)
 assert.match(messages.at(-1),/无法保存进度/)
 storage.setItem=(key,value)=>{if(key==='A')put(key,value);else throw Error()}
 assert.equal(open().persist(0,position),false)
 assert.equal(values.size,1)
 assert.match(messages.at(-1),/未能保存阅读位置/)
})
test('下载注音只用确认记录，底字改变时拦住过期 HTML',()=>{
 const page={name:'试读',id:'01',readings:[{base:'野'}]},rows=[{value:'野'}]
 const notices=[]
 const menu=marks=>rubyDownloads({page,rows,marks,notify:s=>notices.push(s)})
 assert.ok(menu([]).every(x=>x.disabled))
 const items=menu([{row:0,base:'光',start:0,end:1}])
 assert.deepEqual(items.map(x=>x.format),['HTML','JSON'])
 items[0].run()
 assert.match(notices[0],/复核/)
})
