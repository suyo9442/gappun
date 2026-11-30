import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {savedPlanKey} from '../../src/plan';
import {snapshotFields,BROWSER_BACKUP_KEY} from '../../src/savedSnapshot';
import type {Catalog} from '../../src/types';
const data=JSON.parse(readFileSync('dist/data.json','utf8')) as Catalog;
const policy=JSON.parse(readFileSync('dist/policies.json','utf8'));
test('saved details retain original time and price after update and removal',async({page})=>{
 const c=data.courses[0],saved={mode:'solo' as const,ids:[c.id],names:[c.name],date:'2026-11-27T00:00:00Z',center:c.centerName,month:c.month,...snapshotFields([c])};
 await page.addInitScript(saved=>{localStorage.setItem('first-exercise-plans',JSON.stringify([saved]));},saved);
 const changed=structuredClone(data);changed.courses[0].price+=5000;
 await page.route('**/data.json',route=>route.fulfill({json:changed}));
 await page.goto('/#saved?'+new URLSearchParams({sheet:'savedPlan',plan:savedPlanKey(saved)}));
 const detail=page.locator('#saved-detail-page');await expect(detail).toContainText('강습비 변경');
 await expect(detail.locator('[data-saved-course] strong')).toHaveText(c.price.toLocaleString()+'원');
 await expect(detail.getByRole('button',{name:'캘린더 파일 받기'})).toBeEnabled();
 changed.courses=changed.courses.filter(x=>x.id!==c.id);await page.reload();await expect(detail).toContainText('현재 목록에 없음');
 await expect(detail.locator('[data-saved-course] h3')).toHaveText(c.name);await expect(detail).toContainText(c.start+'–'+c.end);
 const backup=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!),BROWSER_BACKUP_KEY);expect(JSON.parse(backup.saved)[0].ids).toEqual([c.id]);
});
test('legacy saved plan is captured once without changing the cart or search',async({page})=>{
 const c=data.courses[1],saved={mode:'solo',ids:[c.id],names:[c.name],date:'2026-11-26',center:c.centerName,month:c.month};
 await page.goto('/');await page.evaluate(saved=>localStorage.setItem('first-exercise-plans',JSON.stringify([saved])),saved);await page.reload();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('first-exercise-plans')!)[0].snapshotOrigin)).toBe('upgrade');
 const original=await page.evaluate(()=>localStorage.getItem('first-exercise-plans'));await page.reload();expect(await page.evaluate(()=>localStorage.getItem('first-exercise-plans'))).toBe(original);
});
test('registration and first payment adapt to center, member type and uncertain age',async({page})=>{
 await page.route('**/policies.json',route=>route.fulfill({json:policy}));
 for(const center of ['swimming','olympic','bundang','ilsan']){
  const c=data.courses.find(c=>c.center===center)!;
  await page.goto('/#explore?'+new URLSearchParams({sheet:'detail',id:c.id}));
  const sheet=page.getByRole('dialog');await expect(sheet.getByRole('heading',{name:'처음 내는 비용'})).toBeVisible();
  await expect(sheet).toContainText(center==='ilsan'?'11월 25–30일':'11월 27–30일');
  await sheet.getByRole('combobox',{name:'입회비 수강 대상'}).selectOption('adult');await expect(sheet).toContainText((c.price+10000).toLocaleString()+'원');
  await sheet.getByRole('combobox',{name:'입회비 수강 대상'}).selectOption('other');await expect(sheet.getByText('할인 전 합계',{exact:true})).toHaveCount(0);
  await sheet.getByRole('button',{name:'다시 등록해요',exact:true}).click();await expect(sheet.getByRole('heading',{name:'이번 달 비용'})).toBeVisible();await expect(sheet).toContainText(center==='ilsan'?'재등록 날짜는 센터 확인':'11월 20–26일');
  await sheet.getByText('받을 수 있는 할인 확인',{exact:true}).click();await expect(sheet.getByText('미성년 자녀 2명 · 30%',{exact:true})).toBeVisible();
 }
});
test('changed guidance hides schedule, admission totals and discount claims',async({page})=>{
 const c=data.courses[0],status=structuredClone(policy);for(const state of Object.values(status.centers) as {registration:string;discount:string}[]){state.registration='changed';state.discount='unavailable';}
 await page.route('**/policies.json',route=>route.fulfill({json:status}));await page.goto('/#explore?'+new URLSearchParams({sheet:'detail',id:c.id}));
 const sheet=page.getByRole('dialog');await expect(sheet).toContainText('접수 일정은 공식 안내에서 확인해 주세요.');await expect(sheet.getByText('할인 전 합계',{exact:true})).toHaveCount(0);
 await sheet.getByText('받을 수 있는 할인 확인',{exact:true}).click();await expect(sheet).toContainText('할인 조건의 최신 내용');await expect(sheet.getByText('미성년 자녀 2명 · 30%',{exact:true})).toHaveCount(0);
});
