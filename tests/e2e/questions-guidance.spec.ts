import {openCondition} from './condition-helpers';
import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {emptyWorkspace} from '../../src/workspace';
import {topics} from '../../src/domain';
import type {Course} from '../../src/types';
const data=JSON.parse(readFileSync('dist/data.json','utf8'));
const guidance=JSON.parse(readFileSync('dist/guidance.json','utf8'));
test.beforeEach(async({page})=>{await page.emulateMedia({reducedMotion:'reduce'});page.on('pageerror',e=>{throw e;});});
test('fully answered questions revisit sequentially; selection and no-preference never navigate',async({page})=>{
 const w=emptyWorkspace();w.filters.center='@songpa';w.filters.a.sport='수영';w.filters.a.group='adult';w.filters.a.level='intro';w.filters.a.budget=100000;w.answered=topics(w.filters);w.question='region';w.soloPlanIds=[data.courses[0].id];
 await page.addInitScript(w=>{if(!localStorage.getItem('gappun-workspace-v1'))localStorage.setItem('gappun-workspace-v1',JSON.stringify({version:1,...w}));},w);
 await page.goto('/');
 const question=page.locator('#questions');
 await question.getByRole('button',{name:'선택 안 함',exact:true}).click();await expect(question.getByRole('heading')).toHaveText('어디에서 운동하고 싶으세요?');
 const titles=['혼자 할 운동을 골라주세요','누가 배우나요?','이 운동을 배워본 적 있나요?'];
 for(const title of titles){await question.getByRole('button',{name:'다음 질문',exact:true}).click();await expect(question.getByRole('heading')).toHaveText(title);}
 await question.getByRole('button',{name:'처음으로',exact:true}).click();await expect(question.getByRole('heading')).toHaveText('어디에서 운동하고 싶으세요?');for(const title of titles){await question.getByRole('button',{name:'다음 질문',exact:true}).click();await expect(question.getByRole('heading')).toHaveText(title);}
 for(const title of titles.slice(0,-1).reverse()){await question.getByRole('button',{name:'이전',exact:true}).click();await expect(question.getByRole('heading')).toHaveText(title);}
 await expect(question.locator('[data-question-choice="@water"]')).toHaveAttribute('aria-pressed','true');
 await question.getByRole('button',{name:/선택 안 함/}).click();await expect(question.getByRole('heading')).toHaveText(titles[0]);await expect(page.locator('[data-condition="a"]')).not.toContainText('수영');
 await page.reload();await expect(question.getByRole('heading')).toHaveText(titles[0]);
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('gappun-workspace-v1')!));expect(saved.soloPlanIds).toEqual(w.soloPlanIds);expect(saved.filters.a.group).toBe('adult');expect(saved.filters.a.budget).toBe(100000);
 for(const width of [320,390]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`reports/screenshots/questions-explicit-next-${width}.png`});}
});
test('guide-only facilities open in an information modal, never search choices or course cards',async({page})=>{
 await page.goto('/');
 await page.locator('[data-region-choice="songpa"]').click();
 for(const name of ['올림픽테니스장','올팍축구장'])await expect(page.locator('#questions').getByRole('button',{name,exact:true})).toHaveCount(0);
 await openCondition(page,'center');const dialog=page.getByRole('dialog');
 for(const name of ['올림픽테니스장','올팍축구장'])await expect(dialog.getByRole('button',{name,exact:true})).toHaveCount(0);
 await dialog.getByRole('button',{name:'닫기',exact:true}).click();await expect(dialog).toHaveCount(0);
 await openCondition(page,'sport');for(const name of ['테니스','축구'])await expect(dialog.getByRole('button',{name,exact:true})).toHaveCount(0);
 await dialog.getByRole('button',{name:'닫기',exact:true}).click();await expect(dialog).toHaveCount(0);
 await page.locator('#questions').getByRole('button',{name:'다음 질문',exact:true}).click();await page.getByRole('textbox',{name:'전체 종목 검색'}).fill('테니스');await expect(page.locator('#questions [data-question-choice="테니스"]')).toHaveCount(0);
 await page.getByRole('textbox',{name:'전체 종목 검색'}).fill('');
 const trigger=page.getByRole('button',{name:'테니스·축구도 찾아보세요',exact:true});
 await expect(trigger.locator('svg.lucide-info')).toHaveCount(1);await expect(trigger.locator('svg.lucide-chevron-right')).toHaveCount(0);await expect(page.locator('[data-extra-center]')).toHaveCount(0);
 const before=await page.evaluate(()=>localStorage.getItem('gappun-workspace-v1')),count=await page.locator('#results-title').textContent();
 await trigger.click();await expect(dialog.getByRole('heading',{name:'테니스·축구 안내',exact:true})).toBeVisible();
 await expect(dialog.locator('[data-extra-center="tennis"]')).toContainText('220,000원');await expect(dialog.locator('[data-extra-center="soccer"]')).toHaveCount(0);await expect(dialog.getByRole('table')).toHaveCount(1);await expect(dialog.getByRole('columnheader')).toHaveText(['강습','요금']);await expect(dialog.getByRole('button',{name:'강좌 담기',exact:true})).toHaveCount(0);
 await dialog.getByText('대기 신청 가능한 시간대',{exact:true}).click();await expect(dialog.getByText('수강 확정이 아닌 방문 대기 접수예요.',{exact:true})).toBeVisible();
 for(const height of [844,360]){await page.setViewportSize({width:320,height});await expect.poll(async()=>{const b=await dialog.boundingBox();return !!b&&b.y>=0&&b.y+b.height<=height&&Math.abs(b.y+b.height/2-height/2)<3;}).toBe(true);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`reports/screenshots/extra-info-modal-320-${height}.png`});}
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(trigger).toBeFocused();await expect(page.locator('#results-title')).toHaveText(count!);expect(await page.evaluate(()=>localStorage.getItem('gappun-workspace-v1'))).toBe(before);
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'함께 운동',exact:true}).click();await trigger.click();await expect(dialog.locator('[data-extra-center]')).toHaveCount(1);await dialog.getByRole('tab',{name:'축구',exact:true}).click();await expect(dialog.locator('[data-extra-center="soccer"]')).toContainText('상담 후 시간·요일 결정');await expect(dialog.locator('[data-extra-center="tennis"]')).toHaveCount(0);await page.goBack();await expect(dialog).toHaveCount(0);
 const changed=structuredClone(guidance);changed.sources['soccer-fees'].status='changed';await page.route('**/guidance.json',r=>r.fulfill({json:changed}));await page.reload();await trigger.click();await dialog.getByRole('tab',{name:'축구',exact:true}).click();
 await expect(dialog.locator('[data-extra-center="soccer"]')).toContainText('요금·운영 안내를 다시 확인하고 있어요');await expect(dialog.locator('[data-extra-center="soccer"]')).not.toContainText('60,000원');
});
test('exported calendar removes verified closures and saved views remain read-only',async({page})=>{
 const c=(data.courses as Course[]).find(c=>c.center==='swimming'&&c.lessonDays.includes(4)&&c.level==='experienced')!;
 const w=emptyWorkspace();w.soloPlanIds=[c.id];w.answered=['region'];
 await page.addInitScript(w=>localStorage.setItem('gappun-workspace-v1',JSON.stringify({version:1,...w})),w);
 await page.goto('/#plan');await expect(page.getByText('신청 전 비교용 일정이에요',{exact:true})).toBeVisible();
 await page.getByText('캘린더에 반영한 휴관·휴강일',{exact:true}).click();await expect(page.getByRole('link',{name:/12월 25일 강습 없음/})).toBeVisible();
 const pending=page.waitForEvent('download');await page.getByRole('button',{name:'캘린더 파일 받기'}).click();const d=await pending,ics=readFileSync((await d.path())!,'utf8');
 expect(ics).toContain('STATUS:TENTATIVE');expect(ics).not.toContain('DTSTART:20261225');expect(ics).toContain('SUMMARY:비교');
 await page.screenshot({path:'reports/screenshots/calendar-verified-closures.png',fullPage:true});
});
test('curriculum descriptions show verified teaching content and disappear if verification fails',async({page})=>{
 const c=(data.courses as Course[]).find(c=>c.center==='ilsan'&&c.name.includes('신기초'))!;
 await page.goto('/#explore?'+new URLSearchParams({sheet:'detail',id:c.id}));await expect(page.getByRole('dialog')).toContainText('물에 적응하고 자유형의 기본 동작부터 배워요.');
 const changed=structuredClone(guidance);changed.sources['curriculum-ilsan'].status='unavailable';await page.route('**/guidance.json',r=>r.fulfill({json:changed}));await page.reload();
 await expect(page.getByRole('heading',{name:'무엇을 배우나요?'})).toHaveCount(0);
});

test('facility tables fit narrow screens and tabs stay visible while content scrolls',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'테니스·축구도 찾아보세요',exact:true}).click();
 const dialog=page.getByRole('dialog');
 for(const width of [320,390]){
  await page.setViewportSize({width,height:844});
  for(const name of ['테니스','축구']){
   await dialog.getByRole('tab',{name,exact:true}).click();
   const panel=dialog.getByRole('tabpanel');await expect(panel.getByRole('table')).toBeVisible();
   expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
   await panel.evaluate(el=>el.scrollTop=el.scrollHeight);await expect(dialog.getByRole('tab',{name,exact:true})).toBeInViewport();await expect(panel.getByRole('link',{name:'공식 사이트에서 확인',exact:true})).toBeInViewport();
   await panel.evaluate(el=>el.scrollTop=0);await page.screenshot({path:`reports/screenshots/program-table-${name}-${width}.png`});
  }
 }
 await dialog.getByRole('tab',{name:'축구',exact:true}).focus();await page.keyboard.press('ArrowLeft');await expect(dialog.getByRole('tab',{name:'테니스',exact:true})).toHaveAttribute('aria-selected','true');await expect(dialog.getByRole('table')).toHaveCount(1);
});
