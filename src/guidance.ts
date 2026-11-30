import {closureApplies} from './calendar';
import {useQuery} from '@tanstack/react-query';
import reviewed from '../data/official-guidance.json';
import type {Course} from './types';
export {reviewed};
export interface GuidanceState {
 sources:Record<string,{status:string;checkedAt:string;reviewHash:string}>;
 tennis:{status:string;checkedAt:string;rows:{label:string;hours:number[]}[]};
}
export function guidanceVerified(state:GuidanceState|undefined,key:string,now=Date.now()){
 const value=state?.sources?.[key],source=reviewed.sources[key as keyof typeof reviewed.sources];
 const age=now-Date.parse(value?.checkedAt??'');
 return !!source&&value?.status==='verified'&&value.reviewHash===source.sha256&&age>=0&&age<26*3600000;
}
export function useGuidance(){return useQuery<GuidanceState>({queryKey:['official-guidance'],queryFn:async({signal})=>{
 const r=await fetch('guidance.json',{signal,cache:'no-store'});if(!r.ok)throw Error('안내 확인 필요');
 const data=await r.json();if(!data||typeof data.sources!=='object'||!data.tennis)throw Error('안내 형식 확인 필요');return data;
},refetchInterval:60_000});}
export function verifiedClosures(courses:Course[],state:GuidanceState|undefined,now=Date.now()){
 return reviewed.closures.filter(x=>courses.some(c=>closureApplies(c,x))&&guidanceVerified(state,x.source,now));
}
