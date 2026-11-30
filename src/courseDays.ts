import type {Course} from './types';
const weekdays='월화수목금토일';
// Temporary product rule: prefer an explicit course-title schedule. Never infer
// additional free-use days from the difference with the original weekday field.
export function titleWeekdays(name:string):number[]|null {
 if(/\d+(?:[.,·]\d+)*\s*주|격주/.test(name))return null;
 const groups:number[][]=[];
 const brackets=[...name.matchAll(/[([]([^()[\]]*)[)\]]/g)];
 const pattern=/(?<![가-힣])([월화수목금토일](?:요일)?(?:\s*[~∼～–-]\s*[월화수목금토일](?:요일)?|(?:[\s,·.]*[월화수목금토일](?:요일)?)*))(?![가-힣])/g;
 for(const match of name.matchAll(pattern)){
  const start=match.index!,end=start+match[0].length;
  const bracket=brackets.find(b=>b.index!<=start&&b.index!+b[0].length>=end);
  if(bracket&&/자유|휴관|휴무|오리발/.test(bracket[1]))continue;
  if(/^(?:[.\s·/:]*(?:자유|휴관|휴무|오리발))/.test(name.slice(end)))continue;
  if(/(?:휴관|휴무|오리발)\s*[:=]?\s*$/.test(name.slice(0,start)))continue;
  const raw=match[1].replaceAll('요일','').replace(/\s/g,'');
  let days:number[];
  if(/[~∼～–-]/.test(raw)){
   const [a,b]=raw.split(/[~∼～–-]/).map(d=>weekdays.indexOf(d));
   if(a<0||b<a)continue;
   days=Array.from({length:b-a+1},(_,i)=>a+i);
  }else days=[...new Set([...raw].filter(d=>weekdays.includes(d)).map(d=>weekdays.indexOf(d)))].sort();
  // '주5일', '12월' and ordinary words are not weekday declarations.
  if(days.length===1&&!match[1].includes('요일')&&bracket?.[1].trim()!==match[1].trim())continue;
  if(days.length)groups.push(days);
 }
 if(!groups.length||groups.some(g=>g.join()!==groups[0].join()))return null;
 return groups[0];
}
export function applyTitleWeekdays(course:Course):Course {
 const titleDays=titleWeekdays(course.name);
 if(!titleDays||titleDays.some(day=>course.optionalDays.includes(day)))return course;
 if(titleDays.join()===course.lessonDays.join())return course;
 return {...course,lessonDays:titleDays};
}
