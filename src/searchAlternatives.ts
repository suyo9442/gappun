import {clone,resetSection,results} from './domain';
import {personLabel} from './together';
import type {Course,Filters,Person} from './types';

export interface SearchAlternative {id:string;label:string;filters:Filters;count:number;}
export function alternatives(courses:Course[],f:Filters):SearchAlternative[]{
 const candidates:Omit<SearchAlternative,'count'>[]=[],family=f.mode==='family';
 const add=(id:string,label:string,filters:Filters)=>{if(JSON.stringify(filters)!==JSON.stringify(f))candidates.push({id,label,filters});};
 const people:Person[]=family?['a','b']:['a'];
 for(const p of people)if(f[p].level!=='all')add('level-'+p,(family?personLabel(f,p)+' · ':'')+'경험 선택 안 함',resetSection(f,'level',p));
 add('center','모든 센터에서 찾기',resetSection(f,'center'));
 add('schedule','요일·시간 넓히기',resetSection(f,'schedule'));
 add('budget','예산 제한 풀기',resetSection(f,'budget'));
 if(family){
  if(f.sameDays)add('sameDays','다른 요일도 함께 보기',{...clone(f),sameDays:false});
  if(f.maxWait!==null)add('maxWait','기다리는 시간 제한 풀기',{...clone(f),maxWait:null});
 }
 const found=candidates.map(c=>({...c,count:results(courses,c.filters).length})).filter(c=>c.count>0);
 // Relax both experience filters only when neither person's change alone helps.
 if(family&&f.a.level!=='all'&&f.b.level!=='all'&&!found.some(c=>c.id.startsWith('level-'))){
  const filters=resetSection(resetSection(f,'level','a'),'level','b'),count=results(courses,filters).length;
  if(count)found.push({id:'level-both',label:'두 사람 경험 선택 안 함',filters,count});
 }
 return found.slice(0,3);
}
