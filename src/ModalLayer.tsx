import {useLayoutEffect,useRef,type ReactNode} from 'react';
import s from './App.module.css';
// Use the visible viewport, including short embedded previews and the onscreen keyboard.
export default function ModalLayer({children}:{children:ReactNode}){
 const ref=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const node=ref.current!,viewport=window.visualViewport;
  // The browser's top layer escapes transformed/clipped preview containers.
  // Radix still owns modal focus, outside interaction, and Escape handling.
  if(typeof node.showPopover==='function')node.showPopover();
  else node.removeAttribute('popover');
  const resize=()=>{node.style.height=`${viewport?.height??window.innerHeight}px`;node.style.top=`${viewport?.offsetTop??0}px`;};
  resize();viewport?.addEventListener('resize',resize);viewport?.addEventListener('scroll',resize);window.addEventListener('resize',resize);
  return()=>{viewport?.removeEventListener('resize',resize);viewport?.removeEventListener('scroll',resize);window.removeEventListener('resize',resize);if(typeof node.hidePopover==='function'&&node.matches(':popover-open'))node.hidePopover();};
 },[]);
 return <div ref={ref} popover="manual" className={s.modalViewport}>{children}</div>;
}
