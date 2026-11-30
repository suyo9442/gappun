import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {sportName} from '../../src/domain';
import {appliedFilters,pickTogetherTarget,pickTogetherSportGroup} from './condition-helpers';
import type {Course} from '../../src/types';
const courses=JSON.parse(readFileSync('dist/data.json','utf8')).courses as Course[];
const names=[...new Set(courses.map(c=>sportName(c.sport)))];
test.beforeEach(async({page})=>{await page.emulateMedia({reducedMotion:'reduce'});page.on('pageerror',e=>{throw e;});});
for(const mode of ['solo','family'] as const)test(`${mode}: primary groups apply immediately and all specific sports share one popup`,async({page})=>{
 await page.goto('/');if(mode==='family')await page.getByRole('button',{name:'함께 운동',exact:true}).click();await page.getByRole('button',{name:'다음 질문',exact:true}).click();
 const sheet=page.getByRole('dialog'),person=mode==='solo'?'a':'b';
 if(mode==='solo')await page.locator('[data-question-choice="@water"]').click();else await pickTogetherSportGroup(page,'b','@water');
 await expect(sheet).toHaveCount(0);expect((await appliedFilters(page))[person].sport).toBe('@water');await expect(page.locator(`[data-condition="${person}"]`)).toContainText('수영·수중운동');
 const open=async()=>{if(mode==='solo')await page.getByRole('button',{name:'전체 종목 보기',exact:true}).click();else await page.locator('[data-person-all-sports="b"]').click();};
 const before=await appliedFilters(page);await open();await expect(sheet.locator('[data-sport-picker="all"]')).toBeVisible();await expect(sheet.locator('[data-sport-options] button')).toHaveCount(names.length);await expect(sheet.locator('[data-sport-category]')).toHaveCount(0);
 for(const name of names)await expect(sheet.locator('[data-sport-options]').getByRole('button',{name,exact:true})).toHaveCount(1);
 await sheet.getByRole('button',{name:'스케이트',exact:true}).click();await page.keyboard.press('Escape');expect(await appliedFilters(page)).toEqual(before);
 await open();await sheet.getByRole('textbox',{name:'종목 목록 검색'}).fill('없는종목xyz');await expect(sheet.locator('[data-sport-options] button')).toHaveCount(0);await expect(sheet.getByText('이 이름의 종목이 없어요. 다른 이름으로 찾아보세요.',{exact:true})).toBeVisible();await sheet.getByRole('textbox',{name:'종목 목록 검색'}).fill('요가');await expect(sheet.locator('[data-sport-group]')).toHaveCount(1);await sheet.getByRole('textbox',{name:'종목 목록 검색'}).fill('');
 await sheet.getByRole('button',{name:'스케이트',exact:true}).click();await sheet.getByRole('button',{name:'조건 적용',exact:true}).click();expect((await appliedFilters(page))[person].sport).toBe('스케이트');await expect(page.locator(`[data-condition="${person}"]`)).toContainText('스케이트');if(mode==='family'){await expect(page.locator('[data-person-sport="b"]')).toContainText('스케이트');expect((await appliedFilters(page)).a).toEqual(before.a);}
 await page.reload();expect((await appliedFilters(page))[person].sport).toBe('스케이트');await open();await expect(sheet.getByRole('button',{name:'스케이트',exact:true})).toHaveAttribute('aria-pressed','true');await page.keyboard.press('Escape');
 if(mode==='solo')await page.locator('[data-question-choice="@balance"]').click();else await pickTogetherSportGroup(page,'b','@balance');expect((await appliedFilters(page))[person].sport).toBe('@balance');await expect(sheet).toHaveCount(0);
});
