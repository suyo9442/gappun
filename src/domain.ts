import type {Catalog,Course,Filters,Pair,Profile,Topic} from './types';
import {matchesLocation} from './locations';
export const DAYS=['월','화','수','목','금','토','일'];
export const CENTERS:Record<string,string>={all:'모든 센터',swimming:'올림픽수영장',ilsan:'일산스포츠센터',bundang:'분당스포츠센터',olympic:'올림픽스포츠센터'};
export const GROUPS={all:'모든 대상',adult:'성인',teen:'청소년',child:'어린이',preschool:'유아'};
export const LEVELS={intro:'입문',beginner:'초급·기초',experienced:'경험자',unknown:'수준 확인 필요',self:'자유이용',group:'단체 전용'};
export const won=(n:number)=>n.toLocaleString('ko-KR')+'원';
export const timeText=(n:number)=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
export const dayText=(ds:number[])=>ds.map(d=>DAYS[d]).join('·');
export const clone=<T,>(v:T):T=>structuredClone(v);
export const blankProfile=():Profile=>({sport:'all',group:'all',level:'all',gender:'all',birthYear:null,days:[0,1,2,3,4,5,6],after:0,before:1440,budget:null});
export const initialFilters=():Filters=>({mode:'solo',center:'all',a:blankProfile(),b:blankProfile(),sameDays:false,maxWait:null,totalBudget:null});
export const sportName=(s:string)=>s==='S.N.P.E'?'SNPE':s;
export const CATEGORIES=[{id:'water',label:'수영·수중운동',emoji:'🏊'},{id:'strength',label:'헬스·근력',emoji:'🏋️'},{id:'balance',label:'요가·필라테스',emoji:'🧘'},{id:'dance',label:'댄스·발레',emoji:'💃'},{id:'ball',label:'구기·라켓',emoji:'🏸'},{id:'other',label:'그 밖의 강좌',emoji:'⛸️'},{id:'culture',label:'문화·교양',emoji:'🎵'}];
export const PRIMARY_CATEGORIES=CATEGORIES.filter(c=>c.id!=='other'&&c.id!=='culture');
export function category(s:string){
 if(/가요교실/.test(s))return 'culture';
 if(/수영|수구|아쿠아|스위밍/.test(s))return 'water';
 if(/필라테스|요가|스트레칭|SNPE|S.N.P.E/.test(s))return 'balance';
 if(/댄스|발레|에어로빅|줌바/.test(s))return 'dance';
 if(/골프|농구|배드민턴|탁구|스쿼시|당구|테니스|축구/.test(s))return 'ball';
 if(/헬스|HIIT|TRX|바디|핏|서킷|트레이닝|사이클|스피닝|다이어트/.test(s))return 'strength';
 return 'other';
}
export const sportLabel=(s:string)=>s==='all'?'모든 종목':s.startsWith('@')?CATEGORIES.find(x=>x.id===s.slice(1))?.label||s:s;
export function matches(c:Course,p:Profile,center='all'){
 if(!matchesLocation(c.center,center))return false;
 if(p.sport!=='all'&&(p.sport.startsWith('@')?category(c.sport)!==p.sport.slice(1):sportName(c.sport)!==p.sport))return false;
 if(p.group!=='all'&&!c.groups.includes(p.group))return false;
 if(p.gender!=='all'&&c.gender!=='any'&&c.gender!==p.gender)return false;
 if(c.birthRange&&p.birthYear!==null&&(p.birthYear<c.birthRange[0]||p.birthYear>c.birthRange[1]))return false;
 // Official Bundang curriculum starts skating beginners with walking/ice adaptation.
 if(p.level==='intro'&&!(c.level==='intro'||c.level==='beginner'&&c.center==='bundang'&&/스케이트/.test(c.sport)&&c.curriculumVerified!==false))return false;
 if(p.level==='experienced'&&c.level!=='experienced')return false;
 return (p.budget===null||c.price<=p.budget)&&c.startMin>=p.after&&c.endMin<=p.before&&c.lessonDays.length>0&&c.lessonDays.every(d=>p.days.includes(d));
}
export const singles=(courses:Course[],f:Filters)=>courses.filter(c=>matches(c,f.a,f.center));
// Compare every profile field, including future fields. Weekdays are a set, not an ordering.
export function sameProfile(a:Profile,b:Profile){
 const key=(p:Profile)=>JSON.stringify(Object.keys(p).sort().map(k=>[k,k==='days'?[...new Set(p.days)].sort():p[k as keyof Profile]]));
 return key(a)===key(b);
}
export function sameFamilySelection(ids:string[],next:string[],f:Filters){
 return ids.length===2&&next.length===2&&(ids.every((id,i)=>id===next[i])||sameProfile(f.a,f.b)&&ids[0]===next[1]&&ids[1]===next[0]);
}
export function families(courses:Course[],f:Filters):Pair[]{
 const eligible=courses.filter(c=>!['group','self'].includes(c.level)),aa=eligible.filter(c=>matches(c,f.a,f.center)),bb=eligible.filter(c=>matches(c,f.b,f.center));
 const byCenter=new Map<string,Course[]>();for(const c of bb){const key=c.center+'|'+c.month;const v=byCenter.get(key)||[];v.push(c);byCenter.set(key,v);}
 const out:Pair[]=[],interchangeable=sameProfile(f.a,f.b);
 for(const a of aa)for(const b of byCenter.get(a.center+'|'+a.month)||[]){
  if(a.id===b.id||interchangeable&&a.id>b.id)continue;
  const common=a.lessonDays.filter(d=>b.lessonDays.includes(d));if(!common.length)continue;
  const extraA=a.lessonDays.filter(d=>!common.includes(d)),extraB=b.lessonDays.filter(d=>!common.includes(d));
  if(f.sameDays&&(extraA.length||extraB.length))continue;
  const overlap=Math.min(a.endMin,b.endMin)-Math.max(a.startMin,b.startMin);if(overlap<=0)continue;
  const span=Math.max(a.endMin,b.endMin)-Math.min(a.startMin,b.startMin),waitA=span-(a.endMin-a.startMin),waitB=span-(b.endMin-b.startMin),price=a.price+b.price;
  if(f.maxWait!==null&&Math.max(waitA,waitB)>f.maxWait||f.totalBudget!==null&&price>f.totalBudget)continue;
  out.push({id:a.id+'-'+b.id,a,b,common,extraA,extraB,overlap,waitA,waitB,price});
 }
 return out.sort((a,b)=>a.waitA+a.waitB-b.waitA-b.waitB||b.overlap-a.overlap||a.price-b.price);
}
export const results=(courses:Course[],f:Filters):Course[]|Pair[]=>f.mode==='family'?families(courses,f):singles(courses,f);
export function expiresAt(data:Catalog){return Math.min(...data.liveSources.map(s=>Date.parse(s.observedAt)))+Math.min(26,data.freshnessHours||26)*3600000;}
export function stale(data:Catalog,now=Date.now()){return !data.liveSources.length||data.liveSources.some(s=>!Number.isFinite(Date.parse(s.observedAt))||Date.parse(s.observedAt)>now+300000)||!Number.isFinite(expiresAt(data))||now>=expiresAt(data);}
export function freshCourses(data:Catalog,now=Date.now()){
 if(stale(data,now))return [];
 const kst=new Date(now+9*3600000),month=kst.getUTCFullYear()*12+kst.getUTCMonth();
 return data.courses.filter(c=>{const [y,m]=c.month.split('-').map(Number),i=y*12+m-1;return i>=month&&i<=month+1&&!c.name.includes('폐강');});
}
// Browsing may use a dated snapshot. Do not change freshCourses: it retains its strict freshness contract.
export function browsableCourses(data:Catalog,now=Date.now()){
 const available=data.courses.filter(c=>!c.name.includes('폐강'));
 const kst=new Date(now+9*3600000),month=kst.getUTCFullYear()*12+kst.getUTCMonth();
 const current=available.filter(c=>{const [y,m]=c.month.split('-').map(Number),i=y*12+m-1;return i>=month&&i<=month+1;});
 if(current.length)return current;
 const lastMonth=available.map(c=>c.month).sort().at(-1);
 return available.filter(c=>c.month===lastMonth);
}
export function catalogCheckedDate(data:Catalog){
 const at=Math.min(...data.liveSources.map(s=>Date.parse(s.observedAt)));
 return Number.isFinite(at)?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric'}).format(at):'이전';
}
export function validate(f:Filters){
 for(const p of f.mode==='family'?[f.a,f.b]:[f.a]){
  if(!p.days.length)return '다닐 수 있는 요일을 하나 이상 골라주세요';
  if(!Number.isFinite(p.after)||!Number.isFinite(p.before)||p.after>=p.before)return '마치는 시간을 시작 시간보다 늦게 골라주세요';
  if(p.birthYear!==null&&(!Number.isInteger(p.birthYear)||p.birthYear<1920||p.birthYear>new Date().getFullYear()))return '출생연도를 확인해 주세요';
 }return '';
}
export function resetSection(f:Filters,section:string,person:'a'|'b'='a'){
 const n=clone(f),blank=blankProfile();
 if(section==='center')n.center='all';
 if(section==='sport')n[person].sport='all';
 if(section==='people'){n[person].group='all';n[person].gender='all';n[person].birthYear=null;}
 if(section==='level')n[person].level='all';
 if(section==='schedule')for(const p of [n.a,n.b]){p.days=[...blank.days];p.after=0;p.before=1440;}
 if(section==='budget'){n.a.budget=n.b.budget=n.totalBudget=null;}
 if(section==='family'){n.sameDays=false;n.maxWait=null;}
 return n;
}
export function topics(f:Filters):Topic[]{return f.mode==='family'?['region','a.sport','b.sport','a.group','b.group','a.level','b.level']:['region','a.sport','a.group','a.level'];}
export function changeTopic(f:Filters,topic:Topic,value:string|number):Filters{
 const n=clone(f);
 if(topic.includes('.')){const [p,k]=topic.split('.') as ['a'|'b','sport'|'group'|'level'];Object.assign(n[p],{[k]:value});}
 if(topic==='region')n.center=value==='all'?'all':'@'+value;
 if(topic==='center')n.center=String(value);
 if(topic==='budget'){if(n.mode==='family')n.totalBudget=Number(value)||null;else n.a.budget=Number(value)||null;}
 if(topic==='schedule')for(const p of [n.a,n.b]){
  p.days=value==='weekend'?[5,6]:value==='weekday'?[0,1,2,3,4]:[0,1,2,3,4,5,6];
  p.after=value==='evening'?1080:value==='morning'?360:0;p.before=value==='morning'?720:1440;
 }return n;
}
export function uncertainty(c:Course){return [...new Set([...(c.level==='unknown'?['수준 확인 필요']:[]),...(!c.groups.length?['수강 대상 확인 필요']:[]),...(c.birthRange?['출생연도 조건 있음']:[])])];}
