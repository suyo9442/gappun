import {afterEach,describe,it,expect,vi} from 'vitest';
import raw from '../../data/catalog-fallback.json';
import {loadCatalog,parseCatalog} from '../../src/catalog';
import {browsableCourses,stale,families,initialFilters} from '../../src/domain';
const saved=parseCatalog(raw);
afterEach(()=>vi.unstubAllGlobals());
describe('saved catalog browsing',()=>{
 it('keeps dated solo and family results available',()=>{
  const now=Math.max(...saved.liveSources.map(s=>Date.parse(s.observedAt)))+48*3600000;
  expect(stale(saved,now)).toBe(true);
  const courses=browsableCourses(saved,now);
  expect(courses.length).toBeGreaterThan(0);
  expect(families(courses,{...initialFilters(),mode:'family'}).length).toBeGreaterThan(0);
 });
 it('keeps the last recorded month after a month rollover, excluding closed classes',()=>{
  const courses=browsableCourses(saved,Date.parse('2099-02-01'));
  expect(courses.length).toBeGreaterThan(0);expect(courses.every(c=>c.month===saved.courses.map(c=>c.month).sort().at(-1)&&!c.name.includes('폐강'))).toBe(true);
 });
 it.each(['network','empty','invalid','http'])('uses project data on %s failure',async kind=>{
  vi.stubGlobal('fetch',vi.fn(async()=>{if(kind==='network')throw Error('offline');return new Response(kind==='invalid'?'broken':JSON.stringify(kind==='empty'?{...raw,courses:[]}:{}),{status:kind==='http'?503:200});}));
  const result=await loadCatalog();expect(result.courses.length).toBe(saved.courses.length);expect(result.fallbackUsed).toBe(true);expect(result.generatedAt).toBe(raw.generatedAt);
 });
 it('uses fresh data when available again',async()=>{
  const fresh={...raw,snapshotId:'recovered',liveSources:raw.liveSources.map(s=>({...s,observedAt:new Date().toISOString()}))};
  vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify(fresh))));
  expect((await loadCatalog()).snapshotId).toBe('recovered');
 });
 it('does not replace newer dated remote data with an older backup',async()=>{
  const newer={...raw,snapshotId:'newer',liveSources:raw.liveSources.map(s=>({...s,observedAt:new Date(Date.parse(s.observedAt)+86400000).toISOString()}))};
  vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify(newer))));expect((await loadCatalog()).snapshotId).toBe('newer');
 });
});
