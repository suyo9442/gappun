import {expect,type Page,type FrameLocator} from '@playwright/test';
export async function openCondition(page:Page|FrameLocator,section:string,person:'a'|'b'='a'){
 // Existing editors also support saved deep links. Prefer a real selected tag when present;
 // enter an unset editor by its route so editor regression coverage stays independent of the wizard.
 const id=['person','sport','people','level'].includes(section)?person:section;
 const tag=page.locator(`[data-condition="${id}"]`).getByRole('button',{name:/조건 수정$/});
 if(await tag.count())await tag.click();
 else await page.locator('body').evaluate((_,args)=>{
  const [current]=location.hash.slice(1).split('?');
  history.replaceState({...history.state,scrollY},'',location.href);
  history.pushState({app:true,scrollY},'',`#${current||'explore'}?`+new URLSearchParams({sheet:['sport','people','level'].includes(args.section)?'person':args.section,person:args.person}));
  window.dispatchEvent(new Event('first-exercise-route'));
 },{section,person});
 const menu=page.getByRole('dialog');await expect(menu).toBeVisible();
 if(section==='people'||section==='level')await menu.getByRole('button',{name:section==='people'?'수강 대상':'운동 경험',exact:true}).click();

}
export async function setGroup(page:Page,person:'a'|'b',value:string){await openCondition(page,'people',person);await page.getByRole('dialog').getByRole('button',{name:({adult:'성인',child:'어린이',teen:'청소년',preschool:'유아',all:'선택 안 함'} as Record<string,string>)[value],exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'조건 적용',exact:true}).click();await expect(page.getByRole('dialog')).not.toBeVisible();}
export const appliedFilters=(page:Page)=>page.evaluate(()=>JSON.parse(localStorage.getItem('gappun-workspace-v1')!).filters);
export async function pickTogetherTarget(page:Page,person:'a'|'b',value:string){
 await page.locator(`[data-person-target="${person}"]`).click();const sheet=page.getByRole('dialog');await sheet.getByRole('button',{name:({adult:'성인',child:'어린이',teen:'청소년',preschool:'유아',all:'선택 안 함'} as Record<string,string>)[value],exact:true}).click();await sheet.getByRole('button',{name:'조건 적용',exact:true}).click();await expect(sheet).toHaveCount(0);
}
export async function pickTogetherSportGroup(page:Page,person:'a'|'b',value:string){
 await page.locator(`[data-person-sport="${person}"]`).click();const sheet=page.getByRole('dialog');await sheet.locator(`[data-question-choice="${value}"]`).click();await expect(sheet).toHaveCount(0);
}

export async function openDemographics(page:Page,person:'a'|'b'='a'){
 const toggle=page.locator('[data-optional-toggle]');if(await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
 await page.locator('[data-optional-condition="people"]').click();
 const tabs=page.getByRole('dialog').locator('[aria-label="성별·출생연도를 고를 사람"] button');
 if(await tabs.count())await tabs.nth(person==='a'?0:1).click();
}
