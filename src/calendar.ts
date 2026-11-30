import type {Course} from './types';
export interface CalendarClosure {center:string;month:string;dates:string[];sourceUrl:string;lessonsOnly?:boolean;}
export function closureApplies(c:Course,x:{center:string;month:string;lessonsOnly?:boolean}){return x.center===c.center&&x.month===c.month&&(!x.lessonsOnly||['intro','beginner','experienced','group'].includes(c.level));}
export function calendarText(courses:Course[],closures:CalendarClosure[]=[]){
 const escape=(s:string)=>s.replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Gappun//KO','CALSCALE:GREGORIAN','X-WR-CALNAME:가뿐 비교 시간표'];
 courses.forEach(c=>{const [year,month]=c.month.split('-').map(Number),last=new Date(Date.UTC(year,month,0)).getUTCDate();
  for(let day=1;day<=last;day++){
   if(!c.lessonDays.includes((new Date(Date.UTC(year,month-1,day)).getUTCDay()+6)%7))continue;
   const date=`${c.month}-${String(day).padStart(2,'0')}`;
   const applicable=closures.filter(x=>closureApplies(c,x));
   if(applicable.some(x=>x.dates.includes(date)))continue;
   const format=(mins:number)=>new Date(Date.UTC(year,month-1,day,Math.floor(mins/60)-9,mins%60)).toISOString().replace(/[-:]/g,'').replace('.000','');
   const notice=applicable.length?'확인한 휴관·휴강일 제외: '+[...new Set(applicable.flatMap(x=>x.dates))].join(', ')+'. '+applicable.map(x=>x.sourceUrl).join(' '):'휴관·휴강일을 확인하지 못했습니다.';
   lines.push('BEGIN:VEVENT',`UID:${c.id}-${day}@first-exercise`,'DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),'DTSTART:'+format(c.startMin),'DTEND:'+format(c.endMin),'STATUS:TENTATIVE','TRANSP:TRANSPARENT','SUMMARY:'+escape('비교 · '+c.name),'LOCATION:'+escape(c.centerName),'DESCRIPTION:'+escape('수강 신청 전 비교용 일정입니다. 수강월과 요일로 만든 예상 일정이며 실제 개강·종강·보강일과 다를 수 있습니다. '+notice+' 다른 공휴일·임시 휴강은 센터에서 확인해 주세요. '+c.sourceUrl),'END:VEVENT');
  }
 });lines.push('END:VCALENDAR');
 return lines.map(line=>{const parts:string[]=[];let part='',n=0;for(const ch of line){const size=new TextEncoder().encode(ch).length;if(n+size>74){parts.push(part);part=' ';n=1;}part+=ch;n+=size;}parts.push(part);return parts.join('\r\n');}).join('\r\n')+'\r\n';
}
export function downloadCalendar(courses:Course[],closures:CalendarClosure[]=[]){const url=URL.createObjectURL(new Blob([calendarText(courses,closures)],{type:'text/calendar;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='가뿐-비교시간표.ics';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
