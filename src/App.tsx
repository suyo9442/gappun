import ExtraPrograms from './ExtraPrograms';
import {useGuidance,guidanceVerified} from './guidance';
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Dialog} from 'radix-ui';
import {Bookmark,CalendarDays,Info,Search,X,RefreshCw} from 'lucide-react';
import {useCatalog,useClock} from './catalog';
import {clone,sameFamilySelection,freshCourses,results,stale} from './domain';
import {currentQuestion,useAppStore} from './store';
import {useScreenMotion} from './motion';
import {alternatives} from './searchAlternatives';
import useSmoothScroll from './useSmoothScroll';
import {closeSheet,navigate,useRoute} from './navigation';
import Questions from './Questions';
import {SportGroupChoices} from './QuestionChoices';
import FamilyQuestions from './FamilyQuestions';
import RegionQuestion from './RegionQuestion';
import {FilterEditor,sectionTitles} from './Filters';
import {CourseCard,Detail,Plan,Saved,Sources} from './CourseViews';
import type {Course,Pair,Person,Section} from './types';
import s from './App.module.css';
import mark from './mark.svg';
import BrandIntro from './BrandIntro';
import {PAGE_LABELS,PAGE_TITLES} from './navigationCopy';
import ModalLayer from './ModalLayer';
import {conflictsFor} from './plan';
import ConditionBar from './ConditionBar';
import AdditionalConditions from './AdditionalConditions';
import OptionalConditions from './OptionalConditions';
import TogetherCard from './TogetherCard';
import SavedPlanDetail from './SavedPlanDetail';
import {personLabel,coursePeople} from './together';
import {courseMonthText} from './coursePresentation';
import {migrateSavedSnapshots} from './savedSnapshot';

export default function App(){
 useSmoothScroll();
 const [showIntro,setShowIntro]=useState(()=>!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 useEffect(()=>{
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const finish=()=>setShowIntro(false),onMotion=()=>{if(media.matches)finish();};
  const timeout=setTimeout(finish,1000);media.addEventListener('change',onMotion);
  return()=>{clearTimeout(timeout);media.removeEventListener('change',onMotion);};
 },[]);
 const query=useCatalog(),data=query.data,now=useClock(data),route=useRoute(),guidance=useGuidance();
 const savedPlan=route.page==='saved'?route.params.get('plan'):null;
 useEffect(()=>{document.title=PAGE_TITLES[route.page as keyof typeof PAGE_TITLES];},[route.page]);
 const introVisible=showIntro&&!query.isError;
 const filters=useAppStore(x=>x.filters),setMode=useAppStore(x=>x.mode),reset=useAppStore(x=>x.reset),apply=useAppStore(x=>x.apply),ids=useAppStore(x=>x.planIds),setPlan=useAppStore(x=>x.setPlan);
 const workspaceStorageError=useAppStore(x=>x.workspaceStorageError);
 const answered=useAppStore(x=>x.answered),regionAnswered=answered.includes('region'),review=useAppStore(x=>x.question);
 useScreenMotion(route.page,filters.mode,!regionAnswered||review==='region'?'region':filters.mode==='family'?'family':currentQuestion(filters,answered,review));
 const courses=useMemo(()=>data?freshCourses(data,now).map(c=>({...c,curriculumVerified:guidanceVerified(guidance.data,'curriculum-'+c.center,now)})):[],[data,now,guidance.data]);
 useEffect(()=>{
  if(!courses.length)return;
  const state=useAppStore.getState();
  if(state.saved.some(p=>!p.snapshotCapturedAt))state.save(migrateSavedSnapshots(state.saved,courses));
 },[courses]);
 const found=useMemo(()=>results(courses,filters),[courses,filters]);
 const expired=!!data&&stale(data,now),sheet=route.params.get('sheet')||(savedPlan?'savedPlan':null),person:Person=route.params.get('person')==='b'?'b':'a';
 const [shown,setShown]=useState(24),[toast,setToast]=useState<{message:string;undo?:()=>void;destination?:'plan'|'saved'}|null>(null);
 const returnFocus=useRef<HTMLElement|null>(null),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),dragY=useRef<number|null>(null),dragged=useRef(false);
 const notify=useCallback((message:string,undo?:()=>void,destination?:'plan'|'saved')=>{clearTimeout(timer.current);setToast({message,undo,destination});timer.current=setTimeout(()=>setToast(null),7000);},[]);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 useEffect(()=>setShown(24),[filters,data?.snapshotId]);
 const previousSheet=useRef(sheet);
 // Pages restore before paint. Closing a dialog waits for its body scroll lock to release.
 useLayoutEffect(()=>{const wasOpen=!!previousSheet.current;previousSheet.current=sheet;if(sheet)return;const top=history.state?.scrollY||0;const restore=()=>window.scrollTo({top,behavior:'instant'});if(wasOpen){const frame=requestAnimationFrame(restore);return()=>cancelAnimationFrame(frame);}restore();},[route.hash,sheet]);
 useEffect(()=>{const previous=history.scrollRestoration;history.scrollRestoration='manual';return()=>{history.scrollRestoration=previous;};},[]);
 const open=(name:string,extra:Record<string,string>={},replace=false)=>{if(!replace)returnFocus.current=document.activeElement as HTMLElement;navigate(route.page,{...(savedPlan?{plan:savedPlan}:{}),sheet:name,...extra},replace);};
 const openFilter=(section:Section,p:Person='a')=>open(section,{person:p},route.params.get('sheet')==='conditions');
 const detail=(c:Course)=>open('detail',{id:c.id});
 const add=(selected:Course[])=>{
  const old=[...ids],mode=filters.mode,oldPeople=useAppStore.getState().familyPeople;
  const undo=()=>{if(mode==='family')useAppStore.setState({familyPeople:oldPeople});const st=useAppStore.getState();if(st.filters.mode===mode)st.setPlan(old);else useAppStore.setState(mode==='solo'?{soloPlanIds:old}:{familyPlanIds:old});};
  if(mode==='solo'){
   const course=selected[0];
   if(ids.includes(course.id)){setPlan(ids.filter(id=>id!==course.id));notify('강좌를 뺐어요',undo);return;}
   if(conflictsFor(course,ids.map(id=>data?.courses.find(c=>c.id===id)).filter((c):c is Course=>!!c)).length){notify('담은 수업과 시간이 겹쳐요');return;}
   setPlan([...ids,course.id]);
  }else{
   const next=selected.map(c=>c.id);if(sameFamilySelection(ids,next,filters)){navigate('plan');return;}useAppStore.setState({familyPeople:coursePeople(selected)});setPlan(next);
  }
  notify('강좌를 담았어요',undo,'plan');
 };
 const planned=useMemo(()=>ids.map(id=>data?.courses.find(c=>c.id===id)).filter((c):c is Course=>!!c),[ids,data]);
 const selected=data?.courses.find(c=>c.id===route.params.get('id'));
 const isFilter=!!sheet&&sheet in sectionTitles;
 const title=sheet==='sportGroups'?personLabel(filters,person)+' · 운동 종목':sheet==='budget'&&route.params.get('scope')==='shared'?'두 사람의 월 예산':isFilter?`${filters.mode==='family'&&['person','sport','people','level'].includes(sheet!)?personLabel(filters,person)+' · ':''}${sectionTitles[sheet as Section]}`:sheet==='extraPrograms'?'테니스·축구 안내':sheet==='conditions'?'성별·출생연도':sheet==='savedPlan'?'저장한 시간표':sheet==='detail'?(selected?.name||'강좌 상세'):'이용 안내';
 const suggestions=useMemo(()=>!found.length&&!expired?alternatives(courses,filters):[],[found.length,expired,courses,filters]);
 const month=data?[...new Set(courses.map(c=>courseMonthText(c.month)))].join('·'):'';
 const optional=<OptionalConditions key={filters.mode} disabled={expired} open={section=>openFilter(section)} openPeople={()=>open('conditions')}/>;
 return <>{introVisible&&<BrandIntro/>}<a className={s.skip} href="#content">본문으로 이동</a><div className={s.app} inert={introVisible}>
  <header className={s.header}><button className={s.brand} onClick={()=>navigate('explore')} aria-label="가뿐 강좌 찾기"><img src={mark} alt=""/>가뿐</button><button className={s.iconButton} aria-label="이용 안내" onClick={()=>open('sources')}><Info size={21} aria-hidden/></button></header>
  <main id="content">
   {workspaceStorageError&&<p className={s.persistenceWarning} role="alert">선택 내용을 보관하지 못했어요. 새로고침하면 사라질 수 있어요.</p>}
   {!data&&<div className={s.empty}>{query.isPending?<><RefreshCw size={30} aria-hidden/><h2>강좌를 확인하고 있어요</h2></>:<><h2>강좌를 불러오지 못했어요</h2><p>연결을 확인한 뒤 다시 시도해 주세요.</p><button className={s.primary} onClick={()=>query.refetch()}>다시 불러오기</button></>}</div>}
   {data&&route.page==='explore'&&<section aria-label={PAGE_LABELS.explore} id="explore-page">
    <div className={s.hero}><p className={s.eyebrow}>{month?`${month} 수강 목록`:'강좌 둘러보기'}</p><h1>{expired?'최신 강좌를 확인하고 있어요':<><strong>{courses.length.toLocaleString()}개</strong> 강좌가 등록되어 있어요</>}</h1></div>
    <div className={s.modeSwitch} aria-label="검색 방식">{(['solo','family'] as const).map(mode=><button key={mode} aria-pressed={filters.mode===mode} onClick={()=>setMode(mode)}>{mode==='solo'?'혼자 운동':'함께 운동'}</button>)}</div>
    <div className={s.questionWrap}>{!regionAnswered||review==='region'?<RegionQuestion courses={courses} disabled={expired}>{optional}</RegionQuestion>:filters.mode==='family'?<FamilyQuestions disabled={expired} openPerson={openFilter} openSportGroups={person=>open('sportGroups',{person})}>{optional}</FamilyQuestions>:<Questions courses={courses} disabled={expired} onOpenAll={()=>open('sport',{person:'a'})}>{optional}</Questions>}</div>
    <ConditionBar open={openFilter}/>
    <div className={s.content}><div className={s.resultHeading}><h2 id="results-title" className={!expired?s.resultCount:undefined} role="status" aria-live="polite">{expired?'최신 수업 정보를 확인하지 못했어요':<><strong>{found.length.toLocaleString()}개</strong>{filters.mode==='family'?' 시간표':' 강좌'}를 볼 수 있어요</>}</h2><button className={s.textButton} onClick={reset}>조건 지우기</button></div>{query.isError&&<p role="status" className={s.caution}>새 강좌 정보를 가져오지 못했어요. 오래된 정보는 보여드리지 않아요. <button onClick={()=>query.refetch()}>다시 확인</button></p>}
    <button type="button" className={s.extraProgramsTrigger} aria-haspopup="dialog" onClick={()=>open('extraPrograms')}><span>테니스·축구도 찾아보세요</span><Info size={18} aria-hidden/></button>
    {expired?<div className={s.empty}><RefreshCw size={32} aria-hidden/><h3>수업 정보를 다시 확인한 뒤 보여드릴게요</h3><button className={s.secondary} onClick={()=>query.refetch()}>다시 확인</button></div>:!found.length?<div className={s.empty}><Search size={36} aria-hidden/><h3>이 조건에 맞는 강좌가 없어요</h3><p>{suggestions.length?'조건을 조금 바꾸면 찾을 수 있어요':'다른 종목이나 조건으로 찾아보세요'}</p>{suggestions.map(x=><button className={s.alternative} data-alternative={x.id} key={x.id} onClick={()=>{const previous={filters:clone(filters),answered:[...answered],question:review};apply(x.filters);notify('조건을 바꿨어요',()=>{const state=useAppStore.getState();if(state.filters.mode===previous.filters.mode)useAppStore.setState(previous);else useAppStore.setState({searches:{...state.searches,[previous.filters.mode]:previous}});});}}><span>{x.label}</span><strong>{x.count.toLocaleString()}개</strong></button>)}<button className={s.textButton} onClick={reset}>모든 조건 해제</button></div>:<div id="results">{found.slice(0,shown).map(item=>'a' in item?<TogetherCard key={item.id} pair={item as Pair} added={sameFamilySelection(ids,[item.a.id,item.b.id],filters)} onDetail={detail} onAdd={()=>add([item.a,item.b])}/>:<CourseCard key={item.id} course={item as Course} added={ids.includes(item.id)} conflictDays={ids.includes(item.id)?[]:[...new Set(conflictsFor(item as Course,planned).flatMap(c=>c.lessonDays.filter(d=>(item as Course).lessonDays.includes(d))))].sort()} onDetail={()=>detail(item as Course)} onAdd={()=>add([item as Course])}/>)}</div>}
    {shown<found.length&&<button className={`${s.secondary} ${s.full}`} onClick={()=>setShown(n=>n+24)}>더 보기 ({shown.toLocaleString()}/{found.length.toLocaleString()})</button>}
    </div>
   </section>}
   {route.page==='plan'&&<section className={s.content} id="plan-page"><Plan data={data} courses={courses} notify={notify} find={()=>navigate('explore')}/></section>}
   {route.page==='saved'&&<section className={s.content} id="saved-page"><Saved notify={notify} openPlan={key=>open('savedPlan',{plan:key})} find={()=>navigate('explore')}/></section>}
  </main>
  <nav className={s.nav} aria-label="주요 메뉴">{[{id:'explore',label:PAGE_LABELS.explore,Icon:Search},{id:'plan',label:PAGE_LABELS.plan,Icon:CalendarDays},{id:'saved',label:PAGE_LABELS.saved,Icon:Bookmark}].map(({id,label,Icon})=><button key={id} aria-label={label+(id==='plan'&&ids.length>0?' '+ids.length+'개':'')} aria-current={route.page===id?'page':undefined} onClick={()=>navigate(id)}><span className={s.navIcon}><Icon size={23} aria-hidden/>{id==='plan'&&ids.length>0&&<b aria-hidden="true">{ids.length>99?'99+':ids.length}</b>}</span><span className={s.navLabel}>{label}</span></button>)}</nav>
 </div>
 <Dialog.Root open={!!sheet&&!introVisible} onOpenChange={open=>{if(!open)closeSheet();}}><Dialog.Portal><ModalLayer><Dialog.Overlay className={s.overlay} onPointerDown={event=>{if(event.target===event.currentTarget){event.preventDefault();event.stopPropagation();closeSheet();}}}/><Dialog.Content aria-labelledby="sheet-title" className={`${s.sheet} ${sheet==='savedPlan'?s.savedSheet:(sheet==='extraPrograms'||sheet==='sources')?s.infoModal:''}`} onCloseAutoFocus={event=>{event.preventDefault();const target=returnFocus.current?.isConnected?returnFocus.current:document.querySelector<HTMLElement>('#saved-page button[data-saved-open]');target?.focus({preventScroll:true});}} onOpenAutoFocus={event=>{event.preventDefault();requestAnimationFrame(()=>document.getElementById('sheet-title')?.focus({preventScroll:true}));}}>
  {sheet!=='savedPlan'&&sheet!=='extraPrograms'&&sheet!=='sources'&&<button className={s.handle} aria-label="선택창 닫기" onClick={()=>{if(!dragged.current)closeSheet();dragged.current=false;}} onPointerDown={e=>{dragged.current=false;dragY.current=e.clientY;e.currentTarget.setPointerCapture(e.pointerId);}} onPointerUp={e=>{if(dragY.current!==null&&e.clientY-dragY.current>65){e.preventDefault();dragged.current=true;dragY.current=null;closeSheet();}else dragY.current=null;}}><span/></button>}
  <div className={s.sheetHeading}><Dialog.Title id="sheet-title" tabIndex={-1}>{title}</Dialog.Title><Dialog.Close className={s.iconButton} aria-label="닫기"><X size={21} aria-hidden/></Dialog.Close></div><Dialog.Description className={s.srOnly}>{sheet==='sportGroups'?'운동군을 고르면 바로 목록에 반영됩니다.':isFilter?'조건 적용을 누르면 목록에 반영됩니다.':sheet==='savedPlan'?'저장한 시간표의 요일별 수업과 비용을 확인할 수 있어요.':'강좌와 데이터에 대한 상세 안내입니다.'}</Dialog.Description>
  {sheet==='sportGroups'?<div className={s.sheetBody}><SportGroupChoices courses={courses} filters={filters} person={person} disabled={expired} onChoose={value=>{const draft=clone(useAppStore.getState().filters);draft[person].sport=value;apply(draft,[`${person}.sport`]);closeSheet();}} onBrowse={()=>{open('sport',{person},true);requestAnimationFrame(()=>document.getElementById('sheet-title')?.focus({preventScroll:true}));}}/></div>:sheet==='extraPrograms'?<ExtraPrograms/>:sheet==='conditions'?<AdditionalConditions courses={courses} onApply={f=>{apply(f);closeSheet();}}/>:sheet==='savedPlan'?<div className={s.savedSheetBody} id="saved-detail-page">{data&&savedPlan?<SavedPlanDetail key={savedPlan} planKey={savedPlan} data={data} courses={courses}/>:<p>{query.isError?'시간표를 불러오지 못했어요':'시간표를 불러오는 중이에요'}</p>}</div>:isFilter?<FilterEditor key={route.params.toString()} section={sheet as Section} person={person} courseList={courses} sharedOnly={route.params.get('scope')==='shared'} onApply={(f,ts)=>{apply(f,ts);closeSheet();}}/>:sheet==='detail'?selected?<Detail course={selected}/>:<p className={s.sheetBody}>현재 목록에서 찾을 수 없는 강좌예요</p>:data?<Sources data={data}/>:<p className={s.sheetBody}>자료를 불러오는 중이에요</p>}
 </Dialog.Content></ModalLayer></Dialog.Portal></Dialog.Root>
 {toast&&<div className={s.toast} role="status"><span>{toast.message}</span><button className={s.toastDismiss} aria-label="알림 닫기" onClick={()=>{clearTimeout(timer.current);setToast(null);}}><X size={18} aria-hidden/></button>{(toast.destination||toast.undo)&&<div className={s.toastActions}>{toast.destination&&<button onClick={()=>{clearTimeout(timer.current);setToast(null);navigate(toast.destination!);}}>{PAGE_LABELS[toast.destination]} 보기</button>}{toast.undo&&<button onClick={()=>{toast.undo?.();clearTimeout(timer.current);setToast(null);}}>되돌리기</button>}</div>}</div>}
 </>;
}
