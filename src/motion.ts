import {useLayoutEffect,useRef} from 'react';

export const reducedMotion=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const scrollBehavior=():ScrollBehavior=>reducedMotion()?'instant':'smooth';

// Focus follows the explicit next/previous action, without an unrelated jump to results.
export function revealQuestion(){
 requestAnimationFrame(()=>{
  const question=document.getElementById('questions'),heading=question?.querySelector<HTMLElement>('h2');
  heading?.focus({preventScroll:true});
  if(!question)return;
  const top=question.getBoundingClientRect().top;
  if(top<72||top>window.innerHeight-120)window.scrollTo({top:Math.max(0,window.scrollY+top-76),behavior:scrollBehavior()});
 });
}

export function useScreenMotion(page:string,mode:string,question:string){
 const previous=useRef({page,mode,question});
 useLayoutEffect(()=>{
  const before=previous.current;previous.current={page,mode,question};
  const pageChanged=before.page!==page,modeChanged=before.mode!==mode,questionChanged=before.question!==question;
  if(!pageChanged&&!modeChanged&&!questionChanged||reducedMotion())return;
  const target=document.querySelector<HTMLElement>(pageChanged||page!=='explore'?`#${page}-page`:'#questions');
  if(!target)return;
  const order=pageChanged?['explore','plan','saved']:modeChanged?['solo','family']:['region','a.sport','a.group','a.level'];
  const from=pageChanged?before.page:modeChanged?before.mode:before.question,to=pageChanged?page:modeChanged?mode:question;
  const direction=order.indexOf(to)>=order.indexOf(from)?1:-1;
  const animation=target.animate([{opacity:.35,translate:`${direction*(pageChanged?12:8)}px 0`},{opacity:1,translate:'0 0'}],{duration:pageChanged?220:180,easing:'cubic-bezier(.22,1,.36,1)'});
  const media=window.matchMedia('(prefers-reduced-motion: reduce)'),cancel=()=>{if(media.matches)animation.cancel();};
  media.addEventListener('change',cancel);
  return()=>{animation.cancel();media.removeEventListener('change',cancel);};
 },[page,mode,question]);
}
