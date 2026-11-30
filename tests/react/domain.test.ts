import {alternatives} from '../../src/searchAlternatives';
import {describe,it,expect,beforeEach} from 'vitest';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {category,changeTopic,clone,families,freshCourses,initialFilters,matches,results,singles,sportName,stale,validate} from '../../src/domain';
import {regionOf} from '../../src/locations';
import {calendarText} from '../../src/calendar';
import {currentQuestion,readSaved,useAppStore} from '../../src/store';
import {parseCatalog} from '../../src/catalog';
import type {Catalog,Course} from '../../src/types';
const data=JSON.parse(readFileSync('dist/data.json','utf8')) as Catalog;
const observed=Math.min(...data.liveSources.map(x=>Date.parse(x.observedAt)));
const example=()=>data.courses.find(c=>c.name==='11시 신기초(초보자)')!;
describe('unrestricted browsing and explicit eligibility',()=>{
 it('starts with every validated row including unconfirmed/group/self-use',()=>{
  const f=initialFilters();expect(singles(data.courses,f)).toHaveLength(data.courses.length);
  expect(f.a.group).toBe('all');expect(f.a.level).toBe('all');expect(f.a.gender).toBe('all');expect(f.a.budget).toBeNull();
  expect(singles(data.courses,f).some(c=>c.level==='unknown')).toBe(true);
 });
 it('exposes all source sports, normalizing SNPE spelling only',()=>{
  expect(new Set(data.courses.map(c=>c.sport)).size).toBeGreaterThan(50);
  expect(sportName('S.N.P.E')).toBe('SNPE');expect(category('기구필라테스(1:1)')).toBe('balance');
  const f=changeTopic(initialFilters(),'a.sport','요가');expect(singles(data.courses,f).length).toBeGreaterThan(0);
 });
 it('sport categories and exact sport filters do not relax other conditions',()=>{
  let f=changeTopic(initialFilters(),'a.group','adult');f=changeTopic(f,'a.level','intro');f=changeTopic(f,'a.sport','@water');
  expect(singles(data.courses,f).every(c=>category(c.sport)==='water'&&c.groups.includes('adult')&&['intro','beginner'].includes(c.level))).toBe(true);
  expect(singles(data.courses,f).length).toBeGreaterThan(0);
 });
 it('missing target is browsable but not certified for a selected age group',()=>{
  const c={...example(),groups:[]} as Course;const f=initialFilters();expect(matches(c,f.a)).toBe(true);f.a.group='adult';expect(matches(c,f.a)).toBe(false);
 });
 it('unknown levels are browsable but excluded by beginner selection',()=>{
  const c={...example(),level:'unknown'} as Course,f=initialFilters();expect(matches(c,f.a)).toBe(true);f.a.level='intro';expect(matches(c,f.a)).toBe(false);
 });
 it('swimming advanced prerequisites are never treated as beginner',()=>{
  const c=data.courses.find(c=>c.name.includes('아티스틱')&&c.name.includes('평영이상'))!,f=initialFilters();f.a.level='intro';expect(matches(c,f.a)).toBe(false);
 });
 it('all required weekdays must fit; parenthetical free swim is optional',()=>{
  const c=data.courses.find(c=>c.name==='17시 신기초(초보자)(토.자유수영)')!,f=initialFilters();expect(c.lessonDays).toEqual([1,3]);f.a.days=[1,3];expect(matches(c,f.a)).toBe(true);f.a.days=[1];expect(matches(c,f.a)).toBe(false);
 });
 it('gender and explicit birth ranges filter only after selection',()=>{
  const c={...example(),gender:'female',birthRange:[2014,2019]} as Course,f=initialFilters();expect(matches(c,f.a)).toBe(true);f.a.gender='male';expect(matches(c,f.a)).toBe(false);f.a.gender='female';f.a.birthYear=2020;expect(matches(c,f.a)).toBe(false);
 });
 it('invalid input is rejected',()=>{
  const f=initialFilters();f.a.days=[];expect(validate(f)).toContain('요일');f.a.days=[0];f.a.after=1000;f.a.before=900;expect(validate(f)).toContain('시간');
 });
});
describe('family/calendars/freshness',()=>{
 it('preserves real skating example: overlap 50 minutes, zero wait, 82000 won',()=>{
  const f=initialFilters();f.mode='family';f.center='bundang';f.sameDays=true;f.maxWait=0;f.totalBudget=100000;
  for(const p of [f.a,f.b]){p.sport='스케이트';p.level='intro';p.days=[6];p.after=600;p.before=720;}
  f.a.group='adult';f.a.birthYear=1988;f.b.group='child';f.b.birthYear=2016;
  const pairs=families(data.courses,f);expect(pairs).toHaveLength(1);expect(pairs[0]).toMatchObject({overlap:50,waitA:0,waitB:0,price:82000});
  expect(calendarText([pairs[0].a,pairs[0].b]).match(/BEGIN:VEVENT/g)).toHaveLength(8);
  f.b.birthYear=2020;expect(families(data.courses,f)).toHaveLength(0);
 });
 it('family pairs are distinct courses in the same center/month, with overlap',()=>{
  const f=initialFilters();f.mode='family';const before=performance.now(),pairs=families(data.courses,f);
  expect(pairs.length).toBeGreaterThan(0);expect(pairs.every(p=>p.a.id!==p.b.id&&p.a.center===p.b.center&&p.a.month===p.b.month&&p.overlap>0&&!['group','self'].includes(p.a.level)&&!['group','self'].includes(p.b.level))).toBe(true);
  expect(performance.now()-before).toBeLessThan(1500);
 });
 it('26h expiry uses source observation, not generated/published time',()=>{
  expect(stale(data,observed+26*3600000-1)).toBe(false);expect(freshCourses({...data,generatedAt:'2099-01-01'},observed+26*3600000)).toEqual([]);
 });
 it('missing, malformed or future observation fails closed',()=>{
  for(const liveSources of [[],[{url:'',observedAt:'bad'}],[{url:'',observedAt:new Date(observed+3600000).toISOString()}]])expect(stale({...data,liveSources},observed)).toBe(true);
 });
 it('closed courses and expired months cannot be revived by a fresh cache',()=>{
  const at=Date.parse(data.generatedAt),c=example();const changed={...data,courses:[{...c,name:'폐강 '+c.name},{...c,month:'2025-01'}]};expect(freshCourses(changed,at)).toEqual([]);
 });
 it('calendar uses actual month and UTF8 line folding',()=>{
  const text=calendarText([example()]);expect(text).toContain('DTSTART:20261202T020000Z');expect(text).not.toContain('202701');expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(13);for(const line of text.split('\r\n'))expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
 });
 it('empty result alternatives preserve target and only relax level explicitly',()=>{
  const f=initialFilters();f.center='ilsan';Object.assign(f.a,{sport:'수영',group:'adult',level:'intro',budget:50000,after:600,before:720,days:[0,2,4]});expect(results(data.courses,f)).toHaveLength(0);
  const choices=alternatives(data.courses,f);expect(choices.length).toBeGreaterThan(0);for(const x of choices){expect(x.filters.a.group).toBe('adult');if(!x.id.startsWith('level'))expect(x.filters.a.level).toBe('intro');expect(results(data.courses,x.filters)).toHaveLength(x.count);}
 });
});
describe('shared Zustand state and schema boundary',()=>{
 beforeEach(()=>useAppStore.setState({filters:initialFilters(),answered:[],question:null,planIds:[],soloPlanIds:[],familyPlanIds:[]}));
 it('question answer is the same applied condition used by dropdowns and results',()=>{
  useAppStore.getState().answer('region','all');useAppStore.getState().answer('a.sport','요가');const st=useAppStore.getState();expect(st.filters.a.sport).toBe('요가');expect(currentQuestion(st.filters,st.answered,st.question)).toBe('a.sport');expect(results(data.courses,st.filters).every(c=>'sport' in c&&c.sport==='요가')).toBe(true);
 });
 it('dropdown changes update shared state without moving the current question',()=>{
  useAppStore.getState().answer('region','all');const draft=changeTopic(initialFilters(),'a.sport','수영');useAppStore.getState().apply(draft,['a.sport']);const st=useAppStore.getState();expect(st.filters.a.sport).toBe('수영');expect(currentQuestion(st.filters,st.answered,st.question)).toBe('region');
 });
 it('isolated draft does not alter applied filters until apply',()=>{
  const draft=clone(useAppStore.getState().filters);draft.center='ilsan';expect(useAppStore.getState().filters.center).toBe('all');useAppStore.getState().apply(draft,['center']);draft.center='bundang';expect(useAppStore.getState().filters.center).toBe('ilsan');
 });
 it('skip does not add a hidden condition; remove and reset reopen relevant questions',()=>{
  useAppStore.getState().skip('a.sport');expect(useAppStore.getState().filters).toEqual(initialFilters());useAppStore.getState().answer('a.group','adult');useAppStore.getState().clear('people');expect(useAppStore.getState().filters.a.group).toBe('all');useAppStore.getState().reset();expect(useAppStore.getState().answered).toEqual([]);
 });
 it('saved-plan legacy format remains compatible and corrupted storage is ignored',()=>{
  const saved=[{ids:['a'],names:['수영'],center:'센터',month:'2026-12',date:'2026-11-26'}];expect(readSaved({getItem:()=>JSON.stringify(saved)})).toEqual(saved);expect(readSaved({getItem:()=>'{bad'})).toEqual([]);expect(readSaved({getItem:()=>JSON.stringify([{ids:[1],names:[]}])})).toEqual([]);
 });
 it('rejects malformed catalog, duplicate identity, and non-official outbound links',()=>{
  expect(parseCatalog(data).courses).toHaveLength(data.courses.length);
  expect(()=>parseCatalog({})).toThrow();expect(()=>parseCatalog({...data,courses:[example(),example()]})).toThrow();expect(()=>parseCatalog({...data,courses:[{...example(),sourceUrl:'javascript:alert(1)'}]})).toThrow();
 });
});

describe('region and center search',()=>{
 it('starts unrestricted, groups Songpa centers, and narrows to an individual center',()=>{
  const initial=initialFilters();expect(currentQuestion(initial,[],null)).toBe('region');
  const grouped=changeTopic(initial,'region','songpa'),rows=singles(data.courses,grouped);
  expect(rows.length).toBe(data.courses.filter(c=>['swimming','olympic'].includes(c.center)).length);
  expect(new Set(rows.map(c=>c.center))).toEqual(new Set(['swimming','olympic']));
  const exact=changeTopic(grouped,'center','swimming');expect(singles(data.courses,exact).every(c=>c.center==='swimming')).toBe(true);expect(regionOf(exact.center)).toBe('songpa');
  expect(singles(data.courses,changeTopic(exact,'region','all'))).toHaveLength(data.courses.length);
 });
 it('regional family search still pairs courses within the same center',()=>{
  const f=changeTopic({...initialFilters(),mode:'family'},'region','songpa'),pairs=families(data.courses,f);
  expect(pairs.length).toBeGreaterThan(0);expect(pairs.every(p=>p.a.center===p.b.center&&['swimming','olympic'].includes(p.a.center))).toBe(true);
 });
 it('center editor updates the condition while keeping the region question',()=>{
  useAppStore.getState().reset();useAppStore.getState().apply(changeTopic(initialFilters(),'center','ilsan'),['center']);
  let st=useAppStore.getState();expect(currentQuestion(st.filters,st.answered,st.question)).toBe('region');expect(regionOf(st.filters.center)).toBe('ilsan');
  st.clear('center');st=useAppStore.getState();expect(st.filters.center).toBe('all');expect(currentQuestion(st.filters,st.answered,st.question)).toBe('region');
 });
});
