import test from 'node:test'
import assert from 'node:assert/strict'
import {comparison,compareBox} from '../static/pair-align.mjs'
import {reviewHTML} from '../static/pair-review.mjs'
import {sh11Review} from '../static/sh11-review.mjs'

const region={box:[10,5,100,45],dir:'h',label:'测试'}
const row=text=>({...region,text})
test('插漏、繁简及占位符不自动通过，异体保留',()=>{
 const {cells}=compareBox(region,[row('𠀀銀行上□')],['𠀀银 行海上□'])
 assert.deepEqual(cells.map(c=>[c.a,c.b,c.same]),[
 ['𠀀','𠀀',true],['銀','银',false],['行','行',true],['','海',false],['上','上',true],['□','□',false]])
 assert.equal(cells[3].estimated,true)
})
test('横排右起只反转本机字序，浏览器保留原字位',()=>{
 const cells=[[70,0,90,20],[30,0,60,20]]
 const r=compareBox({...region,rtl:true},[{...row('明日'),cells}],['日明'])
 assert(r.cells.every(c=>c.same))
 assert.deepEqual(r.cells.map(c=>c.box),cells)
})
test('单侧空读和双侧空读都进入核验，空列不串到下一列',()=>{
 const a=compareBox(region,[],['文字'])
 assert.equal(a.cells.length,2);assert(a.cells.every(c=>!c.same))
 const b=compareBox(region,[],[])
 assert.equal(b.cells[0].same,false)
 assert.throws(()=>comparison([region],[],[]))
})
test('申报复核分区覆盖报眉、斜排、药标和插画字样，只带几何信息',()=>{
 const r=sh11Review()
 assert.equal(r.length,105)
 for(const a of r){
  const [x,y,u,v]=a.box
  assert(x>=0&&y>=0&&u<=2382&&v<=3700&&x<u&&y<v)
  assert(!a.transcript&&!a.rows.length)
  if(a.cuts)assert(a.cuts.every((n,i)=>n>(a.cuts[i-1]??x)&&n<u))
 }
 assert(r.some(a=>a.turn===45&&a.role==='caption'))
 assert(r.some(a=>a.label.includes('罐身')))
})
test('离线核对稿将 OCR 内容作为文本保存',()=>{
 const html=reviewHTML('</script><b>','',[])
 assert(!html.includes('</script><b>'))
})
test('复核层保留空缺、待核和估位，不覆盖原始双稿',()=>{
 const original=[{cells:[{a:'甲',b:'甲',same:true},{a:'乙',b:''}]}]
 const html=reviewHTML('报','',original,{0:null,1:''},{0:'</script><b>'},{0:[1,2,3,4]})
 assert(!html.includes('</script><b>'))
 assert(html.includes('"verified":{"0":null,"1":""}'))
 assert(html.includes('"positions":{"0":[1,2,3,4]}'))
 assert.equal(original[0].cells[0].a,'甲')
})
import {withSymbolScores} from '../static/regions.mjs'
test('双读保留逐字分数，忽略空白并按右起字序反转',()=>{
 const words=[{symbols:[{text:'甲',confidence:0},{text:'𠀀',confidence:65}]}]
 const r=withSymbolScores(row('𠀀 甲'),words,true)
 assert.deepEqual(r.scores,[65,null,0])
 const {cells}=compareBox(region,[r],['𠀀甲'])
 assert.deepEqual(cells.map(c=>c.browserScore),[65,0])
 assert.equal(withSymbolScores(row('甲乙'),words).scores,undefined)
 assert.equal(withSymbolScores(row('甲'),[]).scores,undefined)
})
import {bothLow} from '../static/pair-align.mjs'
test('两边都有有效低分才存疑，零分有效，65 分、缺分及单边低分均不触发',()=>{
 for(const [a,b,expected] of [[0,0,true],[64,64.999,true],[65,5,false],[4,65,false],[undefined,2,false],[1,null,false],[-1,2,false]]){
  assert.equal(bothLow({browserScore:a,localScore:b}),expected)
 }
})
test('本机分数跟随右起文字反转，缺字不借用邻字的分数',()=>{
 const out=compareBox({...region,rtl:true},[{...row('甲丙'),scores:[98,0]}],[{text:'丙乙甲',scores:[0,40,90]}])
 assert.deepEqual(out.cells.map(c=>[c.a,c.b,c.browserScore,c.localScore,bothLow(c)]),[
  ['甲','甲',98,90,false],['','乙',undefined,40,false],['丙','丙',0,0,true]])
 const old=compareBox(region,[row('甲')],['甲'])
 assert.equal(old.cells[0].localScore,undefined)
 assert.equal(compareBox(region,[row('甲')],[{text:'甲',scores:[12,43]}]).cells[0].localScore,undefined)
})
