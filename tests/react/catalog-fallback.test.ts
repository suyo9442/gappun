import {afterEach,describe,it,expect,vi} from 'vitest';
import raw from '../../data/catalog-fallback.json';
import {loadCatalog,parseCatalog} from '../../src/catalog';
import {browsableCourses,stale,families,initialFilters} from '../../src/domain';
const saved=parseCatalog(raw);
afterEach(()=>vi.unstubAllGlobals());
describe('saved catalog browsing',()=>{
 it('keeps dated solo and family results available',()=>{
  const now=Date.parse('2026-12-08T12:00:00+09:00');
  expect(stale(saved,now)).toBe(true);
  const courses=browsableCourses(saved,now);
  expect(courses.length).toBe(1066);
  expect(families(courses,{...initialFilters(),mode:'family'}).length).toBeGreaterThan(0);
 });
 it('keeps the last recorded month after a month rollover, excluding closed classes',()=>{
  const courses=browsableCourses(saved,Date.parse('2027-02-01'));
  expect(courses.length).toBeGreaterThan(0);expect(courses.every(c=>c.month==='2026-12'&&!c.name.includes('폐강'))).toBe(true);
 });
 it.each(['network','empty','invalid','http'])('uses project data on %s failure',async kind=>{
  vi.stubGlobal('fetch',vi.fn(async()=>{if(kind==='network')throw Error('offline');return new Response(kind==='invalid'?'broken':JSON.stringify(kind==='empty'?{...raw,courses:[]}:{}),{status:kind==='http'?503:200});}));
  const result=await loadCatalog();expect(result.courses.length).toBe(1066);expect(result.fallbackUsed).toBe(true);expect(result.generatedAt).toBe(raw.generatedAt);
 });
 it('uses fresh data when available again',async()=>{
  const fresh={...raw,snapshotId:'recovered',liveSources:raw.liveSources.map(s=>({...s,observedAt:new Date().toISOString()}))};
  vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify(fresh))));
  expect((await loadCatalog()).snapshotId).toBe('recovered');
 });
 it('does not replace newer dated remote data with an older backup',async()=>{
  const newer={...raw,snapshotId:'newer',liveSources:raw.liveSources.map(s=>({...s,observedAt:'2026-12-01T12:00:00+09:00'}))};
  vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify(newer))));expect((await loadCatalog()).snapshotId).toBe('newer');
 });
});
