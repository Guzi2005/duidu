import test from 'node:test'
import assert from 'node:assert/strict'
import {fuse} from '../static/fusion.mjs'
function row(text){
 const chars=Array.from(text)
 return {text,heat:chars.map(()=>0),variants:{Tesseract:text},scores:chars.map(()=>93),cells:chars.map((_,i)=>[i,0,i+1,1])}
}
test('Polish keeps historical spellings, recovers strokes, and retains both original reads',()=>{
 const x=row('stacyi był maly dom--')
 const b='stacji był mały dom-'
 assert.equal(fuse([x],b,'stacyi był mały dom-','pol'),1)
 assert.equal(x.text,'stacyi był mały dom-')
 assert.equal(x.variants.OvisOCR3,b)
 assert.equal(x.variants.Tesseract,'stacyi był maly dom--')
 assert.equal(x.scores[x.text.indexOf('ły')],null)
 for(const a of [x.cells,x.heat,x.scores])assert.equal(a.length,x.text.length)
 assert.deepEqual(x.cells.at(-1),[19,0,21,1])
})
test('Lithuanian preserves ogoneks and can align a single paragraph across two rows',()=>{
 const rows=[row('Į miestą atėjo'),row('ir vėl išėjo.')]
 assert.equal(fuse(rows,'I miestā atējo ir vēl išējo.','','lit'),2)
 assert.deepEqual(rows.map(r=>r.text),['Į miestą atējo','ir vēl išējo.'])
 assert.equal(rows[1].variants.OvisOCR3,'ir vēl išējo.')
})
test('An isolated macron or a mismatched page cannot override the base read',()=>{
 const r=row('Labas rytas, saulė!')
 fuse([r],'Labas rytas, saulē!','','lit')
 assert.equal(r.text,'Labas rytas, saulė!')
 const before=structuredClone(r)
 for(const proof of ['','A wholly different text','a'.repeat(5000)]){
  assert.equal(fuse([r],proof,'','lit'),0)
  assert.deepEqual(r,before)
 }
})
