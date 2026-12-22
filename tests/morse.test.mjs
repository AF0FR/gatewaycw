import assert from 'node:assert/strict';
import test from 'node:test';
import {accuracy, clean, daily, encode, letters, notes, randomCall} from '../src/app/morse.ts';

test('alphabet and word gaps', () => {
  assert.equal(new Set(letters.map(l => l.code)).size,36);
  assert.equal(encode('  sOs!  1 '),'... --- ... / .----');
  assert.equal(clean('st. louis'),'ST LOUIS');
});
test('a dash lasts three dots and letters and words have distinct spacing', () => {
  const times = notes('ET E',12,12).map(n => [n.start,n.end].map(x=>Math.round(x*1000)));
  assert.deepEqual(times,[[0,100],[400,700],[1400,1500]]);
});
test('PARIS timing at standard and Farnsworth spacing', () => {
  for (const speed of [5,15,35]) {
    for (const effective of [5,speed]) {
      const first = notes('PARIS',speed,effective);
      const next = notes('PARIS PARIS',speed,effective)[first.length];
      assert.ok(Math.abs(next.start-60/effective)<1e-8);
    }
  }
});
test('score handles missing letters, insertions, case and punctuation', () => {
  assert.equal(accuracy('CQ GCW','cq   gcw!'),100);
  assert.equal(accuracy('ABC','AB'),67);
  assert.equal(accuracy('ABC','AXBC'),75);
  assert.equal(accuracy('ABC','XYZ'),0);
});
test('daily text changes at midnight UTC', () => {
  const t = Date.parse('2027-07-27T00:00Z');
  assert.equal(daily(t).text,daily(t+86399999).text);
  assert.notEqual(daily(t).text,daily(t-1).text);
  assert.equal(daily(t).date,'2027-07-27');
  assert.match(randomCall(), /^[KNW][0-9][A-Z]{3}$/);
});
