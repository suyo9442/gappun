import s from './App.module.css';

export default function BrandIntro(){
 return <div className={s.brandIntro} data-brand-intro role="status" aria-label="가뿐, 찾기는 쉽게, 시작은 가뿐하게">
  <div className={s.introCanvas} aria-hidden="true"><div className={s.introLockup}>
   <svg className={s.introMark} viewBox="0 0 120 120" fill="none">
    <circle cx="60" cy="20" r="10" fill="currentColor"/>
    <g stroke="currentColor" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round">
     <path d="M60 53V72M60 72L36 103M60 72L84 103"/>
     <path className={s.introArmLeft} d="M18 28Q34 52 60 52"/>
     <path className={s.introArmRight} d="M60 52Q86 52 102 28"/>
    </g>
   </svg>
   <strong>가뿐</strong><p>찾기는 쉽게, 시작은 가뿐하게</p>
  </div></div>
 </div>;
}
