import {test,expect} from '@playwright/test';
test('wheel input eases, reverses, scrolls the inner list, and stops on navigation',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});await page.goto('/');
 await page.getByRole('button',{name:'다음 질문',exact:true}).click();
 await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
 await page.mouse.move(350,600);await page.mouse.wheel(0,200);
 const first=await page.evaluate(()=>scrollY);expect(first).toBeLessThan(170);
 await expect.poll(()=>page.evaluate(()=>scrollY)).toBeCloseTo(170,0);
 await page.mouse.wheel(0,-100);await expect.poll(()=>page.evaluate(()=>scrollY)).toBeCloseTo(85,0);
 await page.mouse.wheel(0,900);await page.getByRole('navigation',{name:'주요 메뉴'}).getByRole('button',{name:'담은 강좌',exact:true}).click();
 await expect(page.locator('#plan-page')).toBeVisible();await page.waitForTimeout(250);expect(await page.evaluate(()=>scrollY)).toBe(0);
 await page.getByRole('navigation',{name:'주요 메뉴'}).getByRole('button',{name:'강좌 찾기',exact:true}).click();
 await page.getByRole('button',{name:'전체 종목 보기',exact:true}).click();
 const list=page.locator('[data-sport-options]');await list.hover();const rootY=await page.evaluate(()=>scrollY);await page.mouse.wheel(0,200);
 await expect.poll(()=>list.evaluate(e=>e.scrollTop)).toBeCloseTo(170,0);expect(await page.evaluate(()=>scrollY)).toBe(rootY);
 await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('zoom and reduced-motion wheel events remain native; keyboard cancels pending motion',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});await page.goto('/');await page.getByRole('button',{name:'다음 질문',exact:true}).click();
 const cancelled=async(ctrlKey=false)=>page.locator('#results').evaluate((el,ctrl)=>!el.dispatchEvent(new WheelEvent('wheel',{deltaY:200,bubbles:true,cancelable:true,ctrlKey:ctrl})),ctrlKey);
 expect(await cancelled(true)).toBe(false);
 expect(await cancelled()).toBe(true);await page.keyboard.press('ArrowDown');
 await page.waitForTimeout(250);const y=await page.evaluate(()=>scrollY);await page.waitForTimeout(120);expect(await page.evaluate(()=>scrollY)).toBe(y);
 await page.emulateMedia({reducedMotion:'reduce'});expect(await cancelled()).toBe(false);
});
