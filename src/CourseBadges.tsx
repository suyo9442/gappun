import {LEVELS,uncertainty} from './domain';
import type {Course} from './types';
import s from './App.module.css';

export default function CourseBadges({course,includeBirth=false}:{course:Course;includeBirth?:boolean}){
 const level=LEVELS[course.level];
 const warnings=uncertainty(course).filter(text=>text!==level&&(includeBirth||text!=='출생연도 조건 있음'));
 return <div className={s.badges}>
  <span className={course.level==='unknown'?s.warningBadge:s.badge}>{level}</span>
  {course.gender!=='any'&&<span className={s.badge}>{course.gender==='female'?'여성':'남성'} 전용</span>}
  {warnings.map(text=><span className={s.warningBadge} key={text}>{text}</span>)}
 </div>;
}
