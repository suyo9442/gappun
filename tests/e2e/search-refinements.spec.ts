import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {CATEGORIES,category,sportName} from '../../src/domain';
import {emptyWorkspace} from '../../src/workspace';
import {appliedFilters,pickTogetherTarget,pickTogetherSportGroup} from './condition-helpers';
import type {Course} from '../../src/types';
const courses=JSON.parse(readFileSync('dist/data.json','utf8')).courses as Course[];
test.beforeEach(async({page})=>{await page.emulateMedia({reducedMotion:'reduce'});page.on('pageerror',e=>{throw e;});});
test('mode switches and reload retain independent filters, progress and active-only reset',async({page})=>{
 await page.goto('/');await page.locator('[data-region-choice="ilsan"]').click();await page.getByRole('button',{name:'다음 질문',exact:true}).click();await page.getByRole('textbox',{name:'전체 종목 검색'}).fill('수영');await page.locator('[data-question-choice="수영"]').click();await page.getByRole('button',{name:'다음 질문',exact:true}).click();await page.locator('[data-question-choice="adult"]').click();
 await page.locator('[data-optional-toggle]').click();await page.locator('[data-optional-condition="budget"]').click();const sheet=page.getByRole('dialog');await sheet.getByRole('button',{name:'70,000원 이하',exact:true}).click();await sheet.getByRole('button',{name:'조건 적용',exact:true}).click();const solo=await appliedFilters(page);
 await page.getByRole('button',{name:'함께 운동',exact:true}).click();expect(await appliedFilters(page)).toEqual({...emptyWorkspace().filters,mode:'family'});await expect(page.locator('#questions h2')).toHaveText('어디에서 운동하고 싶으세요?');await expect(page.locator('[data-condition]')).toHaveCount(0);
 await page.locator('[data-region-choice="bundang"]').click();await page.getByRole('button',{name:'다음 질문',exact:true}).click();await pickTogetherTarget(page,'a','child');await page.locator('[data-person-all-sports="b"]').click();await sheet.getByRole('textbox',{name:'종목 목록 검색'}).fill('스케이트');await sheet.getByRole('button',{name:'스케이트',exact:true}).click();await sheet.getByRole('button',{name:'조건 적용',exact:true}).click();const family=await appliedFilters(page);
 await page.getByRole('button',{name:'혼자 운동',exact:true}).click();expect(await appliedFilters(page)).toEqual(solo);await expect(page.locator('#questions h2')).toHaveText('누가 배우나요?');await page.reload();expect(await appliedFilters(page)).toEqual(solo);
 await page.getByRole('button',{name:'함께 운동',exact:true}).click();expect(await appliedFilters(page)).toEqual(family);await expect(page.locator('[data-person-target="a"]')).toContainText('어린이');await page.reload();expect(await appliedFilters(page)).toEqual(family);
 await page.getByRole('button',{name:'조건 지우기',exact:true}).click();await page.getByRole('button',{name:'혼자 운동',exact:true}).click();expect(await appliedFilters(page)).toEqual(solo);await page.getByRole('button',{name:'함께 운동',exact:true}).click();expect(await appliedFilters(page)).toEqual({...emptyWorkspace().filters,mode:'family'});
});
test('all sports appear once under headings; primary groups apply directly',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'다음 질문',exact:true}).click();await page.locator('[data-question-choice="@water"]').click();await expect(page.getByRole('dialog')).toHaveCount(0);expect((await appliedFilters(page)).a.sport).toBe('@water');
 const before=await appliedFilters(page);await page.getByRole('button',{name:'전체 종목 보기',exact:true}).click();const sheet=page.getByRole('dialog');
 await expect(sheet.locator('[data-sport-category]')).toHaveCount(0);await expect(sheet.locator('[data-sport-options] button')).toHaveCount(new Set(courses.map(x=>sportName(x.sport))).size);
 for(const c of CATEGORIES){const group=sheet.locator(`[data-sport-group="${c.id}"]`),expected=[...new Set(courses.map(x=>sportName(x.sport)))].filter(x=>category(x)===c.id);await expect(group.getByRole('heading',{name:c.label,exact:true})).toBeVisible();await expect(group.getByRole('button')).toHaveCount(expected.length);for(const name of expected)await expect(group.getByRole('button',{name,exact:true})).toHaveCount(1);}
 await expect(sheet.locator('[data-sport-group="other"]')).not.toContainText('가요교실');await expect(sheet.locator('[data-sport-group="culture"]')).toContainText('가요교실');
 for(const width of [320,390]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`reports/screenshots/grouped-all-sports-${width}.png`});}
 await sheet.getByRole('button',{name:'스케이트',exact:true}).click();await page.keyboard.press('Escape');expect(await appliedFilters(page)).toEqual(before);
 await page.locator('[data-question-choice="@balance"]').click();await expect(sheet).toHaveCount(0);expect((await appliedFilters(page)).a.sport).toBe('@balance');
});
test('last real question returns to region without clearing choices; invalid years share accurate copy',async({page})=>{
 const w=emptyWorkspace();w.answered=['region','a.sport','a.group','a.level'];w.filters.center='@songpa';w.filters.a.sport='수영';w.filters.a.group='adult';w.filters.a.level='intro';w.soloPlanIds=['keep'];w.familyPlanIds=['a','b'];
 await page.addInitScript(w=>{if(!localStorage.getItem('gappun-workspace-v1'))localStorage.setItem('gappun-workspace-v1',JSON.stringify({version:1,...w}));},w);await page.goto('/');await expect(page.locator('#questions h2')).toHaveText('이 운동을 배워본 적 있나요?');await expect(page.getByText('원하는 조건을 골랐어요',{exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'다음 질문',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'처음으로',exact:true}).click();await expect(page.locator('#questions h2')).toHaveText('어디에서 운동하고 싶으세요?');expect(await appliedFilters(page)).toEqual(w.filters);await page.getByRole('button',{name:'다음 질문',exact:true}).click();await page.getByRole('button',{name:'이전',exact:true}).click();await expect(page.locator('#questions h2')).toHaveText('어디에서 운동하고 싶으세요?');
 await page.locator('[data-optional-toggle]').click();await page.locator('[data-optional-condition="people"]').click();const sheet=page.getByRole('dialog'),year=sheet.getByLabel('나 출생연도');
 for(const value of ['9999','199','1900']){await year.fill(value);await expect(year).toHaveAttribute('aria-invalid','true');await expect(sheet.getByText('출생연도를 확인해 주세요',{exact:true})).toBeVisible();}
 await page.screenshot({path:'reports/screenshots/birth-year-error.png'});await year.fill('1990');await expect(year).toHaveAttribute('aria-invalid','false');await expect(sheet.getByText('출생연도를 확인해 주세요',{exact:true})).toHaveCount(0);await sheet.getByRole('button',{name:'조건 적용',exact:true}).click();expect((await appliedFilters(page)).a.birthYear).toBe(1990);
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('gappun-workspace-v1')!));expect(saved.soloPlanIds).toEqual(w.soloPlanIds);expect(saved.familyPlanIds).toEqual(w.familyPlanIds);
});
