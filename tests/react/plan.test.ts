import {beforeEach,describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {conflictsFor,coursesOverlap,planHasConflicts,savedMode} from '../../src/plan';
import {useAppStore,restoreModePlan} from '../../src/store';
import {initialFilters} from '../../src/domain';
import type {Course} from '../../src/types';
const sample=JSON.parse(readFileSync('dist/data.json','utf8')).courses[0] as Course;
describe('solo multi-course timetable',()=>{
 beforeEach(()=>useAppStore.setState({filters:initialFilters(),planIds:[],soloPlanIds:[],familyPlanIds:[]}));
 it('blocks actual overlap, not a whole occupied weekday',()=>{
  const a={...sample,lessonDays:[0,2],startMin:600,endMin:650};
  expect(coursesOverlap(a,{...a,id:'b',startMin:649,endMin:700})).toBe(true);
  expect(coursesOverlap(a,{...a,id:'b',startMin:650,endMin:700})).toBe(false);
  expect(coursesOverlap(a,{...a,id:'b',lessonDays:[1,3]})).toBe(false);
  expect(coursesOverlap(a,{...a,id:'b',month:'2027-01'})).toBe(false);
  expect(coursesOverlap(a,{...a,id:'b',center:'other'})).toBe(true);
  expect(conflictsFor(a,[a])).toEqual([]);
 });
 it('optional free-use days are not obligatory conflicts',()=>{
  const a={...sample,lessonDays:[0],optionalDays:[5]},b={...sample,id:'b',lessonDays:[5]};expect(planHasConflicts([a,b])).toBe(false);
 });
 it('switching modes preserves each cart and removal undo targets the original mode',()=>{
  const store=useAppStore.getState();store.setPlan(['a','b','a']);expect(useAppStore.getState().planIds).toEqual(['a','b']);
  store.mode('family');store.setPlan(['parent','child']);store.mode('solo');expect(useAppStore.getState().planIds).toEqual(['a','b']);
  store.mode('family');restoreModePlan('solo',['a']);expect(useAppStore.getState().planIds).toEqual(['parent','child']);store.mode('solo');expect(useAppStore.getState().planIds).toEqual(['a']);
 });
 it('two solo courses stay solo after saving while old family saves still restore',()=>{
  const old={ids:['a','b'],names:['A','B'],center:'센터',month:'2026-12',date:''};
  expect(savedMode(old)).toBe('family');expect(savedMode({...old,mode:'solo'})).toBe('solo');
 });
});
