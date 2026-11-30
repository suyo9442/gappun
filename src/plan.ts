import type {Course, SavedPlan} from './types';
export function coursesOverlap(a:Course,b:Course){
 return a.month===b.month&&a.lessonDays.some(d=>b.lessonDays.includes(d))&&a.startMin<b.endMin&&b.startMin<a.endMin;
}
export function conflictsFor(course:Course,plan:Course[]){return plan.filter(c=>c.id!==course.id&&coursesOverlap(c,course));}
export function planHasConflicts(plan:Course[]){return plan.some((c,i)=>plan.slice(i+1).some(other=>coursesOverlap(c,other)));}
export function savedMode(plan:SavedPlan){return plan.mode??(plan.ids.length===2?'family':'solo');}
export function savedPlanKey(plan:SavedPlan){return JSON.stringify([plan.date??'',plan.ids]);}
