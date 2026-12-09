const assert=require('node:assert/strict');
const {goalFlow}=require('../infographics-v1.js');
const snapshot=require('../data/ea-official-observation.json');
const scores=snapshot.matches;
const chart=goalFlow(scores,{official:true});
assert.match(chart,/EA 공식 리그 결과/);
assert.doesNotMatch(chart,/보관 리그 결과/);
assert.equal((chart.match(/class="iv-match-col"/g)||[]).length,10);
for (const [r,n] of [['W',5],['D',2],['L',3]])
  assert.equal((chart.match(new RegExp('data-r="'+r+'"','g'))||[]).length,n);
assert.match(chart,/득점 <b>15<\/b>/);
assert.match(chart,/실점 <b>9<\/b>/);
assert.ok(chart.indexOf('SARRISTA FC')<chart.lastIndexOf('VAMOS JAPAN'));
assert.equal(goalFlow([],{official:true}),'');
assert.match(goalFlow([{timestamp:'2026-12-01T00:00:00Z',goals:1,goalsAgainst:0}]),/보관 리그 결과/);
assert.match(chart,/<small>10<\/small>/);
assert.doesNotMatch(chart,/<small>VAMOS JAPAN<\/small>/);
