import {revealQuestion} from './motion';
import {QuestionChoices,SportGroupChoices} from './QuestionChoices';
import type {ReactNode} from 'react';
import {sportEmoji} from './sportEmoji';
import {useMemo,useState,useEffect} from 'react';
import {ArrowLeft,ArrowRight,RotateCcw,MessageCircle,Search} from 'lucide-react';
import {changeTopic,results,sportName,topics} from './domain';
import {currentQuestion,useAppStore} from './store';
import type {Course,Topic} from './types';
import s from './App.module.css';
export const questionTitles:Record<Topic,string>={region:'어디에서 운동하고 싶으세요?','a.sport':'혼자 할 운동을 골라주세요','a.group':'누가 배우나요?','a.level':'이 운동을 배워본 적 있나요?','b.sport':'함께 할 운동을 골라주세요','b.group':'누가 배우나요?','b.level':'이 운동을 배워본 적 있나요?',schedule:'언제 운동하고 싶으세요?',center:'어디에서 운동할까요?',budget:'한 달에 얼마까지 생각하세요?',family:'함께 다닐 조건을 골라주세요'};
export default function Questions({courses,disabled,onOpenAll,children}:{children:ReactNode;courses:Course[];disabled:boolean;onOpenAll:()=>void}){
 const filters=useAppStore(x=>x.filters),answered=useAppStore(x=>x.answered),review=useAppStore(x=>x.question);
 const answer=useAppStore(x=>x.answer),next=useAppStore(x=>x.next),setReview=useAppStore(x=>x.review);
 const topic=currentQuestion(filters,answered,review),[search,setSearch]=useState('');
 const list=topics(filters),index=list.indexOf(topic),last=index===list.length-1;
 useEffect(()=>setSearch(''),[topic]);
 const options=useMemo(()=>{
  let opts:{value:string;label:string;emoji:string}[]=[];
  if(topic.endsWith('.sport'))opts=search.trim()?[...new Set(courses.map(c=>sportName(c.sport)))].filter(x=>x.toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>a.localeCompare(b,'ko')).map(x=>({value:x,label:x,emoji:sportEmoji(x)})):[];
  if(topic.endsWith('.group'))opts=[{value:'adult',label:'성인',emoji:'🧑'},{value:'teen',label:'청소년',emoji:'🎒'},{value:'child',label:'어린이',emoji:'🧒'},{value:'preschool',label:'유아',emoji:'🧸'}];
  if(topic.endsWith('.level'))opts=[{value:'intro',label:'처음 배워요',emoji:'🌱'},{value:'experienced',label:'배워본 적 있어요',emoji:'💪'}];
  opts.push({value:'all',label:'선택 안 함',emoji:''});
  return opts.map(o=>({...o,count:o.value==='browse'?null:disabled?0:results(courses,changeTopic(filters,topic,o.value)).length}));
 },[topic,search,courses,filters,disabled]);
 const choose=(value:string)=>answer(topic,value);
 const chosen=(value:string)=>JSON.stringify(changeTopic(filters,topic,value))===JSON.stringify(filters);
 const focusHeading=revealQuestion;
 return <section className={s.question} aria-label="질문으로 조건 고르기" id="questions">
  <div className={s.questionHeading}><span className={s.questionIcon}><MessageCircle size={22} aria-hidden/></span><h2 tabIndex={-1}>{questionTitles[topic]}</h2></div>
  {topic.endsWith('.sport')&&<label className={s.search}><Search size={17} aria-hidden/><input aria-label="전체 종목 검색" value={search} onChange={e=>setSearch(e.target.value)} placeholder="종목 검색"/></label>}
  {topic.endsWith('.sport')&&!search?<SportGroupChoices courses={courses} filters={filters} disabled={disabled} onChoose={choose} onBrowse={onOpenAll}/>:<QuestionChoices options={options} selected={chosen} onChoose={choose} disabled={disabled} layout={topic.endsWith('.group')?'people':'two'}/>}
  {topic.endsWith('.sport')&&search&&!options.some(o=>o.value!=='all')&&<p className={s.hint}>이 이름의 종목이 없어요. 다른 이름으로 찾아보세요.</p>}
  <div className={s.questionActions}><button onClick={()=>{if(index>0)setReview(list[index-1]);focusHeading();}} disabled={index===0}><ArrowLeft size={15} aria-hidden/>이전</button><button disabled={disabled} onClick={()=>{next(topic);focusHeading();}}>{last?'처음으로':'다음 질문'}{last?<RotateCcw size={15} aria-hidden/>:<ArrowRight size={15} aria-hidden/>}</button></div>
  {children}
 </section>;
}
