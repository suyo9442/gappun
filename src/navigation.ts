import {scrollBehavior} from './motion';
import {useSyncExternalStore} from 'react';
const event='first-exercise-route';
const subscribe=(listener:()=>void)=>{window.addEventListener('popstate',listener);window.addEventListener('hashchange',listener);window.addEventListener(event,listener);return()=>{window.removeEventListener('popstate',listener);window.removeEventListener('hashchange',listener);window.removeEventListener(event,listener);};};
export function useRoute(){const hash=useSyncExternalStore(subscribe,()=>location.hash,()=> '#explore');const [p,q]=hash.slice(1).split('?');return {page:['explore','plan','saved'].includes(p)?p:'explore',params:new URLSearchParams(q),hash};}
export function navigate(page:string,params?:Record<string,string>,replace=false){
 const next=`#${page}${params?'?'+new URLSearchParams(params):''}`;
 if(location.hash===next){if(!params)window.scrollTo({top:0,behavior:scrollBehavior()});return;}
 history.replaceState({...history.state,scrollY:scrollY},'',location.href);
 history[replace?'replaceState':'pushState']({app:true,scrollY:params?.sheet?scrollY:0},'',next);
 window.dispatchEvent(new Event(event));
}
export function closeSheet(){
 if(history.state?.app){history.back();return;}
 const [page,query]=location.hash.split('?'),params=new URLSearchParams(query);
 if(params.get('sheet')==='savedPlan'||!params.has('sheet'))params.delete('plan');
 for(const key of ['sheet','person','id'])params.delete(key);
 history.replaceState({scrollY:scrollY},'',(page||'#explore')+(params.size?'?'+params:''));
 window.dispatchEvent(new Event(event));
}
