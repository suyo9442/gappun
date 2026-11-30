import {useState} from 'react';
import {Download,Printer} from 'lucide-react';
import type {Catalog,Course} from './types';
import {useAppStore} from './store';
import {savedMode,savedPlanKey} from './plan';
import {DAYS,dayText,won} from './domain';
import {coursePeople} from './together';
import {TogetherTimes,WaitTag} from './TogetherCard';
import CalendarExport from './CalendarExport';
import s from './App.module.css';
import {courseMonthText} from './coursePresentation';
import {savedCourseChanges} from './savedSnapshot';

export default function SavedPlanDetail({planKey,data,courses}:{planKey:string;data:Catalog;courses:Course[]}){
 const saved=useAppStore(state=>state.saved.find(item=>savedPlanKey(item)===planKey));
 const [selectedMonth,setMonth]=useState(''),[selectedDay,setDay]=useState<number|null>(null);
 if(!saved)return <div className={s.empty}><h2>시간표를 찾을 수 없어요</h2><p>저장한 시간표 목록에서 다시 선택해 주세요.</p></div>;

 const entries=saved.ids.map((id,index)=>({id,index,course:saved.snapshotCapturedAt?saved.snapshotCourses?.find(c=>c.id===id):data.courses.find(c=>c.id===id)}));
 const plan=entries.map(entry=>entry.course).filter((c):c is Course=>!!c);
 const missing=entries.filter(entry=>!entry.course);
 const available=plan.length>0&&!missing.length;
 const changes=courses.length&&saved.snapshotCapturedAt?plan.flatMap(c=>{const labels=savedCourseChanges(c,courses);return labels.length?[{course:c,labels}]:[];}):[];
 const family=savedMode(saved)==='family';
 const labels=saved.people??entries.map(entry=>entry.course?coursePeople([entry.course])[0]:'수강 대상 확인 필요');
 const label=(c:Course)=>labels[saved.ids.indexOf(c.id)]??'수강 대상 확인 필요';
 const months=[...new Set(plan.map(c=>c.month))].sort();
 const month=months.includes(selectedMonth)?selectedMonth:months[0];
 const monthly=plan.filter(c=>c.month===month);
 const days=[...new Set(monthly.flatMap(c=>c.lessonDays))].sort();
 const day=selectedDay!==null&&days.includes(selectedDay)?selectedDay:
  (family?days.find(d=>monthly.every(c=>c.lessonDays.includes(d))):undefined)??days[0];
 const daily=monthly.filter(c=>c.lessonDays.includes(day));
 const wait=daily.length===2?Math.max(...daily.map(c=>c.endMin))-Math.min(...daily.map(c=>c.startMin))-Math.min(...daily.map(c=>c.endMin-c.startMin)):0;
 return <>
  <div className={s.savedSummary}><p className={s.meta}>{saved.center}</p><span className={s.savedMode}>{family?'함께 운동':'혼자 운동'}</span></div>
  {months.length>1?<label className={s.field}>수강월<select aria-label="시간표 월" value={month} onChange={event=>{setMonth(event.target.value);setDay(null);}}>{months.map(value=><option key={value} value={value}>{courseMonthText(value)}</option>)}</select></label>:<p className={s.meta}>수강월 {courseMonthText(month||saved.month)}</p>}
  {saved.snapshotOrigin==='upgrade'&&<p className={s.meta}>이전에 저장한 시간표는 {new Date(saved.snapshotCapturedAt!).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})} 확인한 수업 정보로 보관했어요.</p>}
  {!available&&<p className={s.caution} role="status">수업 정보를 확인할 수 없는 항목은 이름만 보관했어요.</p>}
  {!courses.length&&<p className={s.caution}>저장한 내용이에요. 최신 수업 정보는 아직 확인하지 못했어요.</p>}
  {!!changes.length&&<details className={s.changeNotice} open><summary>저장 후 달라진 수업 {changes.length}개</summary><p>시간표에는 저장한 내용을 그대로 보여드려요.</p>{changes.map(({course,labels})=><div key={course.id}><strong>{course.name}</strong><p>{labels.join(' · ')}</p><a href={course.sourceUrl} target="_blank" rel="noopener">현재 수업 확인</a></div>)}</details>}
  {monthly.length>0&&<>
   <div className={s.agendaDays} aria-label="시간표 요일">{DAYS.map((name,d)=><button key={name} disabled={!days.includes(d)} aria-label={name+'요일 시간표'} aria-pressed={d===day} onClick={()=>setDay(d)}><span>{name}</span><small>{monthly.filter(c=>c.lessonDays.includes(d)).length||'—'}</small></button>)}</div>
   {family?<>
    <TogetherTimes courses={daily} labels={daily.map(label)} colors={daily.map(c=>saved.ids.indexOf(c.id))}/>
    <div className={s.togetherSummary}>{daily.length===2?<div className={s.scheduleTags}><WaitTag minutes={wait}/></div>:<p>이날은 한 사람만 운동해요</p>}</div>
   </>:<div className={s.agenda} aria-label="오늘의 수업">{[...daily].sort((a,b)=>a.startMin-b.startMin).map(c=><article className={s.agendaItem} key={c.id}><div className={s.agendaTime}><strong>{c.start}</strong><span>{c.end}</span></div><div className={s.agendaBody}><h3>{c.name}</h3><p>{c.centerName}</p></div></article>)}</div>}
   {!missing.length&&<div className={s.cost}>{family&&monthly.map(c=><p key={c.id}><span>{label(c)}</span><span>{won(c.price)}</span></p>)}<p><strong>월 합계</strong><strong>{won(monthly.reduce((sum,c)=>sum+c.price,0))}</strong></p></div>}
  </>}
  <div className={s.pageHeading}><h2>수업 정보</h2><span>{saved.ids.length}개</span></div>
  <div className={s.planCourses}>{entries.map(({id,index,course:c})=><article data-saved-course={id} key={id}><div>{family&&<p>{saved.people?.[index]??(c?label(c):'수강 대상 확인 필요')}</p>}<h3>{c?.name??saved.names[index]??'수업 정보 확인 필요'}</h3>{c?<><p>{c.centerName} · {courseMonthText(c.month)} 수업</p><p>{dayText(c.lessonDays)} {c.start}–{c.end}</p><strong>{won(c.price)}</strong></>:<p>현재 목록에서 확인할 수 없어요</p>}</div></article>)}</div>
  <CalendarExport courses={plan} disabled={!available}/>
 </>;
}
