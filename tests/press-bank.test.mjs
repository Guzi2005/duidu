import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBank } from '../static/press-bank.mjs';

const S = 32;
const mk = (i, extra = {}) => ({
  box: [i * S, 0, i * S + S - 1, S - 1],
  ch: '田', group: 0, score: 96, checked: false, ...extra,
});

function glyph(dirty = false) {
  const g = new Uint8Array(S * S).fill(255);
  const ink = (x, y, w, h) => {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) g[j * S + i] = 0;
  };
  // 原创手写「田」：黑线白底，横竖笔画 3px，四周留白 5px。
  ink(5, 5, 3, 21);
  ink(24, 6, 3, 20);
  ink(5, 5, 22, 3);
  ink(5, 23, 22, 3);
  ink(14, 8, 3, 15);
  ink(8, 14, 15, 3);
  if (dirty) {
    for (let y = 23; y < 26; y++)
      for (let x = 9; x < 13; x++) g[y * S + x] = 255;
    ink(9, 9, 2, 2);
    ink(21, 20, 2, 2);
    ink(11, 20, 1, 1);
  }
  return g;
}

function bank(patterns, overrides = []) {
  const width = patterns.length * S;
  const gray = new Uint8Array(width * S).fill(255);
  patterns.forEach((g, k) => {
    for (let y = 0; y < S; y++)
      gray.set(g.subarray(y * S, (y + 1) * S), y * width + k * S);
  });
  const items = patterns.map((_, i) => mk(i, overrides[i]));
  return buildBank({ gray, width, height: S, items });
}

test('纯白或全黑不借字', () => {
  for (const v of [255, 0]) {
    const gray = new Uint8Array(64 * S).fill(v);
    const res = buildBank({ gray, width: 64, height: S, items: [mk(0), mk(1)] });
    for (const r of res) if (r) assert.deepEqual([r.match, r.donor], [null, null]);
  }
});

test('不借自身，也不借重叠字', () => {
  const one = bank([glyph()]);
  if (one[0]) assert.deepEqual([one[0].match, one[0].donor], [null, null]);

  const width = 48, gray = new Uint8Array(width * S).fill(255), g = glyph();
  for (const x of [0, 16])
    for (let y = 0; y < S; y++)
      gray.set(g.subarray(y * S, (y + 1) * S), y * width + x);
  const items = [mk(0, { box: [0, 0, 31, 31] }), mk(1, { box: [16, 0, 47, 31] })];
  const res = buildBank({ gray, width, height: S, items });
  for (const r of res)
    if (r) assert.deepEqual([r.match, r.donor], [null, null]);
});

test('不同 group 不互借', () => {
  const res = bank([glyph(), glyph()], [{ group: 0 }, { group: 1 }]);
  for (const r of res)
    if (r) assert.deepEqual([r.match, r.donor], [null, null]);
});

test('干净「田」质量高于散点断线「田」，且不优选脏样', () => {
  const res = bank([glyph(), glyph(), glyph(), glyph(true)]);
  for (let i = 0; i < 3; i++) {
    assert.ok(res[i] && res[3]);
    assert.ok(res[i].quality > res[3].quality);
    for (const k of ['match', 'donor'])
      if (res[i][k] != null) assert.ok(res[i][k] < 3, `干净样不得把脏样作为 ${k}`);
  }
  assert.ok(res[3].donor != null && res[3].donor < 3);
  const best = res[res[3].donor];
  assert.equal(best.quality, Math.max(...res.map(e=>e.quality)));
  assert.ok(best.quality >= 80 && best.quality >= res[3].quality + 3);
});

test('低分目标的 match 可跨标签找到高分重复供体', () => {
  const specs = [{ ch: '甲', score: 40 }, { ch: '田', score: 96 }, { ch: '田', score: 96 }];
  const res = bank([glyph(), glyph(), glyph()], specs);
  assert.ok(res[0]);
  const m = res[0].match;
  assert.ok(m === 1 || m === 2, 'match 应指向其他标签的高分重复供体');
  assert.notEqual(specs[m].ch, specs[0].ch);
  assert.ok(specs[m].score > specs[0].score);
  assert.equal(res[0].suggest, true);
  assert.equal(res[0].donor, null);
});

import {pageItems,pairItems,pairHints} from '../static/bank-source.mjs';

test('已校定或相邻漏识导致的重字均不直接提示改字', () => {
  for (const extra of [{checked:true},{adjacent:['田']}]){
    const [row]=bank([glyph(),glyph(),glyph()],[{ch:'甲',score:45,...extra}]);
    assert.equal(row.suggest,false);
    assert.equal(row.donor,null);
  }
});

test('原图保护、斜题、标题和增删字不会污染集字，手改优先', () => {
  const r={regionIndex:0,text:'甲',value:'乙',checked:new Set(),scores:[70],cells:[[0,0,32,32]]};
  const plans=new Map([[r,{vertical:true,face:'tc'}]]);
  for(const a of [{turn:5},{role:'title'},{preserve:true},{art:'disc'}])
    assert.equal(pageItems([r],[a],plans).length,0);
  const [letter]=pageItems([r],[{}],plans);
  assert.equal(letter.checked,true);
  assert.equal(letter.ch,'乙');
  r.value='甲乙';
  assert.equal(pageItems([r],[{}],plans).length,0);
});

test('双读限于可靠对齐的分歧字，原有两路读法不改，略去跨字位猜测', () => {
  const c={a:'甲',b:'田',box:[0,0,32,32],localScore:94};
  const cells=[{...c,estimated:true},{...c,b:''},c,{...c,a:'田',same:true,box:[32,0,64,32]}];
  const items=pairItems([{dir:'v',cells}],[{}]);
  assert.deepEqual(items.map(e=>e.key),[2,3]);
  const results=[{id:0,match:1,similarity:.82,gap:.22,quality:85,support:1},{id:1,match:null,box:cells[3].box}];
  assert.equal(pairHints(items,results)[2].ch,'田');
  items[1].ch='由';
  assert.deepEqual(pairHints(items,results),{});
  assert.equal(c.a,'甲');
  assert.equal(c.b,'田');
});

test('反查落到异字的清晰样本须先核实，不能自动借用',()=>{
  const res=bank([glyph(),glyph(),glyph(true)],[{ch:'甲'},{ch:'田'},{ch:'田'}]);
  assert.equal(res[1].endorsed,false);
  assert.equal(res[2].donor,null);
});
