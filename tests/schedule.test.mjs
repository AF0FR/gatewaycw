import assert from 'node:assert/strict';
import test from 'node:test';
import {nextSlot} from '../src/app/schedule.ts';

for (const [now, monthly, expected] of [
  ['2027-03-10T01:00Z', false, '2027-03-17T00:00Z'],
  ['2027-11-03T00:00Z', false, '2027-11-10T01:00Z'],
  ['2027-11-03T00:00Z', true, '2027-11-03T00:30Z'],
  ['2027-11-03T00:30Z', true, '2027-12-08T01:30Z'],
  ['2027-07-31T00:00Z', true, '2027-08-04T00:30Z']
]) {
  test((monthly ? 'roundtable' : 'weekly') + ' after ' + now, () => {
    assert.equal(nextSlot(Date.parse(now), monthly), Date.parse(expected));
  });
}

import {publishedSlot} from '../src/app/schedule.ts';
test('unpublished dates never trigger countdowns', () => {
  assert.equal(publishedSlot(Date.now(), null),0);
  assert.equal(publishedSlot(Date.now()),0);
});
test('first confirmed slot and subsequent rollovers', () => {
  const start = Date.parse('2027-03-17T00:00Z');
  assert.equal(publishedSlot(Date.parse('2026-01-01'), '2027-03-16'),start);
  assert.equal(publishedSlot(start,'2027-03-16'),Date.parse('2027-03-24T00:00Z'));
  assert.equal(publishedSlot(start,'2027-04-06',true),Date.parse('2027-04-07T00:30Z'));
});
