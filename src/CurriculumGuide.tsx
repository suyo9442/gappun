import {guidanceVerified,useGuidance} from './guidance';
import type {Course} from './types';
import s from './App.module.css';
export function curriculumSummary(c:Course):string|null{
 if(c.center==='bundang'&&/스케이트/.test(c.sport)&&c.level==='beginner')return /피겨/.test(c.name+c.sport)?'얼음 적응·넘어지기·일어나기·걷기부터 배워요.':'걷기와 발을 밀고 모으는 기본 동작부터 배워요.';
 if(!/수영/.test(c.sport)||!['swimming','ilsan','bundang'].includes(c.center))return null;
 if(/신기초/.test(c.name))return c.center==='bundang'?'자유형부터 배우는 입문 과정이에요.':'물에 적응하고 자유형의 기본 동작부터 배워요.';
 if(/기초1/.test(c.name))return c.center==='bundang'?'신기초 다음 과정으로, 배영을 배워요.':'신기초 다음 과정으로, 자유형과 배영 동작을 배워요.';
 if(/초급[1-4]/.test(c.name))return c.center==='swimming'?'자유형 팔 꺾기와 평영을 단계별로 배워요. 어린이반은 반 번호별 진도가 달라요.':c.center==='bundang'?'평영 동작을 단계별로 배워요. 주 2회반과 주 3·5회반의 진도가 달라요.':'자유형·배영을 익힌 뒤 평영 동작을 배워요. 주 3회반과 주 5회반의 진도가 달라요.';
 return null;
}
export default function CurriculumGuide({course}:{course:Course}){
 const {data}=useGuidance(),text=curriculumSummary(course);
 if(!text||!guidanceVerified(data,'curriculum-'+course.center))return null;
 return <div className={s.curriculumGuide}><h3>무엇을 배우나요?</h3><p>{text}</p><a href={course.sourceUrl} target="_blank" rel="noopener">센터 진도표 보기</a></div>;
}
