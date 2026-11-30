import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {ExternalLink} from 'lucide-react';
import type {Course} from './types';
import {won} from './domain';
import {centerPolicy,registrationWindow,visitRequired,admissionFee,defaultFeeGroup,policyVerified,DISCOUNTS,discountExceptions} from './enrollment';
import type {Member,FeeGroup} from './enrollment';
import s from './App.module.css';
type PolicyStatus={centers:Record<string,{checkedAt:string;registration:string;discount:string}>};
export default function EnrollmentGuide({course:c}:{course:Course}){
 const [member,setMember]=useState<Member>('new'),[group,setGroup]=useState<FeeGroup>(()=>defaultFeeGroup(c));
 const query=useQuery<PolicyStatus>({queryKey:['registration-policies'],queryFn:async()=>{const r=await fetch('policies.json',{cache:'no-store'});if(!r.ok)throw Error('안내 확인 필요');return r.json();},refetchInterval:60_000});
 const p=centerPolicy(c.center),state=query.data?.centers?.[c.center],verified=policyVerified(state,'registration'),discountVerified=policyVerified(state,'discount');
 if(!p)return null;
 const fee=admissionFee(member,group),visit=visitRequired(c,member),window=registrationWindow(c,member);
 return <section className={s.enrollmentGuide} aria-label="신청과 비용">
  <h3>어떻게 신청하나요?</h3>
  <div className={s.memberSwitch} aria-label="센터 등록 경험">{(['new','returning'] as const).map(value=><button key={value} aria-pressed={member===value} onClick={()=>setMember(value)}>{value==='new'?'처음 등록해요':'다시 등록해요'}</button>)}</div>
  {verified?<>
   <div className={s.registrationFacts}><strong>{window}</strong><span>{visit?'방문 접수':'온라인 · 방문 접수'}</span></div>
   <p className={s.guideHint}>정규 접수 일정이에요. 남은 자리는 신청할 때 확인해 주세요.</p>
   {member==='new'&&<p className={s.guideHint}>{['swimming','ilsan'].includes(c.center)&&/수영/.test(c.sport)?'수영 신규기초반·신설반은 20일부터 접수해요.':['swimming','ilsan','bundang'].includes(c.center)?'신설반은 20일부터 접수해요.':''}</p>}
   {c.center==='ilsan'&&member==='returning'&&<p className={s.guideHint}>공식 안내의 재등록 시작일이 서로 달라 센터 확인이 필요해요.</p>}
   <ol className={s.applySteps}>{visit?<><li>센터 회원안내실 방문</li><li>수강할 분의 이름으로 강좌 신청·결제</li></>:<><li>공식 사이트 로그인{member==='new'?' · 이용할 센터 가입':''}</li><li>수강할 분의 이름으로 이 강좌 선택·결제</li></>}</ol>
  </>:<p className={s.guideHint}>{query.isPending?'신청 안내를 확인하고 있어요.':'접수 일정은 공식 안내에서 확인해 주세요.'}</p>}
  <a className={s.officialLink} href={verified&&visit?p.registration.url:c.enrollmentUrl} target="_blank" rel="noopener">{verified&&visit?'방문 신청 안내':'공식 사이트에서 신청 확인'}<ExternalLink size={16} aria-hidden/></a>
  <a className={s.policySource} href={p.registration.url} target="_blank" rel="noopener">센터 접수 안내</a>
  <h3>{member==='new'?'처음 내는 비용':'이번 달 비용'}</h3>
  {verified&&member==='new'&&<label className={s.feeGroup}>수강하는 분<select aria-label="입회비 수강 대상" value={group} onChange={e=>setGroup(e.target.value as FeeGroup)}><option value="adult">성인</option><option value="student">{p.studentLabel}</option><option value="other">그 외 · 아직 모르겠어요</option></select></label>}
  <dl className={s.feeBreakdown}><dt>월 강습비</dt><dd>{won(c.price)}</dd><dt>입회비</dt><dd>{verified&&fee!==null?won(fee):'센터 확인'}</dd>{verified&&fee!==null&&<><dt className={s.feeTotal}>할인 전 합계</dt><dd className={s.feeTotal}>{won(c.price+fee)}</dd></>}</dl>
  <p className={s.guideHint}>{member==='returning'?'입회비가 유효한 회원 기준이에요. 회원자격을 잃은 뒤 2년이 지나면 다시 낼 수 있어요.':'입회비를 처음 내는 경우의 금액이에요.'} 준비물·사물함 비용은 별도예요.</p>
  <details className={s.guideDisclosure}><summary>받을 수 있는 할인 확인</summary>{discountVerified?<>
   <p>해당 조건이 있으면 증명서류를 준비해 센터에 신청해 주세요. 위 금액에는 할인을 반영하지 않았어요.</p>
   <div className={s.discountOptions}>{DISCOUNTS.filter(d=>d.id!=='women'||c.center!=='olympic'&&/수영|아쿠아|수중/.test(c.sport)).map(d=><details key={d.id}><summary>{d.title}</summary><p>{d.detail}</p></details>)}</div>
   <p>{discountExceptions[c.center]}</p>
   {c.center==='ilsan'&&<p>각종 할인은 온라인 신청에서 적용되지 않아요. 할인끼리 함께 적용할 수 있는지도 방문 전에 확인해 주세요.</p>}
  </>:<p>할인 조건의 최신 내용을 공식 안내에서 확인해 주세요.</p>}<a href={p.discount.url} target="_blank" rel="noopener">센터 할인 안내</a></details>
 </section>;
}
