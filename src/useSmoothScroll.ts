import {useEffect} from 'react';

// Short, time-based smoothing for wheel input; touch, keyboard and zoom remain native.
export default function useSmoothScroll(){
 useEffect(()=>{
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),pointer=matchMedia('(any-pointer: fine)');
  let frame=0,active:HTMLElement|null=null,destination=0,lastTime=0,lastWritten=0,direction=0;
  const stop=()=>{cancelAnimationFrame(frame);frame=0;active=null;direction=0;};
  const maximum=(element:HTMLElement)=>Math.max(0,element.scrollHeight-element.clientHeight);
  const surface=(event:WheelEvent)=>{
   const dialog=document.querySelector('[role="dialog"]');
   for(const node of event.composedPath()){
    if(!(node instanceof HTMLElement))continue;
    if(node===document.body||node===document.documentElement)break;
    if(/auto|scroll/.test(getComputedStyle(node).overflowY)&&node.scrollHeight>node.clientHeight+1)return node;
   }
   if(dialog||getComputedStyle(document.body).overflowY==='hidden')return null;
   return document.scrollingElement as HTMLElement|null;
  };
  const step=(time:number)=>{
   if(!active||!active.isConnected||reduced.matches){stop();return;}
   // External scrolling (focus, history or scrollbar dragging) takes precedence.
   if(Math.abs(active.scrollTop-lastWritten)>2){stop();return;}
   destination=Math.max(0,Math.min(maximum(active),destination));
   const dt=Math.min(40,Math.max(1,time-lastTime));lastTime=time;
   const remaining=destination-active.scrollTop;
   const next=Math.abs(remaining)<2?destination:active.scrollTop+remaining*(1-Math.exp(-dt/45));
   active.scrollTo({top:next,behavior:'instant'});lastWritten=active.scrollTop;
   if(Math.abs(destination-lastWritten)<1){stop();return;}
   frame=requestAnimationFrame(step);
  };
  const wheel=(event:WheelEvent)=>{
   if(event.defaultPrevented||!event.cancelable||reduced.matches||!pointer.matches||event.ctrlKey||event.metaKey||event.shiftKey||Math.abs(event.deltaX)>Math.abs(event.deltaY)||!event.deltaY){stop();return;}
   if(event.target instanceof Element&&event.target.closest('input,textarea,select,[contenteditable="true"]')){stop();return;}
   const element=surface(event);if(!element){stop();return;}
   const current=element.scrollTop,sign=Math.sign(event.deltaY),max=maximum(element);
   if(sign<0&&current<=0||sign>0&&current>=max-1){stop();return;}
   event.preventDefault();
   if(active!==element||direction!==sign||Math.abs(current-lastWritten)>2){stop();active=element;destination=current;lastWritten=current;lastTime=performance.now();}
   direction=sign;
   const unit=event.deltaMode===1?16:event.deltaMode===2?element.clientHeight:1;
   const distance=event.deltaY*unit*.85,limit=element.clientHeight*.75;
   destination=Math.max(0,Math.min(max,current+Math.max(-limit,Math.min(limit,destination-current+distance))));
   if(!frame)frame=requestAnimationFrame(step);
  };
  document.addEventListener('wheel',wheel,{passive:false});
  const inputs=['pointerdown','touchstart','keydown','visibilitychange'] as const;
  const routes=['blur','popstate','hashchange','first-exercise-route'] as const;
  inputs.forEach(event=>document.addEventListener(event,stop,{passive:true,capture:true}));
  routes.forEach(event=>window.addEventListener(event,stop));
  reduced.addEventListener('change',stop);
  return()=>{stop();document.removeEventListener('wheel',wheel);inputs.forEach(event=>document.removeEventListener(event,stop,true));routes.forEach(event=>window.removeEventListener(event,stop));reduced.removeEventListener('change',stop);};
 },[]);
}
