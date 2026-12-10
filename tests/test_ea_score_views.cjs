const assert=require('node:assert/strict');
const {goalFlow}=require('../infographics-v1.js');
const snapshot=require('../data/ea-official-observation.json');
const scores=[['UNTAMED FC',0,3],['Jerrysic FC',3,1],['MD WHITE',6,1],['LVMH FC',1,2],['HAM SEVEN',0,4],['teteponhub',0,2],['A18JJo A Yo FC',2,2],['PanoramaGame',1,0],['JAF UNITED',1,1],['VAMOS JAPAN',4,0]].map(([opponent,goals,goalsAgainst])=>({opponent,goals,goalsAgainst}));
assert.equal(snapshot.matches.length,10);
assert.ok(snapshot.matches.every(m=>typeof m.opponent==='string'&&[m.goals,m.goalsAgainst].every(n=>Number.isInteger(n)&&n>=0)));
const chart=goalFlow(scores,{official:true});
assert.match(chart,/EA 공식 리그 결과/);
assert.doesNotMatch(chart,/보관 리그 결과/);
assert.equal((chart.match(/class="iv-match-col"/g)||[]).length,10);
for (const [r,n] of [['W',4],['D',2],['L',4]])
  assert.equal((chart.match(new RegExp('data-r="'+r+'"','g'))||[]).length,n);
assert.match(chart,/득점 <b>18<\/b>/);
assert.match(chart,/실점 <b>16<\/b>/);
assert.ok(chart.indexOf('VAMOS JAPAN')<chart.indexOf('UNTAMED FC'));
assert.equal(goalFlow([],{official:true}),'');
assert.match(goalFlow([{timestamp:'2026-12-01T00:00:00Z',goals:1,goalsAgainst:0}]),/보관 리그 결과/);
assert.match(chart,/<small>10<\/small>/);
assert.doesNotMatch(chart,/<small>VAMOS JAPAN<\/small>/);
