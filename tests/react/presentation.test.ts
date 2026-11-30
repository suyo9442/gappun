import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {courseTitle,weekdayNames} from '../../src/coursePresentation';
import type {Catalog} from '../../src/types';
const catalog=JSON.parse(readFileSync('dist/data.json','utf8')) as Catalog;
describe('course labels preserve eligibility while separating day information',()=>{
 it('preserves the exact original title including time and weekdays',()=>{
  const c=catalog.courses.find(c=>c.name.includes('TRX (월수금)'))!;
  expect(courseTitle(c)).toBe(c.name);
  expect(weekdayNames(c.lessonDays)).toEqual(['월요일','수요일','금요일']);
 });
 it('keeps free-swim, equipment and age restrictions in the original name',()=>{
  const c=catalog.courses.find(c=>c.name.includes('(토.자유수영)'))!;
  expect(courseTitle(c)).toContain('(토.자유수영)');
  const skating=catalog.courses.find(c=>c.name.includes('16세이상'))!;
  expect(courseTitle(skating)).toContain('16세이상');
 });
 it('does not remove a weekday group conflicting with the structured days',()=>{
  const c={...catalog.courses[0],name:'수영 (목)',lessonDays:[0,2,4]};
  expect(courseTitle(c)).toBe('수영 (목)');
 });
});
