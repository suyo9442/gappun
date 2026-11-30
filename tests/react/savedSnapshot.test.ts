import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {snapshotFields,migrateSavedSnapshots,savedCourseChanges,backupBrowserState,BROWSER_BACKUP_KEY,validSnapshotCourse} from '../../src/savedSnapshot';
import {readSaved} from '../../src/store';
import type {Course,SavedPlan} from '../../src/types';
const sample=JSON.parse(readFileSync('dist/data.json','utf8')).courses[0] as Course;
const saved:SavedPlan={ids:[sample.id],names:[sample.name],center:sample.centerName,month:sample.month,date:'2026-11-26',mode:'solo'};
describe('immutable timetable snapshots',()=>{
 it('copies courses and reports changes without modifying the saved version',()=>{
  const source=structuredClone(sample),snapshot=snapshotFields([source]);source.price+=5000;source.lessonDays=[6];
  expect(snapshot.snapshotCourses[0].price).toBe(sample.price);
  expect(savedCourseChanges(snapshot.snapshotCourses[0],[source])).toContain('강습비 변경');
  expect(savedCourseChanges(snapshot.snapshotCourses[0],[])).toEqual(['현재 목록에 없음']);
 });
 it('migrates legacy plans once and never invents missing course information',()=>{
  const plans=migrateSavedSnapshots([saved,{...saved,ids:['missing'],names:['old class']}],[sample]);
  expect(plans[0].snapshotOrigin).toBe('upgrade');expect(plans[1].snapshotCourses).toEqual([]);
  expect(migrateSavedSnapshots(plans,[{...sample,price:1}])[0]).toBe(plans[0]);
 });
 it('backs up original storage only once and refuses a failed backup',()=>{
  const data=new Map([['first-exercise-plans','original'],['gappun-workspace-v1','workspace']]);
  const storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};
  expect(backupBrowserState(storage)).toBe(true);data.set('first-exercise-plans','changed');backupBrowserState(storage);
  expect(JSON.parse(data.get(BROWSER_BACKUP_KEY)!).saved).toBe('original');
  expect(backupBrowserState({getItem:()=>null,setItem:()=>{throw Error();}})).toBe(false);
 });
 it('rejects damaged snapshots while retaining the saved name',()=>{
  expect(validSnapshotCourse({...sample,lessonDays:[9]})).toBe(false);
  const restored=readSaved({getItem:()=>JSON.stringify([{...saved,snapshotCapturedAt:'2026-11-27',snapshotCourses:[{...sample,startMin:NaN}]}])});
  expect(restored[0].names).toEqual(saved.names);expect(restored[0].snapshotCourses).toEqual([]);
 });
 it('never matches a provider course ID to another month or an ambiguous class',()=>{
  const before={...sample,apiCourseId:'same'};
  expect(savedCourseChanges(before,[{...before,id:'changed',month:'2027-01'}])).toEqual(['현재 목록에 없음']);
  expect(savedCourseChanges(before,[{...before,id:'changed',price:1}])).toEqual(['강습비 변경']);
  expect(savedCourseChanges(before,[{...before,id:'a'},{...before,id:'b'}])).toEqual(['현재 목록에 없음']);
 });
});
