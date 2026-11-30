import {revealQuestion} from './motion';
import {ArrowLeft,ChevronDown,MessageCircle} from 'lucide-react';
import type {ReactNode} from 'react';
import {sportEmoji} from './sportEmoji';
import {useAppStore} from './store';
import {GROUPS,sportLabel} from './domain';
import type {Person,Section} from './types';
import s from './App.module.css';

export default function FamilyQuestions({disabled,openPerson,openSportGroups,children}:{disabled:boolean;children:ReactNode;openSportGroups:(p:Person)=>void;openPerson:(section:Section,p:Person)=>void}){
 const f=useAppStore(x=>x.filters),answered=useAppStore(x=>x.answered),review=useAppStore(x=>x.review);
 return <section className={s.familyQuestionGroup} data-family-question-box id="questions" aria-label="함께 운동할 두 사람">
  <div className={s.questionHeading}><span className={s.questionIcon}><MessageCircle size={22} aria-hidden/></span><h2 tabIndex={-1}>함께 할 운동을 골라주세요</h2></div>
  <div className={s.togetherPeople}>
   {(['a','b'] as const).map(p=>{const who=p==='a'?'첫 번째 사람':'두 번째 사람',profile=f[p];return <section key={p} className={s.togetherPerson} aria-label={who} data-person={p}>
    <h3>{who}</h3>
    <button type="button" className={`${s.togetherSelect} ${s.togetherTarget}`} aria-label={who+' 수강 대상'} data-person-target={p} disabled={disabled} aria-haspopup="dialog" onClick={()=>openPerson('people',p)}><span>{profile.group==='all'?(answered.includes(`${p}.group`)?'선택 안 함':'누가 배우나요?'):GROUPS[profile.group]}</span><ChevronDown size={16} aria-hidden/></button>
    <div className={s.togetherSport}>
     <button type="button" className={s.togetherSelect} aria-label={who+' 운동 종목'} data-person-sport={p} disabled={disabled} aria-haspopup="dialog" onClick={()=>openSportGroups(p)}><span className={s.togetherSelectValue}><span aria-hidden>{profile.sport==='all'?'🏃':sportEmoji(sportLabel(profile.sport))}</span><span>{profile.sport==='all'?(answered.includes(`${p}.sport`)?'선택 안 함':'운동 고르기'):sportLabel(profile.sport)}</span></span><ChevronDown size={15} aria-hidden/></button>
     <button type="button" className={s.allSportsLink} data-person-all-sports={p} disabled={disabled} aria-label={who+' 전체 종목 보기'} aria-haspopup="dialog" onClick={()=>openPerson('sport',p)}>전체 종목 보기</button>
    </div>
    <button type="button" className={s.togetherSelect} data-person-level={p} disabled={disabled} aria-label={who+' 운동 경험'} aria-haspopup="dialog" onClick={()=>openPerson('level',p)}><span className={s.togetherSelectValue}><span aria-hidden>{profile.level==='experienced'?'💪':'🌱'}</span><span>{profile.level==='all'?(answered.includes(`${p}.level`)?'선택 안 함':'운동 경험'):profile.level==='intro'?'처음 배워요':'배워본 적 있어요'}</span></span><ChevronDown size={15} aria-hidden/></button>
   </section>;})}
  </div>
  <div className={s.questionActions}><button onClick={()=>{review('region');revealQuestion();}}><ArrowLeft size={15} aria-hidden/>이전</button></div>
  {children}
 </section>;
}
