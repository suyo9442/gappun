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
// 안내 자료는 15분 단위로 갱신하는 별도 주소(VITE_GUIDANCE_URL)와 사이트에 함께 게시한 파일 중 더 최근에 확인한 쪽을 쓴다.
const GUIDANCE_URL=import.meta.env.VITE_GUIDANCE_URL as string|undefined;
async function loadGuidance(url:string,signal?:AbortSignal):Promise<GuidanceState>{
 const r=await fetch(url,{signal,cache:'no-store'});if(!r.ok)throw Error('안내 확인 필요');
 const data=await r.json();if(!data||typeof data.sources!=='object'||!data.tennis)throw Error('안내 형식 확인 필요');return data;
}
export function newerGuidance(items:GuidanceState[]){
 const time=(x:GuidanceState)=>Date.parse(x.tennis.checkedAt??'')||-Infinity;
 return items.reduce((a,b)=>time(b)>time(a)?b:a);
}
export function useGuidance(){return useQuery<GuidanceState>({queryKey:['official-guidance'],queryFn:async({signal})=>{
 const urls=['guidance.json',...(GUIDANCE_URL?[GUIDANCE_URL]:[])];
 const settled=await Promise.allSettled(urls.map(u=>loadGuidance(u,signal)));
 const ok=settled.flatMap(x=>x.status==='fulfilled'?[x.value]:[]);
 if(!ok.length)throw Error('안내 확인 필요');return newerGuidance(ok);
},refetchInterval:60_000});}
export function verifiedClosures(courses:Course[],state:GuidanceState|undefined,now=Date.now()){
 return reviewed.closures.filter(x=>courses.some(c=>closureApplies(c,x))&&guidanceVerified(state,x.source,now));
}
