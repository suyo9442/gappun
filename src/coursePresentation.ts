import {DAYS} from './domain';
import type {Course} from './types';
export const weekdayNames=(days:number[])=>days.map(d=>DAYS[d]+'요일');
export function courseTitle(c:Course){return c.name;}
// The official listing month is separate from the API's administrative date range.
export function courseMonthText(value:string|undefined){
 if(!value)return '확인 필요';
 return value.split(' · ').map(month=>{
  const match=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
  return match?`${match[1]}년 ${Number(match[2])}월`:month;
 }).join(' · ');
}
const descriptions:Record<string,string>={
 '입문 가능 여부가 명시되지 않았습니다.':'처음 배우는 사람도 들을 수 있는지 센터에 물어봐 주세요.',
 '공식 진도표상 신기초 다음 과정입니다. 초급도 완전 입문반과 다릅니다.':'기초를 배운 뒤 듣는 수업이에요. 수영이 처음이라면 신기초반을 찾아주세요.',
 '자유이용·개인운동으로, 입문 강습 여부는 별도 확인이 필요합니다.':'스스로 운동하는 이용권이에요. 선생님께 배우는 수업인지는 센터에 확인해 주세요.',
 '강좌명에 중급 이상 수준이 명시돼 있습니다.':'중급 이상을 배워본 분을 위한 수업이에요.',
 '강좌명에 초급·기초가 명시돼 있습니다. 종목별 선수기술은 문의가 필요합니다.':'초급·기초 수업이에요. 미리 할 줄 알아야 하는 동작이 있는지는 센터에 확인해 주세요.',
 '공식 명칭만으로 입문 수준을 확정할 수 없습니다.':'수업 이름만으로는 처음 배우는 반인지 알 수 없어요.',
 '학교·단체용 강좌입니다.':'학교나 단체가 함께 신청하는 수업이에요.',
 '강좌명에 입문 표현이 있습니다.':'처음 배우는 분을 위한 수업으로 안내돼 있어요.',
 '강좌명에 선수기술 조건이 명시돼 있습니다.':'미리 할 줄 알아야 하는 동작이 있어요. 센터의 수업 설명을 확인해 주세요.',
 '여러 수준이 혼합된 반으로 입문 가능 여부 확인이 필요합니다.':'여러 수준의 사람이 함께 배우는 반이에요. 처음 시작해도 되는지 센터에 물어봐 주세요.',
 '수강 대상 확인이 필요합니다.':'누가 배울 수 있는지 센터에 확인해 주세요.',
 '강좌명에 별도 연령·학년 조건이 있습니다. 상세 조건을 확인해 주세요.':'신청할 수 있는 나이나 학년이 정해져 있어요. 센터의 수업 설명을 확인해 주세요.',
 '어린이 강좌의 정확한 연령·학년은 센터 확인이 필요합니다.':'몇 살, 몇 학년부터 배울 수 있는지 센터에 물어봐 주세요.',
 '현재 수강월에 적용되는 공공데이터 항목이 없어 공식 목록에 명시된 조건만 사용합니다.':'이 수업은 센터의 안내만 확인할 수 있었어요. 자세한 신청 조건은 센터에 물어봐 주세요.',
};
export const friendlyDescription=(text:string)=>descriptions[text]??text.replace('명시된 출생연도 범위: ','신청 대상: ');
