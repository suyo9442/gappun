import {useEffect,useState} from 'react';
import {QueryClient,useQuery} from '@tanstack/react-query';
import {expiresAt,stale} from './domain';
import {applyTitleWeekdays} from './courseDays';
import type {Catalog} from './types';
export const queryClient=new QueryClient({defaultOptions:{queries:{retry:2,staleTime:60_000,refetchOnWindowFocus:true,refetchOnReconnect:true}}});
export function parseCatalog(value:unknown):Catalog {
 const d=value as Catalog;
 if(!d||!Array.isArray(d.courses)||!d.courses.length||!Array.isArray(d.liveSources)||!d.liveSources.length||!Array.isArray(d.sources)||typeof d.snapshotId!=='string')throw Error('강좌 자료의 형식을 확인하지 못했어요.');
 const ids=new Set<string>();
 for(const c of d.courses){
  if(!c||typeof c.id!=='string'||ids.has(c.id)||typeof c.name!=='string'||typeof c.sport!=='string'||!/^\d{4}-\d{2}$/.test(c.month)||!Array.isArray(c.lessonDays)||!Array.isArray(c.optionalDays)||!Array.isArray(c.groups)||!Array.isArray(c.warnings)||!Number.isFinite(c.price)||c.price<0||!Number.isFinite(c.startMin)||!Number.isFinite(c.endMin)||c.startMin>=c.endMin)throw Error('강좌 자료를 검증하지 못했어요.');
  for(const link of [c.sourceUrl,c.enrollmentUrl]){const u=new URL(link);if(u.protocol!=='https:'||u.hostname!=='www.ksponco.or.kr')throw Error('공식 출처 주소를 확인하지 못했어요.');}
  ids.add(c.id);
 }return {...d,courses:d.courses.map(applyTitleWeekdays)};
}
export async function loadCatalog(signal?:AbortSignal,previous?:Catalog):Promise<Catalog & {fallbackUsed?:boolean}> {
 let remote:Catalog|undefined=previous;
 try {
  const timeout=AbortSignal.timeout(5000);
  const r=await fetch('data.json',{signal:signal?AbortSignal.any([signal,timeout]):timeout,cache:'no-store'});
  if(!r.ok)throw Error('강좌를 불러오지 못했어요.');
  remote=parseCatalog(await r.json());
  if(!stale(remote))return remote;
 }catch(error){if(signal?.aborted)throw error;}
 try {
  const backup=parseCatalog((await import('../data/catalog-fallback.json')).default);
  if(!remote||expiresAt(backup)>expiresAt(remote))return {...backup,fallbackUsed:true};
 }catch(error){if(!remote)throw error;}
 return {...remote!,fallbackUsed:true};
}
export function useCatalog(){return useQuery({queryKey:['course-catalog'],queryFn:({signal})=>loadCatalog(signal,queryClient.getQueryData<Catalog>(['course-catalog'])),refetchInterval:60_000,refetchIntervalInBackground:false});}
export function useClock(data?:Catalog){
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{
  const tick=()=>setNow(Date.now()),interval=setInterval(tick,30_000);
  const expiry=data?expiresAt(data):Infinity;
  const timeout=Number.isFinite(expiry)&&expiry>Date.now()?setTimeout(tick,Math.min(2_147_483_647,expiry-Date.now()+1)):undefined;
  document.addEventListener('visibilitychange',tick);window.addEventListener('focus',tick);
  return()=>{clearInterval(interval);clearTimeout(timeout);document.removeEventListener('visibilitychange',tick);window.removeEventListener('focus',tick);};
 },[data]);return now;
}
