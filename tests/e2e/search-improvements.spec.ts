import {test,expect,type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {emptyWorkspace,type Workspace} from '../../src/workspace';
import {families} from '../../src/domain';
import {parseCatalog} from '../../src/catalog';
import {appliedFilters} from './condition-helpers';
const data=parseCatalog(JSON.parse(readFileSync('dist/data.json','utf8')));
const seed=async(page:Page,w:Workspace)=>{await page.addInitScript(w=>{if(!localStorage.getItem('gappun-workspace-v1'))localStorage.setItem('gappun-workspace-v1',JSON.stringify({version:1,...w}));},w);};
test.beforeEach(async({page})=>{await page.emulateMedia({reducedMotion:'reduce'});page.on('pageerror',e=>{throw e;});});
test('identical profiles show one orientation and still recognize a reverse-ordered existing cart',async({page})=>{
 const w=emptyWorkspace();w.filters.mode='family';w.answered=['region'];const pairs=families(data.courses,w.filters),first=pairs[0];w.familyPlanIds=[first.b.id,first.a.id];
 await seed(page,w);await page.goto('/');await expect(page.locator('#results-title')).toHaveText(pairs.length.toLocaleString()+'개 시간표를 볼 수 있어요');
 const card=page.locator('#results article').first();await expect(card.getByRole('button',{name:'담았어요',exact:true})).toBeVisible();await card.getByRole('button',{name:'담았어요',exact:true}).click();
 await expect(page.locator('#plan-page')).toBeVisible();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('gappun-workspace-v1')!).familyPlanIds)).toEqual(w.familyPlanIds);
 console.log('Identical-profile real catalog pairs:',pairs.length);
});
test('empty-result experience proposal previews real count, applies only that condition and can undo',async({page})=>{
 const w=emptyWorkspace();w.filters.center='bundang';Object.assign(w.filters.a,{sport:'요가',group:'adult',level:'intro'});w.answered=['region','a.sport','a.group','a.level'];w.question='a.level';w.soloPlanIds=[data.courses[0].id];
 await seed(page,w);await page.goto('/');await expect(page.locator('#results-title')).toContainText('0개 강좌');const choice=page.locator('[data-alternative="level-a"]');await expect(choice).toContainText('경험 선택 안 함');
 const count=Number((await choice.locator('strong').innerText()).replace(/\D/g,''));expect(count).toBeGreaterThan(0);expect((await appliedFilters(page)).a.level).toBe('intro');
 for(const width of [320,390]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await choice.scrollIntoViewIfNeeded();await page.screenshot({path:`reports/screenshots/empty-result-alternatives-${width}.png`});}
 await choice.click();await expect(page.locator('#results-title')).toHaveText(count.toLocaleString()+'개 강좌를 볼 수 있어요');expect(await appliedFilters(page)).toEqual({...w.filters,a:{...w.filters.a,level:'all'}});
 await expect(page.locator('[data-condition="a"]')).not.toContainText('입문');await expect(page.locator('[data-question-choice="all"]')).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'되돌리기',exact:true}).click();await expect(page.locator('#results-title')).toContainText('0개 강좌');expect(await appliedFilters(page)).toEqual(w.filters);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('gappun-workspace-v1')!).soloPlanIds)).toEqual(w.soloPlanIds);
 console.log('Bundang adult yoga without experience restriction:',count);
});
test('undo after changing search mode restores only the original mode',async({page})=>{
 const w=emptyWorkspace();w.filters.center='bundang';Object.assign(w.filters.a,{sport:'요가',group:'adult',level:'intro'});w.answered=['region'];
 await seed(page,w);await page.goto('/');await page.locator('[data-alternative="level-a"]').click();
 await page.getByRole('button',{name:'함께 운동',exact:true}).click();const other=await appliedFilters(page);
 await page.getByRole('button',{name:'되돌리기',exact:true}).click();expect(await appliedFilters(page)).toEqual(other);
 await page.getByRole('button',{name:'혼자 운동',exact:true}).click();expect(await appliedFilters(page)).toEqual(w.filters);
});
