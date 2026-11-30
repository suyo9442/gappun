import {test,expect} from '@playwright/test';
import {appliedFilters} from './condition-helpers';
test('family choices use the same cards and bottom sheet; group-to-all navigation cancels safely',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});page.on('pageerror',e=>{throw e;});await page.goto('/');await page.getByRole('button',{name:'다음 질문',exact:true}).click();
 const solo=page.locator('[data-question-choice="@water"]');const soloClass=await solo.getAttribute('class');
 await page.getByRole('button',{name:'함께 운동',exact:true}).click();await page.getByRole('button',{name:'다음 질문',exact:true}).click();await expect(page.locator('[data-family-question-box] select')).toHaveCount(0);
 const sheet=page.getByRole('dialog'),sport=page.locator('[data-person-sport="b"]');const before=await appliedFilters(page);
 await sport.click();await expect(sheet).toBeVisible();await expect(sheet.locator('[data-question-choice="@water"]')).toHaveAttribute('class',soloClass!);await expect(sheet.locator('[data-question-choice]')).toHaveCount(7);
 for(const size of [{width:320,height:844},{width:390,height:360}]){await page.setViewportSize(size);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);const r=await sheet.boundingBox();expect(r!.y).toBeGreaterThanOrEqual(0);expect(r!.y+r!.height).toBeLessThanOrEqual(size.height+1);await page.screenshot({path:`reports/screenshots/family-choice-sheet-${size.width}-${size.height}.png`});}
 await page.setViewportSize({width:390,height:844});await page.keyboard.press('Escape');expect(await appliedFilters(page)).toEqual(before);await expect(sport).toBeFocused();
 await sport.click();await sheet.getByRole('button',{name:'전체 종목 보기',exact:true}).click();await expect(sheet.locator('[data-sport-group]')).toHaveCount(7);await sheet.getByRole('button',{name:'스케이트',exact:true}).click();await page.keyboard.press('Escape');await expect(sheet).toHaveCount(0);await expect(sport).toBeFocused();expect(await appliedFilters(page)).toEqual(before);
 await sport.click();await sheet.locator('[data-question-choice="@water"]').click();await expect(sheet).toHaveCount(0);expect((await appliedFilters(page)).b.sport).toBe('@water');expect((await appliedFilters(page)).a).toEqual(before.a);await expect(sport).toBeFocused();
 await page.locator('[data-person-target="a"]').click();await expect(sheet.locator('[data-question-choice="adult"]')).toBeVisible();await sheet.locator('[data-question-choice="child"]').click();await page.keyboard.press('Escape');expect((await appliedFilters(page)).a.group).toBe('all');await expect(page.locator('[data-person-target="a"]')).toBeFocused();
 await page.locator('[data-person-level="a"]').click();await expect(sheet.locator('[data-question-choice="intro"]')).toContainText('처음 배워요');await page.keyboard.press('Escape');
});
