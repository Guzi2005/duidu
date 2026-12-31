import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {japaneseAlternates,japaneseForms,jpReviewTargets,jpRank,jpTensor,japaneseGrid,japanesePrintCells,japaneseGap,japaneseMark,isJapaneseMark,japaneseMarkChoices,glyphSignature,glyphIndex,nearestGlyphs,penPunctuation} from '../static/japanese.mjs'

test('参考写法双向可查，保留底稿和字位',()=>{
 const rows=[{text:'吉実際、用いて',value:'\u{20bb7}實際、用ゐて'}]
 const copy=structuredClone(rows)
 for(const [a,b] of [['実','實'],['総','總'],['吉','\u{20bb7}'],['い','ゐ'],['え','ゑ'],['エ','ヱ'],['イ','ヰ']]){
  assert.deepEqual(japaneseAlternates(a),[b])
  assert.deepEqual(japaneseAlternates(b),[a])
 }
 assert.deepEqual(japaneseAlternates('之'),[])
 assert.deepEqual(jpReviewTargets(rows).map(t=>t.at),[0,1,2,3,4,5])
 assert.deepEqual(rows,copy)
})

test('变体假名的来源汉字、多种读法和补充平面字位',()=>{
 const wi=japaneseForms('ゐ')
 assert.deepEqual(wi.map(x=>x.source),Array.from('井井居爲遺'))
 assert.equal(wi[0].glyph,'\u{1b10d}')
 assert.equal(japaneseForms('ゑ').length,4)
 assert.deepEqual(japaneseAlternates('\u{1b11e}'),['ん','む','も'])
 const all=new Set()
 for(const c of 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわゐゑをん')
  for(const form of japaneseForms(c))all.add(form.glyph)
 assert.equal(all.size,285)
})

test('模型字表包含截图原字及历史假名',()=>{
 const load=name=>JSON.parse(readFileSync(new URL('../static/japanese/'+name+'.json',import.meta.url)))
 const h=load('hand'),k=load('kana49')
 assert.equal(h.length,6541);assert.equal(h.at(-1),'REJECT')
 for(const c of '實実ゐゑヰヱ')assert.ok(h.includes(c),c)
 assert.equal(k.length,49)
 for(const c of 'ゐゑゝ')assert.ok(k.includes(c))
})

test('模型拒识与相近候选都标为待核，不把拒识标签写入候选',()=>{
 const labels=['寶','實','REJECT']
 assert.equal(jpRank([1,6,2],labels).guesses[0].glyph,'實')
 assert.equal(jpRank([0,0,0],labels).reject,true)
 const result=jpRank([0,1,3],labels)
 assert.equal(result.reject,true)
 assert.deepEqual(result.guesses.map(g=>g.glyph),['實','寶'])
})

function paper(w,h,boxes=[]){
 const data=new Uint8Array(w*h).fill(230)
 for(const [l,t,r,b] of boxes)for(let y=t;y<b;y++)data.fill(30,y*w+l,y*w+r)
 return {data,w,h}
}

test('滤除空白页，单字墨迹归一后保持两种输入尺寸',()=>{
 const blank=paper(60,60)
 assert.equal(jpTensor(blank),null)
 assert.deepEqual(japaneseGrid(blank),[])
 const thin=paper(90,90,[[10,3,12,48]])
 assert.equal(jpTensor(thin).length,4096)
 assert.equal(jpTensor(thin,true).length,784)
})

test('分开横行，合并同一假名的分离笔画，竖排从右列开始',()=>{
 const boxes=[[4,2,7,24],[14,4,18,23],[34,3,55,24],[7,40,24,60],[36,40,54,60]]
 const raster=paper(70,70,boxes)
 assert.deepEqual(japaneseGrid(raster),[[[4,2,18,24],boxes[2]],[boxes[3],boxes[4]]])
 const vertical=paper(70,70,[[4,2,20,24],...boxes.slice(2)])
 assert.deepEqual(japaneseGrid(vertical,true),[[boxes[2],boxes[4]],[[4,2,20,24],boxes[3]]])
})

test('活字以墨迹和间距交叉检查，保留独立的漏字字框',()=>{
 const boxes=Array.from({length:7},(_,i)=>[2,16*i+2,14,16*i+14])
 const cells=japanesePrintCells(paper(16,112,boxes),true,6)
 assert.equal(cells.length,7)
 assert.deepEqual(cells[4],[0,65,16,79])
 assert.equal(japanesePrintCells(paper(16,112,boxes.slice(0,4)),true,6),undefined)
})
test('漏字只在相邻字可定位时补读，歧义时保留原稿',()=>{
 const candidates=s=>Array.from(s,glyph=>({guesses:[{glyph,score:.93}]}))
 const choices=candidates('切紙を用ゐて下さい')
 assert.deepEqual(japaneseGap('切紙を用て下さい',choices),{k:4,glyph:'ゐ',text:'切紙を用ゐて下さい'})
 choices[4].reject=true
 assert.equal(japaneseGap('切紙を用て下さい',choices).text,'切紙を用□て下さい')
 assert.equal(japaneseGap('あああああ',candidates('ああああああ')),undefined)
 assert.equal(japaneseGap('示例',candidates('見本稿')),undefined)
})

test('竖排字形、全角和半角标点可逐字选择，不改底字',()=>{
 for(const [a,b] of [['﹁','「'],['﹂','」'],['︒','。'],['︑','、'],['︙','…'],['︕','！'],['︖','？'],['︵','（'],['︶','）']]){
  assert.equal(japaneseMark(a),b)
  assert.equal(isJapaneseMark(a),true)
  assert.ok(japaneseMarkChoices(b).includes(a))
 }
 assert.ok(japaneseMarkChoices('!').includes('！'))
 assert.ok(japaneseMarkChoices('，').includes(','))
 assert.equal(isJapaneseMark('□'),false)
 assert.deepEqual(japaneseAlternates('實'),['実'])
})
test('手写标点保留分笔信息，小点和方向有助于区分叹号与竖线',()=>{
 assert.equal(penPunctuation([[[50,40],[53,310]],[[51,370],[54,380]]])[0],'！')
 assert.equal(penPunctuation([[[80,30],[80,510]]],true)[0],'ー')
 assert.equal(penPunctuation([[[80,30],[80,510]]])[0],'｜')
 assert.equal(penPunctuation([[[50,30]],[[48,200]],[[52,370]]],true)[0],'…')
 assert.equal(penPunctuation([[[50,10],[100,60],[50,110],[0,60],[50,10]]])[0],'。')
})
test('日本汉字索引覆盖四个水准，补充平面与兼容汉字独立',()=>{
 const {info}=glyphIndex(readFileSync(new URL('../static/japanese/kanji.dat',import.meta.url)))
 const chars=new Set(info.map(g=>g.glyph))
 assert.equal(chars.size,13743)
 assert.equal(new Set(info.filter(g=>g.flag===1).map(g=>g.glyph)).size,10050)
 for(const c of '吉\u{20bb7}﨑崎高髙實実梅梅辻鱗匂凪峠榊')assert.ok(chars.has(c),c)
})
test('标点索引能从独立墨迹中匹配竖排括号，拒绝空图和坏索引',()=>{
 const index=glyphIndex(readFileSync(new URL('../static/japanese/marks.dat',import.meta.url)))
 const bracket=paper(50,40,[[5,6,44,9],[41,6,44,24]])
 const top=nearestGlyphs(index,glyphSignature(bracket),true,true,4)
 assert.ok(top.some(x=>x.glyph==='「'))
 assert.deepEqual(nearestGlyphs(index,glyphSignature(paper(18,20)),true),[])
 assert.throws(()=>glyphIndex(new Uint8Array(116)))
})

import {adoptPrintLine,printRaster,spreadMasks} from '../static/japanese.mjs'
test('日文印刷行识别保留原稿，换字数时清除失配的旧字框',()=>{
 const row={text:'見た。〃',box:[20,10,40,70],variants:{Tesseract:'見た。〃'},heat:[1,1,1,1],cells:Array(4).fill([0,0,20,20])}
 const saved=structuredClone(row)
 for(const value of [{text:'',scores:[]},{text:'見た。',scores:[99,99]},{text:'見た。',scores:[10,20,40]},{text:'あ'.repeat(51),scores:Array(51).fill(99)}]){
  assert.equal(adoptPrintLine(row,value),false)
  assert.deepEqual(row,saved)
 }
 assert.ok(adoptPrintLine(row,{text:'見た。',scores:[96,87,59]}))
 assert.deepEqual(row.variants,{Tesseract:'見た。〃','NDL PARSeq':'見た。'})
 assert.equal(row.cells,undefined)
 assert.deepEqual(row.heat,[0,0,2])
 assert.deepEqual(row.box,saved.box)
})
test('日文竖排按从上到下的次序送入印刷模型，空白与孤点不成行',()=>{
 const w=20,h=80,data=new Uint8Array(w*h).fill(255)
 assert.equal(printRaster({data,w,h},true),undefined)
 for(let x=4;x<16;x++)for(let y=5;y<55;y++)data[y*w+x]=y<30?0:100
 const vertical=printRaster({data,w,h},true)
 assert.equal(vertical.length,384*24)
 assert.equal(vertical[12*384+50],0)
 assert.equal(vertical[12*384+332],100)
 data[70*w+8]=0
 assert.deepEqual(printRaster({data,w,h},true),vertical)
 const horiz=new Uint8Array(data.length)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)horiz[(w-x-1)*h+y]=data[y*w+x]
 assert.deepEqual(printRaster({data:horiz,w:h,h:w},false),vertical)
})

test('仅在竖排对开图同时出现装订带与上下黑边时遮去拍摄边缘',()=>{
 const w=700,h=1050,data=new Uint8Array(w*h).fill(255)
 for(let y=0;y<h;y++)data.fill(0,y*w+45,y*w+47)
 assert.deepEqual(spreadMasks({w,h,data}),[])
 for(let y=0;y<h;y++)data.fill(0,y*w+650,y*w+653)
 assert.deepEqual(spreadMasks({w,h,data}),[])
 for(let y=510;y<525;y++)data.fill(0,y*w,(y+1)*w)
 const masks=spreadMasks({w,h,data})
 assert.equal(masks.length,3)
 assert.ok(masks.every(([x,y,r,b])=>x>550||r<150||(y>460&&b<570)))
})
