import test from 'node:test'
import assert from 'node:assert/strict'
import {punctuate} from '../static/ad-punctuation.mjs'
import {sourceMap} from '../static/ad-prose.mjs'
import {figureSeeds} from '../static/ad-figures.mjs'
import {reading} from '../static/ad-flow.mjs'
const line=(text,role='body')=>({text,role,glyphs:[...text].map((ch,i)=>({ch,box:[10*i,0,10*i+10,10]}))})
test('insert punctuation without losing text, numeric ranges, or existing paragraphs',()=>{
 const text='此機乃英國名廠改良新式製造與別廠不同每小時可出潔白麵粉五十磅至一百五十磅為農家所用另有其他各種機器倘蒙賜顧即當奉上價目以供選購'
 const out=punctuate(text)
 assert.ok(out.includes('不同。每小時'))
 assert.ok(out.includes('五十磅至一百五十磅'))
 assert.ok(out.includes('\n\n另有'))
 assert.equal(out.replace(/[。？，\n]/g,''),text)
 assert.equal(punctuate('光顧者請認明牌記。\n\nNo. 4, 19.35'), '光顧者請認明牌記。\n\nNo. 4, 19.35')
 assert.equal(reading({transcript:text},[line(text)]).body,text)
})
test('punctuation and heading never take the next character’s source position',()=>{
 const rows=[line('標題','title'),line('甲𠀀乙丙丁')]
 const map=sourceMap('甲，𠀀乙。\n丙丁',rows)
 assert.deepEqual(map.map(m=>m?.box[0]),[0,undefined,10,20,undefined,undefined,30,40])
 assert.equal(sourceMap('標題',rows,true)[1].box[0],10)
 assert.equal(sourceMap('甲元乙丙丁',rows)[1].approx,true)
 assert.equal(sourceMap('甲乙丙丁',rows)[2].box[0],30)
 assert.equal(sourceMap('甲新𠀀乙丙丁',rows)[1],null)
 assert.equal(sourceMap('原稿',[{text:'原稿',box:[2,5,20,40]}])[1].approx,true)
})
test('estimate flags survive and unattested text is not given a spurious glyph',()=>{
 const row=line('原印')
 row.glyphs[0].estimated=true
 assert.equal(sourceMap('原印',[row])[0].approx,true)
 assert.equal(sourceMap('錯字',[row])[0],null)
})
test('textured print yields a seed independently of page templates, rules and solid blocks do not',()=>{
 const w=500,h=180,im=new Uint8ClampedArray(w*h*4).fill(255)
 for(let y=5;y<165;y++)for(let x=10;x<480;x++)if(y===5||y>15&&(x<140||x>280&&x<440&&x%2===0))im[(y*w+x)*4+1]=0
 const seeds=figureSeeds(im,w,h,1)
 assert.equal(seeds.length,1)
 assert.ok(seeds[0].x>280)
})

test('unique moved passages recover their own glyph boxes',()=>{
 const rows=[line('每大瓶兩元半上海西馬路中英大藥房啓')]
 const map=sourceMap('上海西馬路中英大藥房啓。每大瓶兩元半',rows)
 assert.equal(map.at(-1).box[0],50)
 assert.equal(map[0].box[0],60)
})
test('protected words, closing punctuation and previous breaks remain stable',()=>{
 const text='貨眞價實曾蒙客商許可茲特分設英界各處如蒙賜顧是幸'
 const out=punctuate(text)
 assert.ok(out.includes('許可'))
 assert.equal(punctuate(out),out)
})
