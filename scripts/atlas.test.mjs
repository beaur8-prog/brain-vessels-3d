import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const html = read('atlas/index.html');
const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];

test('standalone HTML keeps the three embedded data sets and two inline scripts', () => {
  assert.equal(scripts.length, 5);
  const ids = scripts.slice(0, 3).map(([, attrs, body]) => {
    assert.match(attrs, /type="application\/json"/);
    const data = JSON.parse(body);
    assert.ok(data && Object.keys(data).length);
    return attrs.match(/\bid="([^"]+)"/)?.[1];
  });
  assert.deepEqual(ids, ['basalCellData33', 'anatomy', 'thJunction22']);
  for (const [, attrs, body] of scripts.slice(3)) {
    assert.equal(attrs.trim(), '');
    assert.doesNotThrow(() => new Script(body));
  }
});

test('each chapter links to existing bilingual references', () => {
  const app = scripts[3][2];
  const refs = JSON.parse(app.match(/const guideRefs36=(\[.*?\]),guideStart36=/)?.[1]);
  const chapters = JSON.parse(app.match(/const sources=(\[\[\d.*?\]\]);/)?.[1]);
  assert.equal(chapters.length, 9);
  for (const ids of chapters) {
    assert.ok(ids.length > 0);
    for (const i of ids) {
      assert.ok(Number.isInteger(i) && refs[i]?.length === 5, 'missing source ' + i);
      assert.ok(refs[i].every(s => typeof s === 'string' && s.trim().length));
      assert.equal(new URL(refs[i][4]).protocol, 'https:');
    }
  }
  for (const route of ['#guide', '#organs', '#fast']) assert.ok(app.includes(route));
});

test('distribution includes attribution for data and software', () => {
  const data = read('public/ATLAS-NOTICES.txt');
  const software = read('public/THIRD-PARTY-NOTICES.txt');
  for (const term of ['NextBrain', 'CerebNet', 'LGN']) assert.ok(data.includes(term), term);
  assert.match(software, /React/i);
  assert.match(software, /vinext/i);
});
