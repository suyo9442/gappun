import {useEffect,useState} from 'react';
import {DAYS,timeText,won} from './domain';
import {personLabel} from './together';
import type {Filters,Person} from './types';
import s from './App.module.css';
type Props={value:Filters;change:(fn:(f:Filters)=>void)=>void;disabled?:boolean};
export function PeopleDetails({value,person,change,disabled=false}:{person:Person}&Props){
 const profile=value[person],who=value.mode==='family'?personLabel(value,person):'나';
 const [year,setYear]=useState(String(profile.birthYear??''));
 useEffect(()=>setYear(String(profile.birthYear??'')),[profile.birthYear,person]);
 const invalid=year!==''&&(!/^\d{4}$/.test(year)||Number(year)<1920||Number(year)>new Date().getFullYear());
 return <div className={s.inlineFields}>
  <label>성별<select aria-label={who+' 성별'} disabled={disabled} value={profile.gender} onChange={e=>change(f=>f[person].gender=e.target.value as typeof profile.gender)}><option value="all">선택 안 함</option><option value="female">여성</option><option value="male">남성</option></select></label>
  <label>출생연도<input aria-label={who+' 출생연도'} inputMode="numeric" maxLength={4} placeholder="예: 2016" disabled={disabled} value={year} aria-invalid={invalid} onChange={e=>{const next=e.target.value.replace(/\D/g,'');setYear(next);if(!next||next.length===4&&+next>=1920&&+next<=new Date().getFullYear())change(f=>f[person].birthYear=next?+next:null);}} onBlur={()=>{if(invalid)setYear(String(profile.birthYear??''));}}/></label>
  {invalid&&<p className={s.inlineFieldHint} role="status">출생연도를 확인해 주세요</p>}
 </div>;
}
export function ScheduleFields({value,change,disabled=false}:Props){
 const [error,setError]=useState('');
 const updateTime=(kind:'after'|'before',text:string)=>{
  if(!text)return;
  const [h,m]=text.split(':').map(Number),v=h*60+m;
  if(kind==='after'?v>=value.a.before:v<=value.a.after){setError('마치는 시간을 시작 시간보다 늦게 골라주세요');return;}
  setError('');change(f=>{f.a[kind]=v;f.b[kind]=v;});
 };
 return <><div className={s.days}>{DAYS.map((day,i)=><button key={day} disabled={disabled} aria-label={day+'요일'} aria-pressed={value.a.days.includes(i)} onClick={()=>change(f=>{const days=f.a.days.includes(i)?f.a.days.filter(x=>x!==i):[...f.a.days,i].sort();if(days.length){f.a.days=days;f.b.days=[...days];}})}>{day}</button>)}</div>
  <div className={s.inlineFields}><label>시작 가능 시간<input type="time" aria-label="시작 가능 시간" disabled={disabled} value={timeText(value.a.after)} onChange={e=>updateTime('after',e.target.value)}/></label>
  <label>마쳐야 할 시간<input type="time" aria-label="마쳐야 할 시간" disabled={disabled} value={timeText(Math.min(1439,value.a.before))} onChange={e=>updateTime('before',e.target.value)}/></label>{error&&<p className={s.inlineFieldHint} role="status">{error}</p>}</div>
 </>;
}
export function BudgetFields({value,change,disabled=false,individualOnly=false,sharedOnly=false}:Props&{individualOnly?:boolean;sharedOnly?:boolean}){
 const choose=(selected:number|null,onPick:(n:number|null)=>void,amounts=[50000,70000,100000,150000,300000])=><div className={s.choiceGrid}>{[...amounts,null].map(n=><button key={n??'all'} className={`${s.choice} ${selected===n?s.chosen:''}`} aria-pressed={selected===n} disabled={disabled} onClick={()=>onPick(n)}>{n===null?'선택 안 함':won(n)+' 이하'}</button>)}</div>;
 return <>{!individualOnly&&value.mode==='family'&&<><h3>둘이 합쳐 한 달에</h3>{choose(value.totalBudget,n=>change(f=>f.totalBudget=n),[100000,150000,200000,300000])}</>}{!sharedOnly&&(value.mode==='family'?<details className={s.questionDisclosure} open={value.a.budget!==null||value.b.budget!==null||undefined}><summary>각자 예산도 정하기</summary>{(['a','b'] as const).map(p=><section className={s.profile} key={p}><h3>{personLabel(value,p)} 월 예산</h3>{choose(value[p].budget,n=>change(f=>f[p].budget=n))}</section>)}</details>:<section className={s.profile}>{choose(value.a.budget,n=>change(f=>f.a.budget=n))}</section>)}</>;
}
export function FamilyFields({value,change,disabled=false}:Props){return <>
 <h3>같은 요일에 다닐까요?</h3><div className={s.choiceGrid}>{[true,false].map(v=><button key={String(v)} disabled={disabled} className={`${s.choice} ${value.sameDays===v?s.chosen:''}`} aria-pressed={value.sameDays===v} onClick={()=>change(f=>f.sameDays=v)}>{v?'같은 요일만':'선택 안 함'}</button>)}</div>
 <h3 className={s.sectionHeading}>얼마나 기다릴 수 있나요?</h3><div className={s.choiceGrid}>{[0,15,30,60,null].map(v=><button key={v??'all'} disabled={disabled} className={`${s.choice} ${value.maxWait===v?s.chosen:''}`} aria-pressed={value.maxWait===v} onClick={()=>change(f=>f.maxWait=v)}>{v===null?'선택 안 함':v===0?'기다림 없이':v+'분까지'}</button>)}</div>
 </>;}
