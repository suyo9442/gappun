import {useState} from 'react';
import {Bookmark,Download,Plus,Printer,X} from 'lucide-react';
import type {Catalog,Course,SavedPlan} from './types';
import type {Notify} from './CourseViews';
import {useAppStore,restoreModePlan} from './store';
import {DAYS,dayText,won} from './domain';
import {conflictsFor,planHasConflicts,savedMode} from './plan';
import CalendarExport from './CalendarExport';
import s from './App.module.css';
import {PAGE_LABELS} from './navigationCopy';
import EmptyPlan from './EmptyPlan';
import {courseMonthText} from './coursePresentation';
import {snapshotFields,sameSavedVersion} from './savedSnapshot';
export default function SoloPlan({data,courses,notify,find}:{data?:Catalog;courses:Course[];notify:Notify;find:()=>void}){
 const ids=useAppStore(x=>x.planIds),setPlan=useAppStore(x=>x.setPlan);
 const [selectedMonth,setMonth]=useState(''),[selectedDay,setDay]=useState<number|null>(null);
 const plan=ids.map(id=>data?.courses.find(c=>c.id===id)).filter((c):c is Course=>!!c);
 const months=[...new Set(plan.map(c=>c.month))].sort(),month=months.includes(selectedMonth)?selectedMonth:months[0];
 const monthly=plan.filter(c=>c.month===month),days=[...new Set(monthly.flatMap(c=>c.lessonDays))].sort();
 const day=selectedDay!==null&&days.includes(selectedDay)?selectedDay:days[0];
 const daily=monthly.filter(c=>c.lessonDays.includes(day)).sort((a,b)=>a.startMin-b.startMin);
 const missing=ids.filter(id=>!plan.some(c=>c.id===id)),expired=plan.some(c=>!courses.some(fresh=>fresh.id===c.id));
 const valid=plan.length>0&&!missing.length&&!expired&&!planHasConflicts(plan);
 const remove=(id:string)=>{const old=[...ids];setPlan(ids.filter(x=>x!==id));notify('강좌를 뺐어요',()=>restoreModePlan('solo',old));};
 const save=()=>{
  if(!valid)return;const state=useAppStore.getState();
  if(state.saved.some(x=>savedMode(x)==='solo'&&[...x.ids].sort().join('|')===[...ids].sort().join('|')&&sameSavedVersion(x,plan))){notify('이미 저장한 시간표예요',undefined,'saved');return;}
  const old=state.saved,item:SavedPlan={mode:'solo',ids:[...ids],date:new Date().toISOString(),names:plan.map(c=>c.name),center:[...new Set(plan.map(c=>c.centerName))].join(' · '),month:months.join(' · '),...snapshotFields(plan)};
  if(state.save([item,...old]))notify('시간표를 저장했어요',()=>{if(!useAppStore.getState().save(old))notify('저장을 되돌리지 못했어요');},'saved');
  else notify('시간표를 저장하지 못했어요. 캘린더 파일로 받아주세요.');
 };
 if(!ids.length)return <EmptyPlan find={find}/>;
 return <>
  <div className={s.pageHeading}><h1>{PAGE_LABELS.plan} <span className={s.planCount}>{ids.length}</span></h1><button className={s.textButton} onClick={()=>{const old=[...ids];setPlan([]);notify('담은 강좌를 비웠어요',()=>restoreModePlan('solo',old));}}>비우기</button></div>
  {months.length>1?<label className={s.field}>수강월<select aria-label="시간표 월" value={month} onChange={e=>{setMonth(e.target.value);setDay(null);}}>{months.map(m=><option key={m} value={m}>{courseMonthText(m)}</option>)}</select></label>:<p className={s.meta}>수강월 {courseMonthText(month)}</p>}
  {(expired||missing.length>0)&&<p className={s.caution} role="status">현재 목록에서 확인할 수 없는 수업이 있어요. 강좌를 다시 찾아주세요.</p>}
  {planHasConflicts(plan)&&<p className={s.caution} role="status">시간이 겹치는 수업을 빼주세요</p>}
  {monthly.length>0&&<>
   <div className={s.agendaDays} aria-label="시간표 요일">{DAYS.map((label,d)=><button key={label} disabled={!days.includes(d)} aria-label={label+'요일 시간표'} aria-pressed={d===day} onClick={()=>setDay(d)}><span>{label}</span><small>{monthly.filter(c=>c.lessonDays.includes(d)).length||'—'}</small></button>)}</div>
   <div className={s.agenda} aria-label="오늘의 수업">{daily.map(c=><article key={c.id} className={s.agendaItem}><div className={s.agendaTime}><strong>{c.start}</strong><span>{c.end}</span></div><div className={s.agendaBody}><h3>{c.name}</h3><p>{c.centerName}</p>{conflictsFor(c,plan).length>0&&<span className={s.warningBadge}>시간 겹침</span>}</div><button className={s.iconButton} aria-label={c.name+' 담은 강좌에서 빼기'} onClick={()=>remove(c.id)}><X size={18} aria-hidden/></button></article>)}</div>
   <div className={s.cost}><p><strong>월 합계</strong><strong>{won(monthly.reduce((n,c)=>n+c.price,0))}</strong></p></div>
  </>}
  <div className={s.pageHeading}><h2>담은 강좌 {ids.length}개</h2><button className={s.textButton} onClick={find}><Plus size={16} aria-hidden/>더 담기</button></div>
  <div className={s.planCourses}>{plan.map(c=><article key={c.id} data-plan-course={c.id}><div><h3>{c.name}</h3><p>{c.centerName} · {courseMonthText(c.month)} 수업</p><p>{dayText(c.lessonDays)} {c.start}–{c.end}</p><strong>{won(c.price)}</strong></div><button className={s.textButton} onClick={()=>remove(c.id)} aria-label={c.name+' 담은 강좌에서 빼기'}>빼기</button></article>)}{missing.map(id=><article key={id}><span>목록에서 찾을 수 없는 강좌</span><button className={s.textButton} onClick={()=>remove(id)}>빼기</button></article>)}</div>
  <button className={`${s.primary} ${s.full}`} disabled={!valid} onClick={save}><Bookmark size={18} aria-hidden/>시간표 저장하기</button>
  <CalendarExport courses={plan} disabled={!valid}/>
 </>;
}
