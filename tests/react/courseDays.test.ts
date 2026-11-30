import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {titleWeekdays,applyTitleWeekdays} from '../../src/courseDays';
import {parseCatalog} from '../../src/catalog';
import {initialFilters,matches,families} from '../../src/domain';
import {calendarText} from '../../src/calendar';
import type {Catalog} from '../../src/types';
const raw=JSON.parse(readFileSync('dist/data.json','utf8')) as Catalog;
describe('temporary explicit title weekday precedence',()=>{
 it('recognizes explicit weekday groups without treating ordinary words as days',()=>{
  expect(titleWeekdays('골프 06시(월수금)')).toEqual([0,2,4]);
  expect(titleWeekdays('헬스(날씬다이어트.화목)')).toEqual([1,3]);
  expect(titleWeekdays('수영 (일)')).toEqual([6]);
  expect(titleWeekdays('수영 (월요일, 수요일, 금요일)')).toEqual([0,2,4]);
  for(const name of ['골프06시 주5일','어린이 수영','토요일 휴관','수영(토.자유수영)','골프 (1.3주 토요일)','수영 월수금 / 화목'])expect(titleWeekdays(name),name).toBeNull();
 });
 it('preserves original source fields and optional days, never invents free-use days',()=>{
  const c=raw.courses.find(c=>c.name==='골프 06시(월수금)')!,fixed=applyTitleWeekdays(c);
  expect(fixed.lessonDays).toEqual([0,2,4]);expect(fixed.days).toBe(c.days);expect(fixed.optionalDays).toEqual([]);expect(c.lessonDays).toHaveLength(7);
  expect(applyTitleWeekdays({...c,name:'수영(토.자유수영)',lessonDays:[1,3],optionalDays:[5]}).lessonDays).toEqual([1,3]);
 });
 it('loads the same resolved days for filtering, family pairing and calendar export',()=>{
  const data=parseCatalog(raw),c=data.courses.find(c=>c.name==='골프 06시(월수금)')!,f=initialFilters();f.a.days=[0,2,4];expect(matches(c,f.a)).toBe(true);
  f.a.days=[1,3];expect(matches(c,f.a)).toBe(false);
  const other={...c,id:'other',lessonDays:[1,3]};f.mode='family';f.a.days=[0,1,2,3,4,5,6];expect(families([c,other],f)).toHaveLength(0);
  expect(calendarText([c]).match(/BEGIN:VEVENT/g)).toHaveLength(13);
 });
});
