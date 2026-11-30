import {Fragment} from 'react';
import {Tabs} from 'radix-ui';
import {ExternalLink} from 'lucide-react';
import {reviewed,guidanceVerified,useGuidance} from './guidance';
import s from './App.module.css';

function ProgramPrice({value}:{value:string}){
 return <div className={s.programPrices}>{value.split(' · ').map(part=>{
  const match=part.match(/^(.*?)\s*(\d[\d,~]*원)$/);
  return <div key={part}>{match?<>{match[1]&&<span>{match[1]}</span>}<strong>{match[2].split('~').map((amount,i)=><Fragment key={i}>{i>0&&<wbr/>}<span>{i>0&&'~'}{amount}</span></Fragment>)}</strong></>:<strong>{part}</strong>}</div>;
 })}</div>;
}

export default function ExtraPrograms(){
 const {data}=useGuidance();
 const age=Date.now()-Date.parse(data?.tennis?.checkedAt??'');
 const waits=data?.tennis?.status==='verified'&&age>=0&&age<20*60_000?data.tennis.rows:undefined;
 return <Tabs.Root defaultValue="tennis" className={s.programTabs}>
  <Tabs.List className={s.programTabList} aria-label="체육시설 선택">{reviewed.centers.map(c=><Tabs.Trigger key={c.id} value={c.id}><span aria-hidden>{c.emoji}</span> {c.sport}</Tabs.Trigger>)}</Tabs.List>
  {reviewed.centers.map(c=><Tabs.Content key={c.id} value={c.id} className={s.programPanel}>
   <div className={s.extraPrograms} data-extra-center={c.id}>
    <h3>{c.name}</h3><p className={s.programAddress}>{c.address}</p>
    {guidanceVerified(data,c.source)?<table className={s.programTable}>
     <caption className={s.srOnly}>{c.name} 강습과 요금</caption>
     <colgroup><col style={{width:'58%'}}/><col style={{width:'42%'}}/></colgroup>
     <thead><tr><th scope="col">강습</th><th scope="col">요금</th></tr></thead>
     <tbody>{c.programs.map(p=><tr key={p.name}>
      <th scope="row"><span className={s.programName}>{p.name}</span><span className={s.programDetail}>{p.target}</span>{p.schedule.split(/ \/ |, /).map(line=><span className={s.programDetail} key={line}>{line}</span>)}</th>
      <td><ProgramPrice value={p.price}/></td>
     </tr>)}</tbody>
    </table>:<p className={s.guideHint}>요금·운영 안내를 다시 확인하고 있어요. 최신 내용은 센터에서 확인해 주세요.</p>}
    <section className={s.programRegistration} aria-label="신청 방법">
     <h3>신청 방법</h3>
     {c.id==='tennis'?<>
      {guidanceVerified(data,'tennis-registration')&&<p>회원안내실에서 대기 신청 → 순서가 되면 개별 연락</p>}
      <details className={s.guideDisclosure}><summary>대기 신청 가능한 시간대</summary><p>수강 확정이 아닌 방문 대기 접수예요.</p>{waits?waits.map(row=><p key={row.label}><strong>{row.label}</strong> {row.hours.length?row.hours.map(h=>h+'시').join(' · '):'현재 신청 가능한 시간 없음'}</p>):<p>최신 대기현황은 공식 사이트에서 확인해 주세요.</p>}{waits&&<p className={s.freshness}>{new Date(data!.tennis.checkedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} 확인</p>}<a href="https://www.ksponco.or.kr/spm/reservationStatus/tennis/waitList.do" target="_blank" rel="noopener">실시간 대기현황<ExternalLink size={14} aria-hidden/></a></details>
     </>:<p>신청할 반의 시간·요일을 센터에서 확인해 주세요.</p>}
     <a className={s.programRegistrationLink} href={c.registrationUrl} target="_blank" rel="noopener">등록 절차 확인<ExternalLink size={14} aria-hidden/></a>
    </section>
    <a className={s.programOfficialLink} href={c.url} target="_blank" rel="noopener">공식 사이트에서 확인<ExternalLink size={16} aria-hidden/></a>
   </div>
  </Tabs.Content>)}
 </Tabs.Root>;
}
