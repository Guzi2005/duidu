import test from 'node:test';
import assert from 'node:assert/strict';
import { alignBank, combine } from '../static/type-fusion.mjs';

const S = 32;
const confirmedAll = n => new Set(Array.from({ length: n }, (_, i) => i));

function glyph(notches = [], dx = 0) {
  const g = new Uint8Array(S * S).fill(255);
  const ink = (x, y, w, h, v = 0) => {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) g[j * S + i] = v;
  };
  // 原创手写「田」，与 press-bank.test.mjs 同源，3px 笔画，四周留白。
  ink(5, 5, 3, 21);
  ink(24, 6, 3, 20);
  ink(5, 5, 22, 3);
  ink(5, 23, 22, 3);
  ink(14, 8, 3, 15);
  ink(8, 14, 15, 3);
  if (notches.includes('A')) ink(8, 23, 4, 3, 255);
  if (notches.includes('B')) ink(19, 23, 4, 3, 255);
  if (notches.includes('C')) ink(9, 14, 4, 3, 255);
  if (!dx) return g;
  const moved = new Uint8Array(S * S).fill(255);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const s = x - dx;
      if (s >= 0 && s < S) moved[y * S + x] = g[y * S + s];
    }
  return moved;
}

function makeBank(specs) {
  const width = specs.length * S;
  const height = S;
  const gray = new Uint8Array(width * height).fill(255);
  specs.forEach((spec, k) => {
    const g = glyph(spec.notches, spec.dx);
    for (let y = 0; y < S; y++)
      gray.set(g.subarray(y * S, (y + 1) * S), y * width + k * S);
  });
  const items = specs.map(() => ({ ch: '田', group: 'v', score: 95, checked: false }));
  const out = specs.map((_, i) => ({
    id: i,
    box: [i * S, 0, i * S + S, S],
    quality: 92,
    white: 255,
    endorsed: true,
    donor: null,
  }));
  out[0].donor = 1;
  return { scan: { width, height, gray }, items, out };
}

const BASE = [
  { dx: 2, notches: ['A'] },
  { dx: 0, notches: ['B'] },
  { dx: -2, notches: ['C'] },
  { dx: 1, notches: [] },
  { dx: -1, notches: [] },
  { dx: 2, notches: [] },
  { dx: 0, notches: [] },
];

const alphaAt = (res, x, y) => res.alpha[y * res.width + x];

test('平移约2px后配准融合无双影，目标字不进入 sources', () => {
  const { scan, items, out } = makeBank(BASE);
  const aligned = alignBank(scan, items, out);
  assert.ok(!(aligned && typeof aligned.then === 'function'), 'alignBank 应同步返回');
  const peers = out[1].peers;
  assert.ok(Array.isArray(peers), 'alignBank 应给 out[1].peers 附加数组');
  assert.ok(peers.length > 0);
  assert.ok(peers.every(p => p && Number.isInteger(p.id)));

  const res = combine(scan, items, out, out[0], confirmedAll(items.length));
  assert.ok(res, '逐字确认且供字充足时应返回融合结果');
  assert.ok(!(res && typeof res.then === 'function'), 'combine 应同步返回');
  assert.ok(res.alpha instanceof Uint8ClampedArray);
  assert.equal(res.alpha.length, res.width * res.height);
  assert.ok(res.width >= S && res.height >= S);

  const sources = res.sources.slice().sort((a, b) => a - b);
  assert.ok(sources.length >= 2);
  assert.ok(sources.every(id => Number.isInteger(id) && id >= 1 && id < items.length));
  assert.ok(sources.includes(1), '主供字 1 应参与融合');
  assert.ok(!sources.includes(0), '目标字永不进入 sources');

  // 第 11 行只有 x=5..7、14..16、24..26 三根竖笔。若未配准，±2px 的供字
  // 会在 x=3、9、22、28 一带留下第二重笔画。
  for (const [x, y] of [[6, 11], [15, 11], [25, 11]])
    assert.ok(alphaAt(res, x, y) > 128, `笔画中心 (${x},${y}) 应有墨`);
  for (const [x, y] of [[3, 11], [9, 11], [22, 11], [28, 11]])
    assert.ok(alphaAt(res, x, y) < 32, `配准后 (${x},${y}) 不应出现双影`);
});

test('两个独立样本补齐目标与供字的小缺口', () => {
  const { scan, items, out } = makeBank(BASE);
  alignBank(scan, items, out);
  const res = combine(scan, items, out, out[0], confirmedAll(items.length));
  assert.ok(res);

  // 目标缺 A，供字 1 缺 B，供字 2 缺 C；三处都应被其余独立样本补齐。
  for (const [x, y, name] of [[9, 24, 'A'], [20, 24, 'B'], [10, 15, 'C']])
    assert.ok(alphaAt(res, x, y) > 128, `缺口 ${name} 应被补齐`);
  // 修补不能抹掉原有笔画结构或在字外引入重影。
  assert.ok(alphaAt(res, 6, 24) > 128);
  assert.ok(alphaAt(res, 25, 15) > 128);
  assert.ok(alphaAt(res, 28, 24) < 32);
});

test('未经逐字确认的目标、供字或仅一枚额外供字时返回 null', () => {
  const { scan, items, out } = makeBank(BASE);
  alignBank(scan, items, out);
  const all = confirmedAll(items.length);

  const noTarget = new Set(all);
  noTarget.delete(0);
  const noDonor = new Set(all);
  noDonor.delete(1);

  assert.equal(combine(scan, items, out, out[0], noTarget), null, '目标未逐字确认');
  assert.equal(combine(scan, items, out, out[0], noDonor), null, '供字未逐字确认');
  assert.equal(combine(scan, items, out, out[0], new Set([0, 1, 2])), null, '只剩一枚额外供字');
});

test('同字不同组、不同字、重叠字框不计票', () => {
  const { scan, items, out } = makeBank(BASE);
  items[4].group = 'h';
  items[5].ch = '由';
  items[6].box = [31, 0, 63, 32];
  out[6].box = [31, 0, 63, 32];
  alignBank(scan, items, out);

  const peers = out[1].peers;
  assert.ok(Array.isArray(peers));
  assert.ok(peers.every(p => p && Number.isInteger(p.id)));
  const peerIds = new Set(peers.map(p => p.id));
  assert.ok(peerIds.has(2), '同字同组且不重叠的样本应可参与配准');
  for (const bad of [4, 5, 6])
    assert.ok(!peerIds.has(bad), `id=${bad} 不应成为计票邻居`);

  const res = combine(scan, items, out, out[0], confirmedAll(items.length));
  assert.ok(res);
  assert.deepEqual(res.sources.slice().sort((a, b) => a - b), [1, 2, 3]);
});
