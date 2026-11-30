import {ScheduleFields,BudgetFields,FamilyFields} from './ConditionFields';
import SportPicker from './SportPicker';
import {QuestionChoices} from './QuestionChoices';
import {useMemo,useState} from 'react';
import {ChevronDown,Search,X} from 'lucide-react';
import {CATEGORIES,CENTERS,DAYS,GROUPS,clone,dayText,resetSection,results,sportLabel,sportName,timeText,validate,won} from './domain';
import {useAppStore} from './store';
import type {Course,Filters,Person,Section,Topic} from './types';
import s from './App.module.css';
import {personLabel} from './together';
import {REGIONS,CENTER_LOCATIONS,regionLabel,regionOf} from './locations';
export const sectionTitles:Record<Section,string>={person:'운동 조건',center:'어디에서 운동할까요?',sport:'운동 종목',people:'누가 배우나요?',level:'운동 경험',schedule:'편한 요일과 시간',budget:'월 예산',family:'함께 다닐 조건'};
export function filterLabel(f:Filters,section:Section,p:Person='a'){
 const x=f[p];switch(section){case'person':return '운동 조건';case'center':return f.center==='all'?'센터':f.center.startsWith('@')?regionLabel(f.center):CENTERS[f.center];case'sport':return x.sport==='all'?'종목':sportLabel(x.sport);case'people':return x.group==='all'?'대상':GROUPS[x.group];case'level':return x.level==='all'?'수준':x.level==='intro'?'처음 배워요':'배워본 적 있어요';case'schedule':return x.days.length===7&&x.after===0&&x.before===1440?'요일·시간':`${x.days.length===7?'매일':dayText(x.days)} ${x.after?timeText(x.after)+' 이후':''}`;case'budget':return x.budget===null?'예산':won(x.budget)+' 이하';case'family':return '함께 다니기';}
}
export function FilterEditor({section,person,courseList,onApply,sharedOnly=false}:{sharedOnly?:boolean;section:Section;person:Person;courseList:Course[];onApply:(f:Filters,topics:Topic[])=>void}){
 const [personTab,setPersonTab]=useState<'sport'|'people'|'level'>('sport');
 const activeSection=section==='person'?personTab:section;
 const [draft,setDraft]=useState(()=>clone(useAppStore.getState().filters));
 const error=validate(draft),count=useMemo(()=>error?0:results(courseList,draft).length,[courseList,draft,error]);
 const change=(fn:(f:Filters)=>void)=>setDraft(f=>{const n=clone(f);fn(n);return n;});
 const choice=(label:string,selected:boolean,onClick:()=>void)=> <button type="button" key={label} className={`${s.choice} ${selected?s.chosen:''}`} aria-pressed={selected} onClick={onClick}>{label}{selected&&<span aria-hidden>✓</span>}</button>;
 const profile=draft[person];
 const people=(p:Person)=> <div className={s.profile}><QuestionChoices layout="people" options={[{value:'adult',label:'성인',emoji:'🧑'},{value:'teen',label:'청소년',emoji:'🎒'},{value:'child',label:'어린이',emoji:'🧒'},{value:'preschool',label:'유아',emoji:'🧸'},{value:'all',label:'선택 안 함'}]} selected={v=>draft[p].group===v} onChoose={v=>change(f=>f[p].group=v as Filters['a']['group'])}/></div>;
 let body;
 if(activeSection==='center')body=<><h3>지역</h3><div className={s.choiceGrid}>{choice('모든 지역',draft.center==='all',()=>change(f=>f.center='all'))}{REGIONS.map(r=>choice(r.label,regionOf(draft.center)===r.id,()=>change(f=>f.center='@'+r.id)))}</div><h3>센터</h3><div className={s.centerChoices}>{Object.entries(CENTERS).map(([v,l])=><button key={v} className={`${s.choice} ${draft.center===v?s.chosen:''}`} aria-label={l} aria-pressed={draft.center===v} onClick={()=>change(f=>f.center=v)}><span className={s.centerChoiceText}>{l}{CENTER_LOCATIONS[v]&&<small>{CENTER_LOCATIONS[v].short}</small>}</span>{draft.center===v&&<span aria-hidden>✓</span>}</button>)}</div></>;
 if(activeSection==='sport')body=<SportPicker courses={courseList} value={profile.sport} onChange={value=>change(f=>f[person].sport=value)}/>;
 if(activeSection==='people')body=people(person);
 if(activeSection==='level')body=<><QuestionChoices options={[{value:'intro',label:'처음 배워요',emoji:'🌱'},{value:'experienced',label:'배워본 적 있어요',emoji:'💪'},{value:'all',label:'선택 안 함'}]} selected={v=>profile.level===v} onChoose={v=>change(f=>f[person].level=v as Filters['a']['level'])}/><p className={s.filterHint}>수영을 처음 시작한다면 ‘입문’ 수업을 찾아보세요. ‘초급’은 배워본 경험이 필요할 수 있어요.</p></>;
 if(activeSection==='schedule')body=<ScheduleFields value={draft} change={change}/>;
 if(activeSection==='budget')body=<BudgetFields value={draft} change={change} sharedOnly={sharedOnly}/>;
 if(activeSection==='family')body=<FamilyFields value={draft} change={change}/>;
 const apply=()=>{const ts:Topic[]=section==='person'?[`${person}.sport`,`${person}.group`,`${person}.level`]:[section==='people'?`${person}.group`:section==='sport'||section==='level'?`${person}.${section}`:section];onApply(draft,ts);};
 const clearDraft=()=>setDraft(section==='budget'&&sharedOnly?{...draft,totalBudget:null}:section==='person'?resetSection(resetSection(resetSection(draft,'sport',person),'people',person),'level',person):resetSection(draft,section,person));
 return <><div className={`${s.sheetBody} ${activeSection==='sport'?s.sportFilterBody:''}`}>{section==='person'&&<div className={s.personEditTabs} aria-label="운동 조건 항목">{(['sport','people','level'] as const).map(k=><button key={k} aria-pressed={personTab===k} onClick={()=>setPersonTab(k)}>{k==='sport'?'종목':k==='people'?'수강 대상':'운동 경험'}</button>)}</div>}{body}</div><footer className={s.sheetFooter}><p className={!error&&count>0?s.resultCount:undefined} role={error?'alert':'status'}>{error||(!count?'맞는 수업이 없어요. 요일이나 예산을 바꿔보세요.':<><strong>{count.toLocaleString()}개</strong>{draft.mode==='family'?' 시간표':''}를 볼 수 있어요</>)}</p><div className={s.footerButtons}><button className={s.textButton} onClick={clearDraft}>이 조건 지우기</button><button className={s.primary} disabled={!!error} onClick={apply}>조건 적용</button></div></footer></>;
}
