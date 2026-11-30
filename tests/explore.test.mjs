import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialState,query,changed,countWith,validateState,alternatives,resetSection} from '../dist/explore.mjs';
const courses=JSON.parse(readFileSync(new URL('../dist/data.json',import.meta.url))).courses;
test('results-first defaults return genuine known beginner choices without required input',()=>{
 const s=initialState(),r=query(courses,s);assert.ok(r.length>0);assert.ok(r.some(c=>c.center==='olympic'));assert.ok(r.every(x=>['intro','beginner'].includes(x.level)));
 assert.equal(query(courses,{...s,mode:'family'}).length,1);
});
test('option previews equal actual applied queries, without mutating current state',()=>{
 const s=initialState();for(const center of ['all','swimming','ilsan','bundang','olympic'])assert.equal(countWith(courses,s,'opts.center',center),query(courses,changed(s,'opts.center',center)).length);
 assert.equal(s.opts.center,'all');assert.equal(countWith(courses,s,'opts.center','ilsan'),3);
});
test('verified alternatives retain eligibility and level and do not silently include unknown courses',()=>{
 let s=initialState();s.opts.center='ilsan';s.a.sport='수영';s.a.budget=50000;s.a.after=600;s.a.before=720;s.a.days=[0,2,4];assert.equal(query(courses,s).length,0);
 const r=alternatives(courses,s);assert.ok(r.length);for(const x of r){assert.equal(query(courses,x.state).length,x.count);assert.ok(x.count>0);for(const key of ['group','gender','birthYear','level','includeUnknown'])assert.equal(x.state.a[key],s.a[key]);}
 assert.equal(s.a.budget,50000);
});
test('draft validation catches missing days, reversed times and invalid birth year',()=>{
 const s=initialState();assert.equal(validateState(s),'');assert.match(validateState(changed(s,'a.days',[])),/요일/);assert.match(validateState(changed(s,'a.after',1440)),/시간/);assert.match(validateState(changed(s,'a.birthYear',2027)),/출생연도/);assert.match(validateState(changed(s,'a.birthYear',2000.5)),/출생연도/);
});
test('resetting one section preserves other applied choices',()=>{
 let s=changed(initialState(),'opts.center','ilsan');s=changed(s,'a.budget',50000);const next=resetSection(s,'budget');assert.equal(next.opts.center,'ilsan');assert.ok(query(courses,next).length>0);assert.equal(s.a.budget,50000);
});
