import {useMemo,useState} from 'react';
import {PeopleDetails} from './ConditionFields';
import {clone,results} from './domain';
import {personLabel} from './together';
import {useAppStore} from './store';
import type {Course,Filters,Person} from './types';
import s from './App.module.css';

export default function AdditionalConditions({courses,onApply}:{courses:Course[];onApply:(f:Filters)=>void}){
 const [draft,setDraft]=useState(()=>clone(useAppStore.getState().filters)),[person,setPerson]=useState<Person>('a');
 const count=useMemo(()=>results(courses,draft).length,[courses,draft]);
 const change=(fn:(f:Filters)=>void)=>setDraft(f=>{const next=clone(f);fn(next);return next;});
 const clear=()=>change(f=>{for(const p of (f.mode==='family'?['a','b']:['a']) as Person[]){f[p].gender='all';f[p].birthYear=null;}});
 return <>
  <div className={s.sheetBody}>
   {draft.mode==='family'&&<div className={s.personEditTabs} aria-label="성별·출생연도를 고를 사람">{(['a','b'] as const).map(p=><button aria-pressed={person===p} key={p} onClick={()=>setPerson(p)}>{personLabel(draft,p)}</button>)}</div>}
   <PeopleDetails value={draft} person={person} change={change}/>

  </div>
  <footer className={s.sheetFooter}><p className={s.resultCount} role="status"><strong>{count.toLocaleString()}개</strong>{draft.mode==='family'?' 시간표':' 강좌'}를 볼 수 있어요</p><div className={s.footerButtons}><button className={s.textButton} onClick={clear}>이 조건 지우기</button><button className={s.primary} onClick={()=>onApply(draft)}>조건 적용</button></div></footer>
 </>;
}
