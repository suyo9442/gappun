import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {clone,families,initialFilters,results,sameProfile,sameFamilySelection} from '../../src/domain';
import {alternatives} from '../../src/searchAlternatives';
import type {Catalog,Course,Profile} from '../../src/types';
const data=JSON.parse(readFileSync('dist/data.json','utf8')) as Catalog;
const course=(id:string,extra:Partial<Course>={}):Course=>({...data.courses[0],id,name:'같은 이름',sport:'수영',center:'swimming',month:'2026-12',level:'intro',groups:['adult'],gender:'any',birthRange:null,lessonDays:[0],startMin:600,endMin:660,price:1000,...extra});
const sample=[course('a'),course('b'),course('c')];
const family=()=>({...initialFilters(),mode:'family' as const});
describe('interchangeable family conditions',()=>{
 it('keeps each unordered pair once, with stable assignment independent of source ordering',()=>{
  const f=family(),pairs=families(sample,f);expect(pairs.map(x=>x.id)).toEqual(['a-b','a-c','b-c']);
  expect(families([...sample].reverse(),f).map(x=>x.id).sort()).toEqual(pairs.map(x=>x.id).sort());
  expect(sameProfile(f.a,{...f.a,days:[6,5,4,3,2,1,0]})).toBe(true);
 });
 const different:Record<keyof Profile,unknown>={sport:'@water',group:'adult',level:'intro',gender:'female',birthYear:1990,days:[0],after:1,before:1439,budget:100000};
 for(const [field,value] of Object.entries(different))it(`does not collapse assignments when ${field} differs, even if both courses qualify`,()=>{
  const f=family();Object.assign(f.b,{[field]:value});expect(sameProfile(f.a,f.b)).toBe(false);
  expect(families(sample.slice(0,2),f).map(x=>x.id).sort()).toEqual(['a-b','b-a']);
 });
 it('covers all profile fields and preserves saved/cart orientation',()=>{
  const f=family();expect(Object.keys(different).sort()).toEqual(Object.keys(f.a).sort());
  expect(sameFamilySelection(['b','a'],['a','b'],f)).toBe(true);f.b.birthYear=1990;expect(sameFamilySelection(['b','a'],['a','b'],f)).toBe(false);
  expect(sameFamilySelection(['a','b'],['a','b'],f)).toBe(true);
 });
 it('halves unrestricted real combinations without discarding a unique pair',()=>{
  const f=family(),pairs=families(data.courses,f);expect(pairs.length).toBeGreaterThan(0);
  const unrestrictedAssignments=family();unrestrictedAssignments.b.birthYear=1990;
  // Identity comparison is independent of whether birth-range filtering reduces eligibility.
  const allEligible=data.courses.map(c=>({...c,birthRange:null}));
  expect(families(allEligible,unrestrictedAssignments).length).toBe(families(allEligible,f).length*2);
  expect(new Set(pairs.map(p=>[p.a.id,p.b.id].sort().join('|'))).size).toBe(pairs.length);
 });
});
describe('explicit empty-result alternatives',()=>{
 it('offers a real count for unrestricted experience, without rewriting unknown levels or eligibility',()=>{
  const f=initialFilters();Object.assign(f.a,{level:'intro',group:'adult',gender:'female',birthYear:1990});
  const unknown=[course('a',{level:'unknown'})],before=clone(f);expect(results(unknown,f)).toHaveLength(0);
  const suggestions=alternatives(unknown,f);expect(suggestions).toHaveLength(1);expect(suggestions[0]).toMatchObject({id:'level-a',count:1,filters:{a:{level:'all',group:'adult',gender:'female',birthYear:1990}}});
  expect(f).toEqual(before);expect(unknown[0].level).toBe('unknown');
 });
 it('only clears the named person experience, or explicitly both if neither alone works',()=>{
  const f=family();f.a.level=f.b.level='intro';const unknown=[course('a',{level:'unknown'}),course('b',{level:'unknown'})];
  let suggestions=alternatives(unknown,f);expect(suggestions.map(s=>s.id)).toEqual(['level-both']);expect(suggestions[0].count).toBe(1);
  f.b.level='all';suggestions=alternatives(unknown,f);expect(suggestions.map(s=>s.id)).toEqual(['level-a']);expect(suggestions[0].filters.b).toEqual(f.b);
 });
 it('keeps gender, target, birth year and sport on every proposal; no positive results means no proposal',()=>{
  const f=family();Object.assign(f.a,{level:'intro',group:'adult',gender:'female',birthYear:1990,sport:'수영'});f.b=clone(f.a);f.center='bundang';f.sameDays=true;f.maxWait=0;f.totalBudget=100;
  for(const suggestion of alternatives(data.courses,f)){for(const p of ['a','b'] as const)for(const key of ['group','gender','birthYear','sport'] as const)expect(suggestion.filters[p][key]).toEqual(f[p][key]);expect(suggestion.count).toBe(results(data.courses,suggestion.filters).length);}
  expect(alternatives([],f)).toEqual([]);
 });
 it('can relax waiting time or identical weekdays separately, with exact result counts',()=>{
  const f=family();f.sameDays=true;const courses=[course('a',{lessonDays:[0,2]}),course('b')];
  expect(alternatives(courses,f).map(x=>[x.id,x.count])).toEqual([['sameDays',1]]);
  f.sameDays=false;f.maxWait=0;courses[0].startMin=590;
  const options=alternatives(courses,f);expect(options.map(x=>[x.id,x.count])).toEqual([['maxWait',1]]);expect(options[0].filters.sameDays).toBe(false);
 });
 it('returns positive, distinct suggestions with counts matching the exact filters and max three options',()=>{
  const f=initialFilters();f.center='bundang';Object.assign(f.a,{group:'adult',sport:'요가',level:'intro'});
  const suggestions=alternatives(data.courses,f);expect(results(data.courses,f)).toHaveLength(0);expect(suggestions.some(x=>x.id==='level-a')).toBe(true);
  expect(suggestions.length).toBeLessThanOrEqual(3);for(const x of suggestions){expect(x.count).toBeGreaterThan(0);expect(results(data.courses,x.filters).length).toBe(x.count);}
 });
});
