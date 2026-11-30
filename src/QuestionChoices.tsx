import {useMemo} from 'react';
import {Check} from 'lucide-react';
import {PRIMARY_CATEGORIES,category,changeTopic,results} from './domain';
import type {Course,Filters,Person} from './types';
import s from './App.module.css';
export interface QuestionChoice {value:string;label:string;emoji?:string;count?:number|null;}
export function QuestionChoices({options,selected,onChoose,disabled=false,layout='two',combination=false}:{options:QuestionChoice[];selected:(value:string)=>boolean;onChoose:(value:string)=>void;disabled?:boolean;layout?:'two'|'three'|'people';combination?:boolean}){
 return <div className={`${s.answers} ${layout==='three'?s.threeColumns:layout==='people'?s.groupAnswers:''}`}>
  {options.map(o=><button type="button" key={o.value} onClick={()=>onChoose(o.value)} disabled={disabled} className={`${s.answer} ${o.value==='all'?s.noPreference:o.value==='browse'?s.browseAnswer:''}`} aria-pressed={o.value==='browse'?undefined:selected(o.value)} aria-haspopup={o.value==='browse'?'dialog':undefined} data-question-choice={o.value}>
   {o.emoji&&<span className={s.emoji} aria-hidden>{o.emoji}</span>}<span className={s.answerText}><span className={s.answerLabel}>{o.label}</span>{o.count!=null&&<small>{o.count.toLocaleString()}개{combination?' 조합':''}</small>}</span>{o.value!=='browse'&&selected(o.value)&&<Check size={14} aria-hidden/>}
  </button>)}
 </div>;
}
export function SportGroupChoices({courses,filters,person='a',disabled=false,onChoose,onBrowse}:{courses:Course[];filters:Filters;person?:Person;disabled?:boolean;onChoose:(value:string)=>void;onBrowse:()=>void}){
 const value=filters[person].sport;
 const options=useMemo(()=>[...PRIMARY_CATEGORIES.map(c=>({value:'@'+c.id,label:c.label,emoji:c.emoji})),{value:'browse',label:'전체 종목 보기',emoji:'🔎'},{value:'all',label:'선택 안 함',emoji:''}].map(o=>({...o,count:o.value==='browse'?null:disabled?0:results(courses,changeTopic(filters,`${person}.sport`,o.value)).length})),[courses,filters,person,disabled]);
 return <QuestionChoices options={options} layout="three" disabled={disabled} combination={filters.mode==='family'} selected={key=>key===value||key.startsWith('@')&&value!=='all'&&!value.startsWith('@')&&category(value)===key.slice(1)} onChoose={key=>key==='browse'?onBrowse():onChoose(key)}/>;
}
