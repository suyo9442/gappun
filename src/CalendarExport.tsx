import {Download,Printer} from 'lucide-react';
import {downloadCalendar} from './calendar';
import {useGuidance,verifiedClosures,reviewed} from './guidance';
import {CENTERS} from './domain';
import type {Course} from './types';
import s from './App.module.css';
export default function CalendarExport({courses,disabled}:{courses:Course[];disabled:boolean}){
 const {data}=useGuidance(),closures=verifiedClosures(courses,data);
 const exportFile=()=>downloadCalendar(courses,verifiedClosures(courses,data).map(x=>({...x,sourceUrl:reviewed.sources[x.source as keyof typeof reviewed.sources].url})));
 return <div className={s.calendarExport}>
  <div className={s.actionRow}><button className={s.textButton} disabled={disabled} onClick={exportFile}><Download size={16} aria-hidden/>캘린더 파일 받기</button><button className={s.textButton} disabled={disabled} onClick={()=>window.print()}><Printer size={16} aria-hidden/>인쇄</button></div>
  <p>신청 전 비교용 일정이에요</p>
  <details><summary>캘린더에 반영한 휴관·휴강일</summary>{closures.length?<ul>{closures.map(x=><li key={x.center+x.month+x.label}><a href={reviewed.sources[x.source as keyof typeof reviewed.sources].url} target="_blank" rel="noopener">{CENTERS[x.center]} · {x.label}</a></li>)}</ul>:<p>이 시간표의 휴관·휴강일은 아직 확인하지 못했어요.</p>}<p>확인한 날짜만 제외했어요. 실제 개강·종강일과 다른 공휴일·보강 일정은 센터에서 확인해 주세요.</p></details>
 </div>;
}
