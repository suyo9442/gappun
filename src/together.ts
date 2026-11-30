import {GROUPS} from './domain';
import type {Course,Filters,Person} from './types';
export function personLabel(f:Filters,p:Person){
 const group=f[p].group;if(group==='all')return p==='a'?'첫 번째 사람':'두 번째 사람';
 const label=GROUPS[group];return f.a.group===f.b.group?label+(p==='a'?' 1':' 2'):label;
}
export function coursePeople(courses:Course[]):[string,string]{
 const target=(c:Course|undefined)=>c?.groups.length?c.groups.map(g=>GROUPS[g]).join('·'):'수강 대상 확인 필요';
 return [target(courses[0]),target(courses[1])];
}
