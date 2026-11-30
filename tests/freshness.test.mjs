import test from 'node:test';
import assert from 'node:assert/strict';
import {isStale,currentCourses} from '../dist/engine.mjs';
const at=Date.parse('2026-11-26T04:00:00+09:00');
const data={freshnessHours:26,liveSources:[{observedAt:new Date(at).toISOString()}],courses:[{id:'valid',month:'2026-12',name:'신기초'},{id:'old',month:'2026-10',name:'신기초'},{id:'closed',month:'2026-12',name:'폐강 신기초'}]};
test('26h exact boundary hides recommendations regardless of publication time',()=>{
 assert.equal(isStale(data,at+26*3600000-1),false);
 assert.deepEqual(currentCourses(data,at+26*3600000),[]);
 assert.deepEqual(currentCourses({...data,generatedAt:'2099-01-01'},at+26*3600000),[]);
});
test('fresh source does not revive expired month or closed course',()=>assert.deepEqual(currentCourses(data,at).map(c=>c.id),['valid']));
test('missing, invalid and future observation fail closed',()=>{
 for(const liveSources of [[],[{observedAt:'invalid'}],[{observedAt:new Date(at+3600000).toISOString()}]])assert.equal(isStale({...data,liveSources},at),true);
});
