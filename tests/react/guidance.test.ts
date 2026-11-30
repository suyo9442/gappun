import {it,expect,beforeEach} from 'vitest';
import {readFileSync} from 'node:fs';
import {reviewed,guidanceVerified,verifiedClosures,type GuidanceState} from '../../src/guidance';
import {calendarText} from '../../src/calendar';
import {initialFilters,matches,topics} from '../../src/domain';
import {currentQuestion,useAppStore} from '../../src/store';
import {curriculumSummary} from '../../src/CurriculumGuide';
import type {Course} from '../../src/types';
const rows=JSON.parse(readFileSync('dist/data.json','utf8')).courses as Course[];
const c=rows.find(c=>c.center==='swimming'&&c.lessonDays.includes(4)&&c.level==='experienced')!;
const now=Date.parse('2026-11-27T10:00:00Z');
const state=():GuidanceState=>({sources:Object.fromEntries(Object.entries(reviewed.sources).map(([k,v])=>[k,{status:'verified',reviewHash:v.sha256,checkedAt:new Date(now).toISOString()}])),tennis:{status:'unavailable',checkedAt:new Date(now).toISOString(),rows:[]}});
beforeEach(()=>useAppStore.setState({filters:initialFilters(),answered:[],question:null}));
it('reviewing fully answered questions moves exactly one step and preserves other answers',()=>{
 const f=initialFilters();f.center='@songpa';f.a.sport='수영';f.a.group='adult';f.a.level='intro';f.a.budget=100000;
 useAppStore.setState({filters:f,answered:topics(f),question:'region'});
 useAppStore.getState().answer('region','all');expect(useAppStore.getState().question).toBe('region');
 for(const [i,topic] of topics(f).entries()){
  expect(currentQuestion(useAppStore.getState().filters,useAppStore.getState().answered,useAppStore.getState().question)).toBe(topic);
  useAppStore.getState().next(topic);expect(useAppStore.getState().question).toBe(topics(f)[i+1]??'region');
 }
 expect(useAppStore.getState().filters.a).toEqual(f.a);
});
it('no preference resets only its question and never advances',()=>{
 const f=initialFilters();f.center='ilsan';f.a.sport='수영';f.a.group='adult';f.a.gender='female';f.a.birthYear=1988;f.a.days=[0];f.a.after=600;f.a.budget=70000;
 useAppStore.setState({filters:f,question:'a.group'});useAppStore.getState().answer('a.group','all');
 expect(useAppStore.getState().filters.a).toMatchObject({group:'all',gender:'female',birthYear:1988,sport:'수영',budget:70000});
 useAppStore.getState().answer('schedule','all');expect(useAppStore.getState().filters.a.days).toEqual([0,1,2,3,4,5,6]);expect(useAppStore.getState().question).toBe('schedule');expect(useAppStore.getState().filters.center).toBe('ilsan');
});
it('changed, expired, future-dated, and differently reviewed facts fail closed',()=>{
 const s=state();expect(guidanceVerified(s,'swim-dec',now)).toBe(true);
 expect(guidanceVerified(s,'swim-dec',now+26*3600000)).toBe(false);expect(guidanceVerified(s,'swim-dec',now-1)).toBe(false);
 s.sources['swim-dec'].reviewHash='other';expect(guidanceVerified(s,'swim-dec',now)).toBe(false);
 s.sources['swim-dec'].reviewHash=reviewed.sources['swim-dec'].sha256;s.sources['swim-dec'].status='changed';expect(verifiedClosures([c],s,now)).toEqual([]);
});
it('calendar excludes only verified center/month closures and labels every event tentative',()=>{
 const closures=verifiedClosures([c],state(),now).map(x=>({...x,sourceUrl:reviewed.sources[x.source as keyof typeof reviewed.sources].url}));
 const text=calendarText([c],closures);expect(text).not.toContain('DTSTART:20261225');expect(text).toContain('STATUS:TENTATIVE');expect(text).toContain('TRANSP:TRANSPARENT');expect(text).toContain('SUMMARY:비교');
 expect(calendarText([c])).toContain('DTSTART:20261225');expect(calendarText([{...c,level:'self'}],closures)).toContain('DTSTART:20261225');
 const other={...c,center:'olympic'};expect(calendarText([other],closures)).toContain('DTSTART:20261225');
 const next={...c,month:'2027-12'};expect(calendarText([next],closures).match(/BEGIN:VEVENT/g)?.length).toBe(calendarText([next]).match(/BEGIN:VEVENT/g)?.length);
});
it('program guides stay separate from schedule/course matches',()=>{
 expect(reviewed.centers.map(c=>c.id)).toEqual(['tennis','soccer']);
 expect(rows.filter(c=>['tennis','soccer'].includes(c.center))).toEqual([]);
});
it('beginner titles alone do not qualify every sport; reviewed skating and explicit entry classes do',()=>{
 const f=initialFilters();f.a.level='intro';
 const ambiguous={...c,level:'beginner' as const,sport:'골프'};expect(matches(ambiguous,f.a)).toBe(false);
 const skate={...ambiguous,center:'bundang',sport:'스케이트'};expect(matches(skate,f.a)).toBe(true);expect(matches({...skate,curriculumVerified:false},f.a)).toBe(false);
 expect(curriculumSummary({...c,name:'수영 신기초',sport:'수영'})).toContain('물에 적응');expect(curriculumSummary({...c,name:'수영 초급1',sport:'수영'})).toContain('자유형 팔 꺾기');
});
