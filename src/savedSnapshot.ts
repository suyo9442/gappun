import type {Course,SavedPlan} from './types';

export const BROWSER_BACKUP_KEY='gappun-before-1-4-v1';
export function backupBrowserState(storage:Pick<Storage,'getItem'|'setItem'>){
 try{
  if(storage.getItem(BROWSER_BACKUP_KEY)===null)storage.setItem(BROWSER_BACKUP_KEY,JSON.stringify({version:1,capturedAt:new Date().toISOString(),saved:storage.getItem('first-exercise-plans'),workspace:storage.getItem('gappun-workspace-v1')}));
  return true;
 }catch{return false;}
}
export function validSnapshotCourse(c:unknown):c is Course{
 if(!c||typeof c!=='object')return false;
 const x=c as Course;
 return ['id','name','center','centerName','month','sport','start','end','sourceUrl'].every(k=>typeof x[k as keyof Course]==='string')&&
  /^\d{4}-(0[1-9]|1[0-2])$/.test(x.month)&&Number.isFinite(x.price)&&x.price>=0&&Number.isFinite(x.startMin)&&Number.isFinite(x.endMin)&&x.startMin>=0&&x.startMin<x.endMin&&x.endMin<=1440&&
  Array.isArray(x.lessonDays)&&x.lessonDays.length>0&&x.lessonDays.every(d=>Number.isInteger(d)&&d>=0&&d<=6)&&Array.isArray(x.groups)&&Array.isArray(x.optionalDays)&&Array.isArray(x.warnings)&&
  /^https:\/\/www\.ksponco\.or\.kr\//.test(x.sourceUrl);
}
export function snapshotFields(courses:Course[],origin:'saved'|'upgrade'='saved'){
 return {snapshotCourses:JSON.parse(JSON.stringify(courses)) as Course[],snapshotCapturedAt:new Date().toISOString(),snapshotOrigin:origin};
}
export function migrateSavedSnapshots(saved:SavedPlan[],courses:Course[]){
 return saved.map(plan=>plan.snapshotCapturedAt?plan:{...plan,...snapshotFields(plan.ids.map(id=>courses.find(c=>c.id===id)).filter((c):c is Course=>!!c),'upgrade')});
}
export function savedCourseChanges(before:Course,all:Course[]){
 // A provider course ID is reusable across months, so never compare across months.
 const current=all.find(c=>c.id===before.id)??(before.apiCourseId?all.filter(c=>c.center===before.center&&c.month===before.month&&c.apiCourseId===before.apiCourseId):[]).filter((_,i,a)=>a.length===1)[0];
 if(!current)return ['현재 목록에 없음'];
 const changes:string[]=[];
 if(before.name!==current.name)changes.push('수업명 변경');
 if(before.lessonDays.join()!==current.lessonDays.join())changes.push('요일 변경');
 if(before.start!==current.start||before.end!==current.end)changes.push('시간 변경');
 if(before.price!==current.price)changes.push('강습비 변경');
 if(before.targetRaw!==current.targetRaw||before.gender!==current.gender||JSON.stringify(before.birthRange)!==JSON.stringify(current.birthRange))changes.push('수강 대상 변경');
 return changes;
}
export function sameSavedVersion(saved:SavedPlan,courses:Course[]){
 if(!saved.snapshotCapturedAt)return true;
 return saved.snapshotCourses?.length===courses.length&&saved.snapshotCourses.every(c=>savedCourseChanges(c,courses).length===0);
}
