import test from 'node:test'
import assert from 'node:assert/strict'
import {initialCards,cardRecord,readCards,validBox,verifiedGlyphs,unicode} from '../static/ad-data.mjs'
import {gallery} from '../static/ad-gallery.mjs'

const sample={paperSample:'sh11',w:2975,h:4623}
const pack=()=>({format:'duidu-ads-1',page:'scan',width:sample.w,height:sample.h,...initialCards(sample)})
test('ad boundaries are independent of OCR rows and scale with the sample',()=>{
 assert.equal(initialCards({name:'new'}).cards.length,0)
 for(const [w,h] of [[2975,4623],[1488,2312]]){
  const {cards}=initialCards({...sample,w,h})
  assert.equal(cards.length,16)
  for(const [i,c] of cards.entries()){
   assert.ok(validBox(c.box,w,h))
   assert.equal(c.checked,false)
   const [x,y,r,b]=c.box
   for(const {box:[l,t,a,d]} of cards.slice(i+1))assert.ok(r<=l||x>=a||b<=t||y>=d)
  }
 }
})
test('split shared OCR rows by cell center and keep unaligned crossing rows out',()=>{
 const scan=[{rows:[
  {text:'之𠀀',cells:[[0,0,10,10],[9,0,11,10]],scores:[90,72]},
  {text:'不拆',box:[5,1,15,10]},{text:'左',box:[0,1,10,10]}]}]
 const v=[{box:[9,0,11,10],ch:'之',id:42}]
 const a=cardRecord({box:[0,0,10,10]},scan,v),b=cardRecord({box:[10,0,20,10]},scan,v)
 assert.deepEqual(a.ocr.map(r=>r.text),['之','左'])
 assert.equal(a.verified.length,0)
 assert.deepEqual(b.verified[0].localBox,[-1,0,1,10])
 assert.equal(b.verified[0].code,'U+4E4B')
 assert.equal(b.ocr[0].glyphs[0].code,'U+20000')
 assert.equal(b.ocr[0].glyphs[0].score,72)
 assert.equal(unicode('𠀀'),'U+20000')
})
test('link only confirmed originals from this scan',()=>{
 const s={ch:'之',review:'confirmed',sample:[1,1,9,9]}
 const d={format:'duidu-ink-1',page:'scan',width:10,height:10,samples:[null,s,{...s,review:'open'},{...s,ch:'?'},{...s,sample:[0,0,15,8]}]}
 assert.deepEqual(verifiedGlyphs(d,'scan',10,10),[{id:1,ch:'之',box:s.sample}])
 assert.throws(()=>verifiedGlyphs(d,'other',10,10))
 assert.throws(()=>verifiedGlyphs(d,'scan',20,20))
})
test('round trip clipped eraser and restore strokes, reject invalid input',()=>{
 const d=pack(),read=x=>readCards(x,'scan',2975,4623)
 const pen={size:8,points:[[5,5],[6,20]],color:[245,234,222],clip:[0,0,10,12]}
 d.strokes=[pen,{...pen,color:null}]
 assert.deepEqual(read(d).strokes,d.strokes)
 for(const invalid of [{size:121},{points:[[-1,1]]},{color:[999,0,0]},{clip:[1,1,4,0]}])
  assert.throws(()=>read({...d,strokes:[{...pen,...invalid}]}))
 assert.throws(()=>read({...d,page:'other'}))
 assert.throws(()=>read({...d,cards:[...d.cards,d.cards[0]]}))
})
test('portable gallery escapes metadata and carries full original for edge glyphs',()=>{
 const d=pack(),t={box:[9,0,11,10],ch:'之',id:1}
 d.source.paper='</script><script>alert(42)</script>'
 d.cards=[cardRecord({...d.cards[0],box:[10,0,20,10]},[],[t])]
 const html=gallery(d,(_,b)=>({toDataURL:()=>b.join(',')}))
 assert.ok(!html.includes(d.source.paper))
 const payload=JSON.parse(html.match(/id="data">(.+?)<\/script>/)[1])
 assert.equal(payload.source.paper,d.source.paper)
 assert.equal(payload.cards[0].verified[0].cutout,'9,0,11,10')
})

test('portable cards keep fractional OCR cells before local recognition',()=>{
 const d=pack(),v={role:'body',rows:[{text:'之',cells:[[1801,180.1,1844,224.5]]}]}
 d.cards=[cardRecord(d.cards[0],[v],[])]
 const [card]=readCards(d,'scan',2975,4623).cards
 assert.deepEqual(cardRecord(card,[],[]).ocr,d.cards[0].ocr)
 assert.equal(cardRecord(card,[{rows:[{text:'此',box:[1801,181,1844,224]}]}],[]).ocr[0].text,'此')
})
