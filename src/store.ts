import {create} from 'zustand';
import {emptyWorkspace,readWorkspace,writeWorkspace,type Workspace} from './workspace';
import {changeTopic,clone,initialFilters,resetSection,topics} from './domain';
import type {Filters,Person,SavedPlan,Section,Topic,FamilyQuestionProgress,PersonQuestionStep} from './types';
import {backupBrowserState,validSnapshotCourse} from './savedSnapshot';
export const SAVED_KEY='first-exercise-plans';
export function readSaved(storage:Pick<Storage,'getItem'>|undefined):SavedPlan[]{
 try{const v=JSON.parse(storage?.getItem(SAVED_KEY)||'[]');return Array.isArray(v)?v.filter(x=>x&&Array.isArray(x.ids)&&x.ids.every((s:unknown)=>typeof s==='string')&&Array.isArray(x.names)&&x.names.every((s:unknown)=>typeof s==='string')&&typeof x.center==='string'&&typeof x.month==='string').slice(0,20).map(x=>({...x,people:Array.isArray(x.people)&&x.people.length===2&&x.people.every((p:unknown)=>typeof p==='string')?x.people:undefined,snapshotCourses:Array.isArray(x.snapshotCourses)?x.snapshotCourses.filter(validSnapshotCourse):undefined,snapshotCapturedAt:typeof x.snapshotCapturedAt==='string'?x.snapshotCapturedAt:undefined})):[];}catch{return [];}
}
function initialSaved(){try{return readSaved(typeof window==='undefined'?undefined:window.localStorage);}catch{return [];}}
function initialWorkspace(){try{return readWorkspace(typeof window==='undefined'?undefined:window.localStorage);}catch{return emptyWorkspace();}}
try{if(typeof window!=='undefined')backupBrowserState(window.localStorage);}catch{}
const workspace=initialWorkspace();
interface AppState {
 searches:Workspace['searches'];
 workspaceStorageError:boolean;
 familyQuestions:FamilyQuestionProgress;selectFamilyPerson:(person:Person)=>void;familyNext:()=>void;familyPrevious:()=>void;familyReview:(step:PersonQuestionStep)=>void;
 filters:Filters;answered:Topic[];question:Topic|null;planIds:string[];soloPlanIds:string[];familyPlanIds:string[];familyPeople:[string,string]|null;saved:SavedPlan[];
 apply:(f:Filters,answered?:Topic[])=>void;answer:(topic:Topic,value:string|number)=>void;
 next:(topic:Topic)=>void;skip:(topic:Topic)=>void;review:(topic:Topic)=>void;clear:(section:Section,person?:Person)=>void;reset:()=>void;
 mode:(mode:Filters['mode'])=>void;setPlan:(ids:string[])=>void;save:(items:SavedPlan[])=>boolean;
}
export const useAppStore=create<AppState>((set,get)=>({
 ...workspace,planIds:workspace.filters.mode==='solo'?workspace.soloPlanIds:workspace.familyPlanIds,saved:initialSaved(),workspaceStorageError:false,
 selectFamilyPerson:active=>set(s=>({familyQuestions:{...s.familyQuestions,active}})),
 familyReview:step=>set(s=>({familyQuestions:{...s.familyQuestions,[s.familyQuestions.active]:step}})),
 familyNext:()=>set(s=>{
  const {active}=s.familyQuestions,step=s.familyQuestions[active],steps:PersonQuestionStep[]=['sport','group','level','done'];
  if(step==='done')return {};
  return {familyQuestions:{...s.familyQuestions,[active]:steps[steps.indexOf(step)+1]},answered:[...new Set([...s.answered,`${active}.${step}` as Topic])]};
 }),
 familyPrevious:()=>set(s=>{const {active}=s.familyQuestions,steps:PersonQuestionStep[]=['sport','group','level','done'];return {familyQuestions:{...s.familyQuestions,[active]:steps[Math.max(0,steps.indexOf(s.familyQuestions[active])-1)]}};}),
 apply:(filters,answered=[])=>set(s=>({filters:clone(filters),answered:[...new Set([...s.answered,...answered,...(answered.includes('center')?['region' as const]:[])])],question:s.question??currentQuestion(s.filters,s.answered,null)})),
 answer:(topic,value)=>set(s=>({filters:changeTopic(s.filters,topic,value),answered:[...new Set([...s.answered,topic])],question:topic})),
 next:topic=>set(s=>{const list=topics(s.filters),i=list.indexOf(topic);return {answered:[...new Set([...s.answered,topic])],question:list[i+1]??list[0]};}),
 skip:topic=>set(s=>({answered:[...new Set([...s.answered,topic])],question:null})),
 review:question=>set({question}),
 clear:(section,person='a')=>set(s=>({filters:resetSection(s.filters,section,person),answered:s.answered.filter(t=>!(section==='center'&&t==='region')&&t!==section&&t!==`${person}.${section==='people'?'group':section}`),question:null})),
 reset:()=>set(s=>({filters:{...initialFilters(),mode:s.filters.mode},answered:[],question:null,familyQuestions:emptyWorkspace().familyQuestions})),
 mode:mode=>set(s=>{
  if(mode===s.filters.mode)return {};
  const current={filters:clone(s.filters),answered:[...s.answered],question:s.question};
  const next=s.searches[mode];
  return {searches:{...s.searches,[s.filters.mode]:current},filters:next?clone(next.filters):{...initialFilters(),mode},answered:next?[...next.answered]:[],question:next?.question??null,planIds:mode==='solo'?s.soloPlanIds:s.familyPlanIds};
 }),
 setPlan:planIds=>set(s=>({planIds:[...new Set(planIds)],...(s.filters.mode==='solo'?{soloPlanIds:[...new Set(planIds)]}:{familyPlanIds:[...new Set(planIds)]})})),
 save:items=>{try{if(!backupBrowserState(window.localStorage))return false;window.localStorage.setItem(SAVED_KEY,JSON.stringify(items.slice(0,20)));set({saved:items.slice(0,20)});return true;}catch{return false;}},
}));
export function currentQuestion(f:Filters,answered:Topic[],review:Topic|null){const available=topics(f);return review&&available.includes(review)?review:available.find(t=>!answered.includes(t))||available[available.length-1];}
export function restoreModePlan(mode:Filters['mode'],ids:string[]){
 const state=useAppStore.getState();if(state.filters.mode===mode)state.setPlan(ids);
 else useAppStore.setState(mode==='solo'?{soloPlanIds:[...ids]}:{familyPlanIds:[...ids]});
}

// Persist only working choices; saved snapshots keep their existing separate key.
// Synchronous writes ensure a reload immediately after a click keeps that action.
useAppStore.subscribe((state,previous)=>{
 if(typeof window==='undefined'||(['searches','filters','answered','question','familyQuestions','soloPlanIds','familyPlanIds','familyPeople'] as const).every(key=>state[key]===previous[key]))return;
 let ok=false;try{ok=writeWorkspace(window.localStorage,state);}catch{}
 if(state.workspaceStorageError===ok)useAppStore.setState({workspaceStorageError:!ok});
});
