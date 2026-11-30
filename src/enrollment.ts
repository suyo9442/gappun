import policies from '../data/registration-policies.json';
import type {Course} from './types';
export type Member='new'|'returning';
export type FeeGroup='adult'|'student'|'other';
export const centerPolicy=(center:string)=>policies[center as keyof typeof policies];
export function policyVerified(state:{checkedAt:string;registration:string;discount:string}|undefined,kind:'registration'|'discount',now=Date.now()){
 const age=now-Date.parse(state?.checkedAt??'');return !!state&&state[kind]==='verified'&&age>=0&&age<26*3600000;
}
export function registrationWindow(c:Course,member:Member){
 const p=centerPolicy(c.center);if(!p)return '';
 if(c.center==='ilsan'&&member==='returning')return '재등록 날짜는 센터 확인';
 const [y,m]=c.month.split('-').map(Number),prev=new Date(Date.UTC(y,m-1,0)),month=prev.getUTCMonth()+1,last=prev.getUTCDate();
 return `${month}월 ${member==='new'?p.newDay:20}–${member==='new'?last:26}일`;
}
export function visitRequired(c:Course,member:Member){
 const text=(c.sport+' '+c.name).replace(/\s/g,'');
 if(c.center==='olympic')return /패키지|단기속성|특별레슨|농구|댄스스포츠|로드사이클|당구|탁구.*기초|바디슬림|바디트레이닝/.test(text);
 if(c.center==='swimming'&&member==='new')return /패키지|복합|헬스PT|퍼스널|개인PT/i.test(text);
 if(c.center==='ilsan'&&member==='new')return /패키지|복합/.test(text);
 if(c.center==='bundang')return /패키지/.test(text);
 return false;
}
export function admissionFee(member:Member,group:FeeGroup){return member==='returning'?0:group==='adult'?10000:group==='student'?5000:null;}
export function defaultFeeGroup(c:Course):FeeGroup{
 if(c.groups.length===1&&c.groups[0]==='adult')return 'adult';
 if(c.groups.length===1&&(c.groups[0]==='teen'||c.groups[0]==='child'&&['swimming','ilsan'].includes(c.center)))return 'student';
 return 'other';
}
export const DISCOUNTS=[
 {id:'family2',title:'미성년 자녀 2명 · 30%',detail:'만 19세 미만 자녀가 2명인 가정의 가족 중 1명에게 적용돼요.'},
 {id:'family3',title:'미성년 자녀 3명 이상 · 50%',detail:'만 19세 미만 자녀가 3명 이상인 가정의 가족 중 1명에게 적용돼요.'},
 {id:'disability',title:'장애인 · 50%',detail:'중증 장애인과 같은 프로그램·시간에 이용하는 보호자 1명도 대상에 포함돼요.'},
 {id:'veteran',title:'국가보훈 대상자 · 50%',detail:'대상자·유족·동반 보호자의 적용 범위와 증명서류는 센터 안내를 확인해 주세요.'},
 {id:'benefit',title:'기초생활수급자 · 50%',detail:'생계급여 또는 의료급여를 받는 성인이 대상이에요.'},
 {id:'women',title:'여성보건 · 10%',detail:'수영 등 수중종목을 등록한 만 12~55세 여성이 대상이에요.'},
 {id:'athlete',title:'체육인 우대카드 · 30%',detail:'증명서류를 지참하고 본인 우대카드로 현장 결제해야 해요.'},
];
export const discountExceptions:Record<string,string>={
 swimming:'할인은 중복 적용되지 않아요.',
 olympic:'다자녀·기초생활수급자·체육인 우대카드 할인은 일부 특별강습, 탁구·배드민턴 단기속성, 로드사이클, 실내승마, 바디트레이닝, 바디슬림, 농구, 패키지 등에 적용되지 않아요. 장애인·국가보훈은 전 종목 대상이에요.',
 ilsan:'SNPE, 일부 골프·수영·헬스, 라인댄스, 바디펌프, 발레 핏, 스피닝바이크, 실내축구, 올림픽쥬니어, 인라인스케이트, 줌바댄스, 탁구 단기속성, 트렘폴린, 필라테스, 훌라댄스 등 할인 제외 프로그램이 있어요. 적용 여부는 센터에서 확인해 주세요.',
 bundang:'다자녀·기초생활수급자·여성보건·체육인 우대카드는 일부 골프·수영·헬스, 탁구 단기속성, 스케이트 특별강습, 방학특강, 매쉬업다이어트, 어드밴스드힛, 댄스스포츠, 패키지 등에 적용되지 않아요. 장애인·국가보훈은 전 종목 대상이에요.',
};
