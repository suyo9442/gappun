import {test,expect} from '@playwright/test';
import {openDemographics,openCondition,setGroup,appliedFilters} from './condition-helpers';
for(const order of ['group-first','sport-first'])test(`one editable person tag, independent of selection order: ${order}`,async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');await page.getByRole('button',{name:'다음 질문',exact:true}).click();await page.getByRole('button',{name:'함께 운동',exact:true}).click();
 const sport=async()=>{await openCondition(page,'sport');const sheet=page.getByRole('dialog');await sheet.getByRole('textbox',{name:'종목 목록 검색'}).fill('헬스');await sheet.getByRole('button',{name:'헬스',exact:true}).click();await sheet.getByRole('button',{name:'조건 적용',exact:true}).click();};
 if(order==='group-first'){await setGroup(page,'a','adult');await sport();}else{await sport();await setGroup(page,'a','adult');}
 const tag=page.locator('[data-condition="a"]');await expect(tag.getByRole('button',{name:'성인 · 헬스 조건 수정',exact:true})).toBeVisible();await expect(page.locator('[data-condition="a"]')).toHaveCount(1);
 await tag.getByRole('button',{name:/조건 수정$/}).click();await expect(page.getByRole('dialog')).toBeVisible();await page.getByRole('dialog').getByRole('button',{name:'수강 대상',exact:true}).click();await expect(page.getByRole('dialog').getByRole('button',{name:'성인',exact:true})).toHaveAttribute('aria-pressed','true');await page.keyboard.press('Escape');
 await expect(tag).toBeVisible();await page.reload();await expect(tag).toContainText('성인 · 헬스');
 await tag.getByRole('button',{name:'성인 · 헬스 조건 해제',exact:true}).click();await expect(tag).toHaveCount(0);expect((await appliedFilters(page)).a).toMatchObject({group:'all',sport:'all'});
});
test('changing just the target within the editor retains birth year, gender and the other person',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');await page.getByRole('button',{name:'다음 질문',exact:true}).click();await page.getByRole('button',{name:'함께 운동',exact:true}).click();await setGroup(page,'a','adult');await setGroup(page,'b','adult');
 await openDemographics(page);const sheet=page.getByRole('dialog');await sheet.getByLabel('성인 1 출생연도',{exact:true}).fill('1990');await sheet.getByLabel('성인 1 성별',{exact:true}).selectOption('female');await sheet.getByRole('button',{name:'조건 적용',exact:true}).click();
 await page.locator('[data-condition="a"]').getByRole('button',{name:/조건 수정$/}).click();await sheet.getByRole('button',{name:'수강 대상',exact:true}).click();await expect(sheet.getByText('성별·출생연도',{exact:true})).toHaveCount(0);await sheet.getByRole('button',{name:'선택 안 함',exact:true}).click();await sheet.getByRole('button',{name:'조건 적용',exact:true}).click();
 const f=await appliedFilters(page);expect(f.a).toMatchObject({group:'all',birthYear:1990,gender:'female'});expect(f.b.group).toBe('adult');await expect(page.locator('[data-condition="a"]')).toContainText('1990년생');
});
