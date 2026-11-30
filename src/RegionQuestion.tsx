import {revealQuestion} from './motion';
import type {ReactNode} from 'react';
import {useMemo} from 'react';
import {ArrowLeft,ArrowRight,Check,MapPin,MessageCircle} from 'lucide-react';
import {REGIONS,regionOf} from './locations';
import {CENTERS,changeTopic,clone,results} from './domain';
import {useAppStore} from './store';
import type {Course} from './types';
import s from './App.module.css';
export default function RegionQuestion({courses,disabled,children}:{children:ReactNode;courses:Course[];disabled:boolean}){
 const filters=useAppStore(x=>x.filters),answer=useAppStore(x=>x.answer),next=useAppStore(x=>x.next),apply=useAppStore(x=>x.apply),review=useAppStore(x=>x.review);
 const selectedRegion=REGIONS.find(r=>r.id===regionOf(filters.center));
 const options=useMemo(()=>REGIONS.map(r=>({...r,count:disabled?0:results(courses,changeTopic(filters,'region',r.id)).length})),[courses,filters,disabled]);
 return <section className={s.question} aria-label="운동할 지역 고르기" id="questions">
  <div className={s.questionHeading}><span className={s.questionIcon}><MessageCircle size={22} aria-hidden/></span><h2 tabIndex={-1}>어디에서 운동하고 싶으세요?</h2></div>
  <div className={s.regionAnswers}>{options.map(r=><button key={r.id} className={s.answer} aria-pressed={regionOf(filters.center)===r.id} disabled={disabled} data-region-choice={r.id} onClick={()=>answer('region',r.id)}><MapPin size={21} aria-hidden/><span className={s.answerText}><span className={s.answerLabel}>{r.label}</span><small>{r.description}</small></span><span className={s.regionCount}>{r.count.toLocaleString()}개</span></button>)}<button className={`${s.answer} ${s.noPreference}`} aria-pressed={filters.center==='all'} disabled={disabled} onClick={()=>answer('region','all')}><span className={s.answerText}>선택 안 함</span>{filters.center==='all'&&<Check size={18} aria-hidden/>}</button></div>
  {selectedRegion&&selectedRegion.centers.length>1&&<div className={s.regionCenterChoices} aria-label="선택한 지역의 센터"><span>센터</span><div className={s.choiceGrid}>{selectedRegion.centers.map(id=><button key={id} className={`${s.choice} ${(filters.center===id)?s.chosen:''}`} aria-pressed={filters.center===id} disabled={disabled} onClick={()=>{const draft=clone(filters);draft.center=filters.center===id?'@'+selectedRegion.id:id;apply(draft,['region','center']);review('region');}}>{CENTERS[id]}</button>)}</div></div>}

  <div className={s.questionActions}><button disabled><ArrowLeft size={15} aria-hidden/>이전</button><button disabled={disabled} onClick={()=>{next('region');revealQuestion();}}>다음 질문<ArrowRight size={15} aria-hidden/></button></div>
  {children}
 </section>;
}
