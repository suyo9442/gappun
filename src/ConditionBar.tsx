import {Pencil,X} from 'lucide-react';
import {clone,dayText,GROUPS,resetSection,sportLabel,timeText,won} from './domain';
import {filterLabel} from './Filters';
import {personLabel} from './together';
import {useAppStore} from './store';
import type {Filters,Person,Section} from './types';
import s from './App.module.css';
export interface ConditionTag {id:string;label:string;section:Section;person:Person;remove:(f:Filters)=>Filters;}
export function conditionTags(f:Filters):ConditionTag[]{
 const tags:ConditionTag[]=[];
 const add=(id:string,label:string,section:Section,person:Person='a',remove=(f:Filters)=>resetSection(f,section,person))=>tags.push({id,label,section,person,remove});
 if(f.center!=='all')add('center',filterLabel(f,'center'),'center');
 for(const p of (f.mode==='family'?['a','b']:['a']) as Person[]){
  const x=f[p],parts=[x.group!=='all'?(f.mode==='family'?personLabel(f,p):GROUPS[x.group]):'',x.sport!=='all'?sportLabel(x.sport):'',x.level==='intro'?'입문':x.level==='experienced'?'경험자':'',x.gender==='female'?'여성':x.gender==='male'?'남성':'',x.birthYear?x.birthYear+'년생':''].filter(Boolean);
  if(parts.length){if(f.mode==='family'&&x.group==='all')parts.unshift(personLabel(f,p));add(p,parts.join(' · '),'person',p,n=>resetSection(resetSection(resetSection(n,'people',p),'sport',p),'level',p));}
 }
 if(JSON.stringify(resetSection(f,'schedule'))!==JSON.stringify(f)){
  const days=f.a.days.length===7?'매일':dayText(f.a.days),hours=f.a.after||f.a.before<1440?' '+timeText(f.a.after)+'–'+timeText(f.a.before):'';
  add('schedule',days+hours,'schedule');
 }
 for(const p of (f.mode==='family'?['a','b']:['a']) as Person[])if(f[p].budget!==null)add(p+'budget',(f.mode==='family'?personLabel(f,p)+' ':'')+won(f[p].budget!)+' 이하','budget',p,n=>{const next=clone(n);next[p].budget=null;return next;});
 if(f.mode==='family'){
  if(f.totalBudget!==null)add('totalBudget','둘이 합쳐 '+won(f.totalBudget)+' 이하','budget','a',n=>({...n,totalBudget:null}));
  if(f.sameDays)add('sameDays','같은 요일만','family','a',n=>({...n,sameDays:false}));
  if(f.maxWait!==null)add('maxWait',f.maxWait===0?'기다림 없이':f.maxWait+'분까지 기다림','family','a',n=>({...n,maxWait:null}));
 }
 return tags;
}
type Open=(section:Section,p?:Person)=>void;
export default function ConditionBar({open}:{open:Open}){
 const filters=useAppStore(x=>x.filters),apply=useAppStore(x=>x.apply),tags=conditionTags(filters);
 if(!tags.length)return null;
 return <div className={s.conditionBar} aria-label="선택한 조건" id="condition-bar">
  {tags.map(tag=><div key={tag.id} className={s.editableCondition} data-condition={tag.id}>
   <button className={s.conditionEdit} aria-label={tag.label+' 조건 수정'} onClick={()=>open(tag.section,tag.person)}><span>{tag.label}</span><Pencil size={12} aria-hidden/></button>
   <button className={s.conditionRemove} aria-label={tag.label+' 조건 해제'} onClick={()=>{apply(tag.remove(filters));requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('[data-optional-toggle]')?.focus({preventScroll:true}));}}><X size={14} aria-hidden/></button>
  </div>)}
 </div>;
}
