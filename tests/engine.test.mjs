import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {match,singles,families,relaxations,calendarText,isStale} from '../dist/engine.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../dist/data.json',import.meta.url)));
const base={group:'adult',gender:'any',birthYear:1988,sport:'all',level:'intro',budget:100000,includeUnknown:false,after:360,before:1320,days:[0,1,2,3,4,5,6]};
test('actual beginner swimming exists; advanced prerequisites are excluded',()=>{
 const x=singles(data.courses,{...base,sport:'수영',budget:70000,after:600,before:720,days:[0,2,4]},{center:'ilsan'});
 assert.ok(x.some(c=>c.name==='11시 신기초(초보자)'&&c.price===67000));
 assert.ok(x.every(c=>c.level==='intro'));
 const trick=data.courses.find(c=>c.name.includes('아티스틱')&&c.name.includes('평영이상'));
 assert.ok(trick);assert.equal(match(trick,base),false);
});
test('all lesson days, not one intersecting day, must fit',()=>{
 const c=data.courses.find(c=>c.name==='11시 신기초(초보자)');
 assert.equal(match(c,{...base,days:[0]}),false);assert.equal(match(c,{...base,days:[0,2,4]}),true);
});
test('parenthetical free-swim days are not obligatory teaching days',()=>{
 const c=data.courses.find(c=>c.name==='17시 신기초(초보자)(토.자유수영)');
 assert.deepEqual(c.lessonDays,[1,3]);assert.ok(c.optionalDays.includes(5));
});
test('real family skating pair has 50 minute overlap and 82000 fee',()=>{
 const a={...base,sport:'스케이트',after:600,before:720,days:[6]},b={...a,group:'child',birthYear:2016};
 const pairs=families(data.courses,a,b,{center:'bundang',sameDays:true,maxWait:0,totalBudget:100000});
 assert.equal(pairs.length,1);assert.equal(pairs[0].price,82000);assert.equal(pairs[0].overlap,50);assert.equal(pairs[0].waitA,0);assert.equal(pairs[0].waitB,0);
 assert.equal(families(data.courses,a,{...b,birthYear:2020},{center:'bundang'}).length,0);
 assert.equal(families(data.courses,a,b,{totalBudget:80000}).length,0);
});
test('female-only and unknown-level rows require explicit user inputs',()=>{
 const c=data.courses.find(c=>c.gender==='female'&&c.groups.includes('adult')&&c.level==='beginner');
 assert.ok(c);assert.equal(match(c,base),false);assert.equal(match(c,{...base,gender:'female'}),true);
 const unknown=data.courses.find(c=>c.level==='unknown'&&c.groups.includes('adult')&&c.gender==='any'&&c.price<=100000);
 assert.ok(unknown);assert.equal(match(unknown,base),false);assert.equal(match(unknown,{...base,includeUnknown:true}),true);
});
test('group lessons never enter consumer recommendations',()=>assert.ok(singles(data.courses,{...base,level:'all',includeUnknown:true,budget:1e9}).every(c=>!['group','self'].includes(c.level))));
test('family cannot pair different centers or nonintersecting lessons',()=>{
 const p={...base,level:'all',includeUnknown:true};const x=data.courses.find(c=>match(c,p));
 const y={...x,id:'y',center:'different'};
 assert.ok(families([x,y],p,p,{sameDays:true}).every(z=>z.a.center===z.b.center));
});
test('real empty budget search offers only verified relaxation counts',()=>{
 const s={mode:'solo',a:{...base,sport:'수영',budget:50000,after:600,before:720,days:[0,2,4]},b:base,opts:{center:'ilsan'}};
 assert.equal(singles(data.courses,s.a,s.opts).length,0);
 const r=relaxations(data.courses,s);assert.ok(r.some(x=>x.key==='budget'));
 for(const v of r)assert.equal(v.count,singles(data.courses,v.a,v.opts).length);
 assert.equal(s.a.budget,50000);
});
test('staleness uses oldest observation, not snapshot creation',()=>{
 assert.equal(isStale(data,Date.parse(data.generatedAt)),false);
 assert.equal(isStale({...data,generatedAt:'2099-01-01'},Date.parse(data.generatedAt)+72*3600000),true);
});
test('calendar only includes observed-month teaching days and folds UTF8',()=>{
 const c=data.courses.find(c=>c.name==='11시 신기초(초보자)');const text=calendarText([c]);
 assert.ok(text.includes('DTSTART:20261202T020000Z'));assert.ok(!text.includes('RRULE'));
 assert.equal((text.match(/BEGIN:VEVENT/g)||[]).length,13);
 for(const line of text.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75);
 assert.ok(!text.includes('202701'));
});
test('every exported row has provenance and valid pricing/time',()=>{
 const ids=new Set();for(const c of data.courses){assert.ok(!ids.has(c.id));ids.add(c.id);assert.ok(c.sourceUrl.startsWith('https://www.ksponco.or.kr/'));if(c.apiMatched){assert.ok(c.apiCourseId);assert.ok(c.apiEffectivePeriod);}else{assert.equal(c.apiCourseId,null);assert.ok(c.warnings.some(w=>w.includes('공공데이터 항목')));}assert.ok(!c.name.includes('폐강'));assert.ok(c.startMin<c.endMin);assert.ok(c.lessonDays.length>0);assert.ok(Number.isInteger(c.price)&&c.price>=0);assert.ok(!('available' in c));}
});
