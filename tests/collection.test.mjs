import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {collection, milestones, photographs, records} from '../src/app/collection.ts';

test('1943 switchboard refinement is cataloged consistently', () => {
  const board = photographs.find(photo => photo.file === 'switchboard-1943.jpg');
  assert.ok(board);
  assert.equal(board.year, 1943);
  assert.equal(board.source, 'https://www.loc.gov/resource/fsa.8d24981/');
  assert.ok(board.detail.includes('Pennsylvania Railroad telegraph room'));
  assert.ok(milestones.some(milestone => milestone.year === '1943' && milestone.practice === 'UNION STATION'));
});

test('photograph archive entries point to existing local assets', () => {
  assert.ok(photographs.length >= 2);
  for (const photo of photographs) {
    assert.ok(collection.includes(photo));
    assert.equal(records.filter(record => record.url === photo.source).length, 1);
    assert.ok(existsSync(resolve('src/assets/gatewaycw', photo.file)), `missing asset: ${photo.file}`);
  }
});

test('timeline moves forward and points to existing chapters',()=>{
  const page=readFileSync('src/app/gateway-cw.page.html','utf8');
  let previous=0;
  for(const {year,anchor} of milestones){
    assert(Number(year)>previous,year);
    previous=Number(year);
    if(anchor) assert(page.includes('id="'+anchor+'"'),anchor);
  }
});
