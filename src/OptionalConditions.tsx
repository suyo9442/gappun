import {useId,useState} from 'react';
import {ChevronDown,ChevronRight,PlusCircle} from 'lucide-react';
import {dayText,timeText,won} from './domain';
import {personLabel} from './together';
import {useAppStore} from './store';
import type {Section} from './types';
import s from './App.module.css';

export default function OptionalConditions({disabled,open,openPeople}:{disabled:boolean;open:(section:Section)=>void;openPeople:()=>void}){
 const f=useAppStore(x=>x.filters),[expanded,setExpanded]=useState(false),id=useId();
 const family=f.mode==='family',people=family?(['a','b'] as const):(['a'] as const);
 const hasTime=f.a.after!==0||f.a.before!==1440;
 const schedule=[...(f.a.days.length!==7?[dayText(f.a.days)]:[]),...(hasTime?[`${timeText(f.a.after)}–${timeText(f.a.before)}`]:[])].join(' ');
 const budgets=[...(family&&f.totalBudget!==null?[`둘이 합쳐 ${won(f.totalBudget)} 이하`]:[]),...people.flatMap(p=>f[p].budget===null?[]:[`${family?personLabel(f,p)+' ':''}${won(f[p].budget!)} 이하`])];
 const together=[...(f.sameDays?['같은 요일만']:[]),...(f.maxWait!==null?[f.maxWait===0?'서로 기다리지 않음':`최대 ${f.maxWait}분 기다림`]:[])];
 const details=people.flatMap(p=>{const profile=f[p],parts=[profile.gender==='all'?'':profile.gender==='female'?'여성':'남성',profile.birthYear?`${profile.birthYear}년생`:''].filter(Boolean);return parts.length?[`${family?personLabel(f,p)+' · ':''}${parts.join(' · ')}`]:[];});
 const rows=[
  {key:'schedule',label:'요일·시간',value:schedule,action:()=>open('schedule')},
  {key:'budget',label:family?'두 사람 예산':'예산',value:budgets.join(' · '),action:()=>open('budget')},
  {key:'people',label:'성별·출생연도',value:details.join(' / '),action:openPeople},
  ...(family?[{key:'family',label:'함께 다니기',value:together.join(' · '),action:()=>open('family')}]:[])
 ];
 const selected=rows.filter(r=>r.value).map(r=>r.value),summary=selected.slice(0,2).join(' · ')+(selected.length>2?` 외 ${selected.length-2}개`:'');
 return <div className={s.optionalConditions} data-optional-conditions>
  <button type="button" className={s.optionalToggle} data-optional-toggle aria-expanded={expanded} aria-controls={id} onClick={()=>setExpanded(v=>!v)}>
   <PlusCircle size={18} aria-hidden/><span>조건 더 고르기</span><ChevronDown size={18} aria-hidden className={expanded?s.optionalChevronOpen:undefined}/>
  </button>
  {!expanded&&summary&&<p className={s.optionalSummary} data-optional-summary>{summary}</p>}
  <div id={id} hidden={!expanded} className={s.optionalRows}>
   {rows.map(row=><button type="button" key={row.key} className={s.optionalRow} data-optional-condition={row.key} disabled={disabled} onClick={row.action} aria-haspopup="dialog">
    <span className={s.optionalRowLabel}>{row.label}</span><span className={`${s.optionalRowValue} ${row.value?s.optionalSelected:''}`}>{row.value||'선택 안 함'}</span><ChevronRight size={16} aria-hidden/>
   </button>)}
  </div>
 </div>;
}
