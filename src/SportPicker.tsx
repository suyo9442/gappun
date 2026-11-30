import {useEffect,useMemo,useRef,useState} from 'react';
import {Search,Check} from 'lucide-react';
import {CATEGORIES,category,sportName} from './domain';
import {sportEmoji} from './sportEmoji';
import type {Course} from './types';
import s from './App.module.css';

export default function SportPicker({courses,value,onChange}:{courses:Course[];value:string;onChange:(value:string)=>void}){
 const [search,setSearch]=useState(''),query=search.trim().toLowerCase();
 const listRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(listRef.current)listRef.current.scrollTop=0;},[query]);
 const names=useMemo(()=>[...new Set(courses.map(c=>sportName(c.sport)))].sort((a,b)=>a.localeCompare(b,'ko')),[courses]);
 const groups=CATEGORIES.map(group=>({...group,names:names.filter(name=>category(name)===group.id&&(!query||name.toLowerCase().includes(query)))})).filter(group=>group.names.length);
 return <div className={s.sportPicker} data-sport-picker="all">
  <label className={s.search}><Search size={17} aria-hidden/><input aria-label="종목 목록 검색" placeholder="종목 검색" value={search} onChange={e=>setSearch(e.target.value)}/></label>
  <div className={s.sportResults} ref={listRef} data-sport-options>{groups.map(group=><section className={s.sportListGroup} key={group.id} data-sport-group={group.id} aria-label={group.label}>
   <h3>{group.label}</h3><div className={s.choiceGrid}>{group.names.map(name=><button type="button" key={name} className={`${s.choice} ${value===name?s.chosen:''}`} aria-pressed={value===name} onClick={()=>onChange(name)}><span aria-hidden>{sportEmoji(name)}</span><span className={s.sportPickerLabel}>{name}</span>{value===name&&<Check size={14} aria-hidden/>}</button>)}</div>
  </section>)}
  {!groups.length&&<p className={s.hint}>이 이름의 종목이 없어요. 다른 이름으로 찾아보세요.</p>}
  </div>
 </div>;
}
