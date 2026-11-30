import {Check,ChevronRight} from 'lucide-react';
import {dayText,won} from './domain';
import {coursePeople} from './together';
import CourseBadges from './CourseBadges';
import {courseMonthText} from './coursePresentation';
import type {Course,Pair} from './types';
import s from './App.module.css';
export function TogetherTimes({courses,labels,colors=[0,1]}:{courses:Course[];labels:string[];colors?:number[]}){
 const start=Math.min(...courses.map(c=>c.startMin)),end=Math.max(...courses.map(c=>c.endMin)),span=Math.max(1,end-start);
 return <div className={s.togetherTimes}>{courses.map((c,i)=><div className={s.togetherLane} key={c.id}>
  <div className={s.togetherIdentity}><span className={`${s.personDot} ${colors[i]?s.blueDot:s.peachDot}`} aria-hidden/><strong>{labels[i]}</strong><span>{c.sport}</span></div>
  <p className={s.togetherTime}>{c.start}–{c.end}</p>
  <div className={s.togetherTrack} aria-hidden><span className={colors[i]?s.blueBar:s.peachBar} style={{marginLeft:(c.startMin-start)/span*100+'%',width:(c.endMin-c.startMin)/span*100+'%'}}/></div>
 </div>)}</div>;
}
export function WaitTag({minutes}:{minutes:number}){
 return <span className={minutes>0?s.warningBadge:s.badge}>{minutes>0?`최대 ${minutes}분 기다림`:'서로 기다리지 않음'}</span>;
}
export default function TogetherCard({pair,onDetail,onAdd,added}:{pair:Pair;onDetail:(c:Course)=>void;onAdd:()=>void;added:boolean}){
 const p=pair,labels=coursePeople([p.a,p.b]);
 return <article className={s.togetherCard}>
  <div className={s.togetherTop}><h3>{p.a.centerName}</h3><span>{dayText(p.common)}</span></div>
  <p className={`${s.meta} ${s.togetherMonth}`}>{courseMonthText(p.a.month)} 수업</p>
  <TogetherTimes courses={[p.a,p.b]} labels={labels}/>
  <div className={s.togetherSummary}><div className={s.scheduleTags}><WaitTag minutes={Math.max(p.waitA,p.waitB)}/>{(!!p.extraA.length||!!p.extraB.length)&&<span className={`${s.warningBadge} ${s.separateDayTag}`}>따로 가는 날 있음</span>}</div></div>
  <div className={s.courseBottom}><p className={s.price}><small>월 합계</small>{won(p.price)}</p><button className={added?s.added:s.addButton} onClick={onAdd}>{added?<><Check size={16} aria-hidden/>담았어요</>:'함께 담기'}</button></div>
  <details className={s.pairDetails}><summary>수업 정보</summary>{[p.a,p.b].map((c,i)=><section key={c.id}>{c.groups.length>0&&<span className={s.meta}>{labels[i]}</span>}<h4>{c.name}</h4><p>{dayText(c.lessonDays)} {c.start}–{c.end} · {won(c.price)}</p><CourseBadges course={c} includeBirth/><button className={s.textButton} onClick={()=>onDetail(c)}>수업 자세히 보기<ChevronRight size={14} aria-hidden/></button></section>)}{(!!p.extraA.length||!!p.extraB.length)&&<p className={s.caution}>따로 가는 날 · {labels[0]}: {dayText(p.extraA)||'없음'} / {labels[1]}: {dayText(p.extraB)||'없음'}</p>}</details>
 </article>;
}
