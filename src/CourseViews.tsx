import CurriculumGuide from './CurriculumGuide';
import {Bookmark,Check,ChevronRight,Download,ExternalLink,Info,Printer,Trash2} from 'lucide-react';
import {useState} from 'react';
import {CENTERS,DAYS,dayText,won} from './domain';
import CalendarExport from './CalendarExport';
import {useAppStore,restoreModePlan} from './store';
import type {Catalog,Course} from './types';
import s from './App.module.css';
import {PAGE_LABELS} from './navigationCopy';
import {courseTitle,weekdayNames,friendlyDescription,courseMonthText} from './coursePresentation';
import SoloPlan from './SoloPlan';
import EmptyPlan from './EmptyPlan';
import {savedMode,savedPlanKey} from './plan';
import {TogetherTimes,WaitTag} from './TogetherCard';
import {coursePeople} from './together';
import {CENTER_LOCATIONS} from './locations';
import {sportEmoji} from './sportEmoji';
import CourseBadges from './CourseBadges';
import {snapshotFields,sameSavedVersion} from './savedSnapshot';
import EnrollmentGuide from './EnrollmentGuide';
function LessonDays({course,compact=false}:{course:Course;compact?:boolean}){return <div className={compact?s.compactDays:s.lessonDays} aria-label={'수업 요일: '+weekdayNames(course.lessonDays).join(', ')}><span className={s.dayLabel}>수업 요일</span>{weekdayNames(course.lessonDays).map(day=><span className={s.dayPill} key={day}>{day}</span>)}</div>;}
export type Notify=(message:string,undo?:()=>void,destination?:'plan'|'saved')=>void;
export function CourseCard({course,onDetail,onAdd,added,conflictDays=[]}:{course:Course;onDetail:()=>void;onAdd:()=>void;added:boolean;conflictDays?:number[]}){
 const c=course;
 return <article className={`${s.course} ${added?s.courseSelected:''}`} data-course={c.id} data-added={added}><button className={s.courseMain} onClick={onDetail} aria-label={c.name+' 상세'}><div className={s.courseTop}><span className={s.sportMark} aria-hidden="true">{sportEmoji(c.sport)}</span><div><p className={s.meta}>{c.centerName} · {c.sport}</p><h3>{courseTitle(c)}</h3></div></div><CourseBadges course={c}/><LessonDays course={c}/><p className={s.courseTime}>{c.start}–{c.end}</p><p className={s.meta}>{courseMonthText(c.month)} 수업</p></button>{c.optionalDays.length>0&&<p className={s.optionalDays}>자유이용: {weekdayNames(c.optionalDays).join(' · ')}</p>}{c.birthRange&&<p className={s.caution}>{c.birthRange[0]}–{c.birthRange[1]}년생 대상</p>}{!added&&conflictDays.length>0&&<p className={s.conflict} role="status">{dayText(conflictDays)} · 담은 수업과 시간 겹침</p>}<div className={s.courseBottom}><p className={s.price}><small>월</small>{won(c.price)}</p><button className={added?s.added:s.addButton} disabled={!added&&conflictDays.length>0} aria-pressed={added} onClick={onAdd} aria-label={c.name+(added?' 담은 강좌에서 빼기':conflictDays.length?' 시간 겹침':' 강좌 담기')}>{added?<><Check size={16} aria-hidden/>담았어요</>:conflictDays.length?'시간 겹침':'강좌 담기'}</button></div><button className={s.detailLink} onClick={onDetail}>수업 자세히 보기<ChevronRight size={17} aria-hidden/></button></article>;
}
export function Detail({course:c}:{course:Course}){
 return <div className={s.sheetBody}>
  <CourseBadges course={c} includeBirth/>
  <div className={s.detailEssential}><strong>{weekdayNames(c.lessonDays).join(' · ')} {c.start}–{c.end}</strong><p>{c.centerName} · {courseMonthText(c.month)}</p><p>{c.targetRaw||'수강 대상 확인 필요'}</p></div>
  <CurriculumGuide course={c}/><EnrollmentGuide key={c.id} course={c}/>
  <details className={s.guideDisclosure}><summary>수업·준비사항 더 보기</summary>
   <dl className={s.detailList}><dt>센터 수업명</dt><dd>{c.name}</dd><dt>장소</dt><dd>{c.centerName}{CENTER_LOCATIONS[c.center]&&<small>{CENTER_LOCATIONS[c.center].address}</small>}</dd><dt>수강월</dt><dd>{courseMonthText(c.month)}</dd>{!!c.optionalDays.length&&<><dt>자유이용</dt><dd>{dayText(c.optionalDays)}</dd></>}</dl>
   <h3>어떤 반인가요?</h3><p>{friendlyDescription(c.levelReason)}</p>
   <ul>{c.warnings.map((w,i)=><li key={i}>{friendlyDescription(w)}</li>)}<li>휴관일·보강과 준비물은 센터에서 확인해 주세요.</li></ul>
   <a className={s.sourceLink} href={c.sourceUrl} target="_blank" rel="noopener">센터 강좌 목록과 진도표<ExternalLink size={15} aria-hidden/></a>
  </details>
  <details className={s.guideDisclosure}><summary>정보 출처</summary>
   <p>{new Date(c.observedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} 확인</p><p>센터 원문: {c.name} · {c.days}</p>
   <a className={s.sourceLink} href={`https://www.data.go.kr/data/${c.datasetId}/fileData.do`} target="_blank" rel="noopener">공공데이터 원본 {c.datasetId}<ExternalLink size={15} aria-hidden/></a>
   <p>{c.apiMatched?'공공데이터와 센터의 수업 이름·시간·요일을 비교했어요.':'이 수업은 센터가 안내한 내용만 확인할 수 있었어요.'} 가격은 센터에서 안내한 금액이에요.</p>
  </details>
 </div>;
}
export function Sources({data}:{data:Catalog}){
 return <div className={s.sheetBody}>
  <h3>수강 신청</h3>
  <p>신청 일정과 남은 자리는 센터 공식 사이트에서 확인해 주세요. 수업 상세에서 바로 갈 수 있어요.</p>
  <h3>수업 찾기</h3>
  <p>‘처음 배워요’를 선택하면 처음 배우는 분을 위한 수업을 찾아드려요.</p>
  <p>‘함께 운동’에서는 같은 센터에서 시간이 겹치는 두 수업을 찾아드려요.</p>
  <h3>수업 정보</h3>
  <p>새 정보를 확인하지 못하면 마지막으로 확인한 강좌를 보여드려요. 표시된 확인 날짜를 참고해 주세요.</p>
  <h3>시간표 저장</h3>
  <p>검색 조건과 담은 강좌는 새로고침해도 유지돼요. 저장한 시간표는 따로 보관해요. 모두 지금 사용하는 브라우저에 저장되며, 브라우저의 저장 데이터를 지우면 함께 삭제돼요.</p>
  <h3>개인정보</h3>
  <p>검색 조건과 태어난 해는 외부로 전송하지 않아요.</p>
  <details className={s.weekDetails}>
   <summary>정보 출처</summary>
   <p>한국체육산업개발의 공공데이터와 센터 공식 강좌 안내를 바탕으로 제공해요.</p>
   {data.sources.map(x=><a className={s.sourceLink} key={x.id} href={x.url} target="_blank" rel="noopener">{CENTERS[x.name]||x.name} 강좌정보<ExternalLink size={15} aria-hidden/></a>)}
  </details>
  <a className={s.sourceLink} href="THIRD_PARTY_NOTICES.txt" target="_blank" rel="noopener">아이콘과 프로그램 이용 안내<ExternalLink size={15} aria-hidden/></a>
 </div>;
}
export function Plan(props:{data?:Catalog;courses:Course[];notify:Notify;find:()=>void}){
 const mode=useAppStore(x=>x.filters.mode),setMode=useAppStore(x=>x.mode);
 return <><div className={`${s.modeSwitch} ${s.planSwitch}`}>{(['solo','family'] as const).map(value=><button key={value} aria-pressed={mode===value} onClick={()=>setMode(value)}>{value==='solo'?'혼자 운동':'함께 운동'}</button>)}</div>{mode==='solo'?<SoloPlan {...props}/>:<FamilyPlan {...props}/>}</>;
}
export function FamilyPlan({data,courses,notify,find}:{data?:Catalog;courses:Course[];notify:Notify;find:()=>void}){
 const ids=useAppStore(x=>x.planIds),setPlan=useAppStore(x=>x.setPlan),[selectedDay,setDay]=useState<number|null>(null);
 const plan=ids.map(id=>data?.courses.find(c=>c.id===id)).filter((c):c is Course=>!!c),valid=!!plan.length&&plan.length===ids.length&&plan.every(c=>courses.some(n=>n.id===c.id));
 if(!plan.length)return <EmptyPlan find={find}/>;
 const labels=coursePeople(plan);
 const days=[...new Set(plan.flatMap(c=>c.lessonDays))].sort(),day=selectedDay!==null&&days.includes(selectedDay)?selectedDay:days.find(d=>plan.every(c=>c.lessonDays.includes(d)))??days[0];
 const active=plan.filter(c=>c.lessonDays.includes(day));
 const overlap=active.length===2?Math.max(0,Math.min(...active.map(c=>c.endMin))-Math.max(...active.map(c=>c.startMin))):0;
 const waits=active.map(c=>Math.max(...active.map(c=>c.endMin))-Math.min(...active.map(c=>c.startMin))-(c.endMin-c.startMin));
 const save=()=>{const state=useAppStore.getState();if(!valid)return;if(state.saved.some(x=>savedMode(x)==='family'&&JSON.stringify(x.ids)===JSON.stringify(ids)&&sameSavedVersion(x,plan))){notify('이미 저장한 시간표예요',undefined,'saved');return;}const old=state.saved,item={mode:'family' as const,people:labels,ids:[...ids],date:new Date().toISOString(),names:plan.map(c=>c.name),center:plan[0].centerName,month:plan[0].month,...snapshotFields(plan)};if(state.save([item,...old]))notify('시간표를 저장했어요',()=>{if(!useAppStore.getState().save(old))notify('저장을 되돌리지 못했어요');},'saved');else notify('시간표를 저장하지 못했어요. 캘린더 파일로 받아주세요.');};
 return <><div className={s.pageHeading}><h1>{PAGE_LABELS.plan}</h1><button className={s.textButton} onClick={()=>{const old=[...ids];setPlan([]);notify('담은 강좌를 비웠어요',()=>restoreModePlan('family',old));}}>비우기</button></div><p className={s.hint}>{plan[0].centerName} · 수강월 {courseMonthText(plan[0].month)}</p>{!valid&&<p role="status" className={s.caution}>현재 목록에서 확인할 수 없는 수업이 있어요. 강좌를 다시 찾아주세요.</p>}<div className={s.timelineDays}>{days.map(d=><button key={d} aria-pressed={d===day} onClick={()=>setDay(d)}>{DAYS[d]}</button>)}</div><TogetherTimes courses={active} labels={active.map(c=>labels[plan.indexOf(c)])} colors={active.map(c=>plan.indexOf(c))}/><div className={s.togetherSummary}>{active.length===2?<><strong>운동 시간이 {overlap}분 겹쳐요</strong><div className={s.scheduleTags}><WaitTag minutes={Math.max(...waits)}/></div></>:<p>이날은 한 사람만 운동해요</p>}</div><details className={s.pairDetails}><summary>수업 정보</summary>{plan.map((c,i)=><section key={c.id}><span className={s.meta}>{labels[i]}</span><h4>{c.name}</h4><p>{dayText(c.lessonDays)} {c.start}–{c.end}</p></section>)}</details><div className={s.cost}>{plan.map((c,i)=><p key={c.id}><span>{labels[i]}</span><span>{won(c.price)}</span></p>)}<p><strong>월 합계</strong><strong>{won(plan.reduce((n,c)=>n+c.price,0))}</strong></p><small>할인 여부와 준비물 비용은 센터에 확인해 주세요.</small></div><details className={s.weekDetails}><summary>일주일 전체 보기</summary><div className={s.week}>{DAYS.map((d,i)=><div key={d}><b>{d}</b>{plan.map((c,j)=>c.lessonDays.includes(i)&&<span key={c.id}>{labels[j]}<br/>{c.start}<br/>{c.end}</span>)}</div>)}</div></details><button className={`${s.primary} ${s.full}`} disabled={!valid} onClick={save}><Bookmark size={18} aria-hidden/>시간표 저장하기</button><CalendarExport courses={plan} disabled={!valid}/></>;
}
export function Saved({notify,openPlan,find}:{notify:Notify;openPlan:(key:string)=>void;find:()=>void}){
 const saved=useAppStore(x=>x.saved),save=useAppStore(x=>x.save);
 return <><div className={s.pageHeading}><h1>{PAGE_LABELS.saved}</h1><span>{saved.length}</span></div>{!saved.length?<div className={s.empty}><Bookmark size={42} aria-hidden/><h2>아직 저장한 시간표가 없어요</h2><p>시간표를 저장하면 다음에도 이어서 볼 수 있어요.</p><button className={s.primary} onClick={find}>{PAGE_LABELS.explore}</button></div>:saved.map((p,i)=><article className={s.savedItem} key={p.date+'-'+i}><h3>{p.center}</h3><p className={s.savedMonth}>수강월 {courseMonthText(p.month)}</p>{p.names.map((n,j)=><p key={j}>{n}</p>)}<div className={s.actionRow}><button className={s.secondary} data-saved-open={savedPlanKey(p)} onClick={()=>openPlan(savedPlanKey(p))}>시간표 보기</button><button className={s.textButton} onClick={()=>{const old=saved;if(save(saved.filter((_,j)=>i!==j)))notify('저장한 시간표를 삭제했어요',()=>{if(!useAppStore.getState().save(old))notify('삭제를 되돌리지 못했어요');});else notify('시간표를 저장하지 못했어요. 캘린더 파일로 받아주세요.');}}><Trash2 size={15} aria-hidden/>삭제</button></div></article>)}</>;
}
