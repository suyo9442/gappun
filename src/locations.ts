// Addresses verified on the operator's public sports directory, 2026-11-27.
export const LOCATION_SOURCE='https://www.ksponco.or.kr/sports/';
export const REGIONS=[
 {id:'songpa',label:'서울 송파',description:'올림픽공원 · 수영장·스포츠센터',centers:['swimming','olympic']},
 {id:'bundang',label:'경기 분당',description:'성남시 분당구 · 분당스포츠센터',centers:['bundang']},
 {id:'ilsan',label:'경기 일산',description:'고양시 일산동구 · 일산스포츠센터',centers:['ilsan']},
];
export const CENTER_LOCATIONS:Record<string,{short:string;address:string}>={
 tennis:{short:'서울 송파구 · 올림픽공원 안',address:'서울특별시 송파구 올림픽로 424 · 올림픽테니스장'},
 soccer:{short:'서울 송파구 · 벨로드롬',address:'서울특별시 송파구 올림픽로 424 · 벨로드롬'},
 swimming:{short:'서울 송파구 · 올림픽공원 안',address:'서울특별시 송파구 올림픽로 424 · 올림픽수영장'},
 olympic:{short:'서울 송파구 · 올림픽공원 안',address:'서울특별시 송파구 올림픽로 424 · 올림픽체조경기장 내'},
 bundang:{short:'경기 성남시 분당구 · 중앙공원로 35',address:'경기도 성남시 분당구 중앙공원로 35'},
 ilsan:{short:'경기 고양시 일산동구 · 중앙로 1182',address:'경기도 고양시 일산동구 중앙로 1182'},
};
export const regionOf=(center:string)=>center.startsWith('@')?center.slice(1):REGIONS.find(r=>r.centers.includes(center))?.id||'all';
export const regionLabel=(center:string)=>REGIONS.find(r=>r.id===regionOf(center))?.label||'모든 지역';
export function matchesLocation(center:string,selection:string){return selection==='all'||(selection.startsWith('@')?!!REGIONS.find(r=>'@'+r.id===selection)?.centers.includes(center):center===selection);}
