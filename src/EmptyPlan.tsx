import {CalendarDays} from 'lucide-react';
import {PAGE_LABELS} from './navigationCopy';
import s from './App.module.css';

export default function EmptyPlan({find}:{find:()=>void}){
 return <div className={s.empty}><CalendarDays size={42} aria-hidden/><h2>아직 담은 강좌가 없어요</h2><p>마음에 드는 강좌를 담아<br/>시간표를 만들어 보세요.</p><button className={s.primary} onClick={find}>{PAGE_LABELS.explore}</button></div>;
}
