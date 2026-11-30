import {clone,initialFilters,topics,validate} from './domain';
import type {Filters,Profile,Topic,FamilyQuestionProgress,PersonQuestionStep} from './types';

export const WORKSPACE_KEY='gappun-workspace-v1';
export interface SearchState {filters:Filters;answered:Topic[];question:Topic|null;}
export interface Workspace {
 searches:Partial<Record<Filters['mode'],SearchState>>;
 filters:Filters;answered:Topic[];question:Topic|null;familyQuestions:FamilyQuestionProgress;
 soloPlanIds:string[];familyPlanIds:string[];familyPeople:[string,string]|null;
}
export const emptyWorkspace=():Workspace=>({searches:{},filters:initialFilters(),answered:[],question:null,familyQuestions:{active:'a',a:'sport',b:'sport'},soloPlanIds:[],familyPlanIds:[],familyPeople:null});
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const money=(x:unknown)=>x===null||typeof x==='number'&&Number.isFinite(x)&&x>=0;
function profile(x:unknown):x is Profile{
 if(!record(x))return false;
 return typeof x.sport==='string'&&x.sport.length>0&&x.sport.length<=200&&
  typeof x.group==='string'&&['all','adult','teen','child','preschool'].includes(x.group)&&typeof x.level==='string'&&['all','intro','experienced'].includes(x.level)&&typeof x.gender==='string'&&['all','female','male'].includes(x.gender)&&
  (x.birthYear===null||Number.isInteger(x.birthYear))&&money(x.budget)&&
  Array.isArray(x.days)&&x.days.length>0&&x.days.length<=7&&new Set(x.days).size===x.days.length&&x.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6)&&
  typeof x.after==='number'&&Number.isFinite(x.after)&&x.after>=0&&typeof x.before==='number'&&Number.isFinite(x.before)&&x.before<=1440&&x.after<x.before;
}
function filters(x:unknown):x is Filters{
 return record(x)&&typeof x.mode==='string'&&['solo','family'].includes(x.mode)&&typeof x.center==='string'&&['all','swimming','olympic','bundang','ilsan','@songpa','@bundang','@ilsan','tennis','soccer'].includes(x.center)&&profile(x.a)&&profile(x.b)&&typeof x.sameDays==='boolean'&&money(x.maxWait)&&money(x.totalBudget)&&!validate(x as unknown as Filters);
}
const ids=(x:unknown)=>Array.isArray(x)&&x.length<=10000&&x.every(id=>typeof id==='string'&&id.length>0&&id.length<=200)?[...new Set(x)] as string[]:[];
function readSearch(raw:unknown,mode?:Filters['mode']):SearchState|null{
 if(!record(raw)||!filters(raw.filters))return null;
 const f=clone(raw.filters);if(mode)f.mode=mode;
 if(['tennis','soccer'].includes(f.center))f.center='@songpa';
 for(const person of [f.a,f.b])if(['테니스','축구'].includes(person.sport))person.sport='all';
 const allowed=[...topics({...f,mode:'family'}),'center'];
 return {filters:f,answered:Array.isArray(raw.answered)?raw.answered.filter((x):x is Topic=>allowed.includes(x)):[],question:typeof raw.question==='string'&&allowed.includes(raw.question)?raw.question as Topic:null};
}
export function readWorkspace(storage:Pick<Storage,'getItem'>|undefined):Workspace{
 const fallback=emptyWorkspace();
 try{
  const raw=JSON.parse(storage?.getItem(WORKSPACE_KEY)||'null');if(!record(raw)||raw.version!==1)return fallback;
  const active=readSearch(raw),f=active?.filters??fallback.filters;
  const searches:Workspace['searches']={};
  if(record(raw.searches)){
   for(const mode of ['solo','family'] as const){const saved=readSearch(raw.searches[mode],mode);if(saved)searches[mode]=saved;}
  }else if(active){
   // Existing shared searches are copied once; all subsequent edits stay mode-specific.
   const other=f.mode==='solo'?'family':'solo';searches[other]=readSearch(raw,other)!;
  }
  const steps:PersonQuestionStep[]=['sport','group','level','done'];
  const inferred=(p:'a'|'b'):PersonQuestionStep=>{
   const current=typeof raw.question==='string'&&raw.question.startsWith(p+'.')?raw.question.slice(2):'';
   if(steps.includes(current as PersonQuestionStep))return current as PersonQuestionStep;
   return steps.slice(0,3).find(step=>!Array.isArray(raw.answered)||!raw.answered.includes(p+'.'+step))??'done';
  };
  const old=record(raw.familyQuestions)?raw.familyQuestions:{};
  const familyQuestions:FamilyQuestionProgress={
   active:old.active==='a'||old.active==='b'?old.active:typeof raw.question==='string'&&raw.question.startsWith('b.')?'b':'a',
   a:steps.includes(old.a as PersonQuestionStep)?old.a as PersonQuestionStep:inferred('a'),
   b:steps.includes(old.b as PersonQuestionStep)?old.b as PersonQuestionStep:inferred('b')
  };
  return {searches,familyQuestions,filters:f,answered:active?.answered??[],question:active?.question??null,
   soloPlanIds:ids(raw.soloPlanIds),familyPlanIds:ids(raw.familyPlanIds),familyPeople:Array.isArray(raw.familyPeople)&&raw.familyPeople.length===2&&raw.familyPeople.every(x=>typeof x==='string')?raw.familyPeople as [string,string]:null};
 }catch{return fallback;}
}
export function writeWorkspace(storage:Pick<Storage,'setItem'>,state:Workspace):boolean{
 try{storage.setItem(WORKSPACE_KEY,JSON.stringify({version:1,searches:state.searches,familyQuestions:state.familyQuestions,filters:state.filters,answered:state.answered,question:state.question,soloPlanIds:state.soloPlanIds,familyPlanIds:state.familyPlanIds,familyPeople:state.familyPeople}));return true;}catch{return false;}
}
