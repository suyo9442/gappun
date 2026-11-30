import {openDemographics,openCondition,setGroup,appliedFilters} from './condition-helpers';
import {test,expect,type Page} from '@playwright/test';
import {readFileSync,mkdirSync} from 'node:fs';
import {initialFilters,changeTopic,singles,families} from '../../src/domain';
import {applyTitleWeekdays} from '../../src/courseDays';
import type {Catalog} from '../../src/types';
import {savedPlanKey} from '../../src/plan';
const data=JSON.parse(readFileSync('dist/data.json','utf8')) as Catalog;
const total=data.courses.length.toLocaleString('ko-KR');
const pairTotal=families(data.courses.map(applyTitleWeekdays),{...initialFilters(),mode:'family'}).length.toLocaleString('ko-KR');
const dialog=(page:Page)=>page.getByRole('dialog');
const apply=(page:Page)=>dialog(page).getByRole('button',{name:/개 결과 보기|조건 적용/}).click();
const nav=async(page:Page,name:string)=>{if(await dialog(page).isVisible())await page.keyboard.press('Escape');await page.getByRole('navigation',{name:'주요 메뉴'}).getByRole('button',{name:name==='담은 강좌'?/^담은 강좌/:name,exact:true}).click();};
const storedPlans=(page:Page)=>page.evaluate(()=>({workspace:localStorage.getItem('gappun-workspace-v1'),saved:localStorage.getItem('first-exercise-plans')}));
async function skipRegion(page:Page){const region=page.getByRole('region',{name:'운동할 지역 고르기'});if(await region.isVisible()){await region.getByRole('button',{name:'선택 안 함',exact:true}).click();await region.getByRole('button',{name:'다음 질문',exact:true}).click();}}
async function sport(page:Page,name:string){await skipRegion(page);await page.getByRole('textbox',{name:'전체 종목 검색'}).fill(name);await page.locator(`[data-question-choice="${name}"]`).click();await page.getByRole('button',{name:'다음 질문',exact:true}).click();}
test.beforeEach(async({page})=>{page.on('pageerror',error=>{throw error;});await page.goto('/');await expect(page.locator('#results-title')).toContainText(`${total}개 강좌`);await skipRegion(page);});

test('unrestricted catalog, inline questions, full sport coverage and shared filters',async({page})=>{
 await expect(page.getByRole('heading',{name:'혼자 할 운동을 골라주세요'})).toBeInViewport();
 await expect(page.locator('#results article')).toHaveCount(24);
 await expect(page.getByRole('heading',{level:1})).toContainText(total);
 await sport(page,'수영');
 const swimming=singles(data.courses,changeTopic(initialFilters(),'a.sport','수영')).length;
 await expect(page.locator('#results-title')).toContainText(swimming.toLocaleString()+'개 강좌');
 await expect(page.locator('[data-condition="a"]')).toContainText('수영');
 await expect(page.getByRole('heading',{name:'누가 배우나요?'})).toBeVisible();
 await openCondition(page,'sport');await expect(dialog(page).getByRole('button',{name:'수영',exact:true})).toHaveAttribute('aria-pressed','true');
 await dialog(page).getByRole('textbox',{name:'종목 목록 검색'}).fill('요가');await dialog(page).getByRole('button',{name:'요가',exact:true}).click();await apply(page);
 await expect(dialog(page)).not.toBeVisible();await expect(page.locator('[data-condition="a"]')).toContainText('요가');
 await page.getByRole('button',{name:'이전',exact:true}).click();await expect(page.getByRole('heading',{name:'혼자 할 운동을 골라주세요'})).toBeVisible();
 await expect(page.getByRole('button',{name:'요가 조건 해제'})).toBeVisible();await page.getByRole('button',{name:'요가 조건 해제'}).click();
 await expect(page.locator('#results-title')).toContainText(`${total}개 강좌`);
 await page.getByRole('button',{name:'다음 질문',exact:true}).click();await expect(page.getByRole('heading',{name:'누가 배우나요?'})).toBeVisible();await expect(page.locator('#results-title')).toContainText(`${total}개 강좌`);
});

test('draft cancel, zero preview, Back, and genuine beginner results',async({page})=>{
 await sport(page,'수영');await page.locator('[data-question-choice="adult"]').click();await page.getByRole('button',{name:'다음 질문',exact:true}).click();await page.locator('[data-question-choice="intro"]').click();
 let f=changeTopic(initialFilters(),'a.sport','수영');f=changeTopic(f,'a.group','adult');f=changeTopic(f,'a.level','intro');const count=singles(data.courses,f).length;
 await expect(page.locator('#results-title')).toContainText(`${count}개 강좌`);
 await openCondition(page,'budget');await dialog(page).getByRole('button',{name:'50,000원 이하',exact:true}).click();await expect(dialog(page).getByRole('button',{name:'조건 적용',exact:true})).toBeEnabled();await page.keyboard.press('Escape');
 await expect(dialog(page)).not.toBeVisible();await expect(page.locator('#results-title')).toContainText(`${count}개 강좌`);
 await openCondition(page,'center');await dialog(page).getByRole('button',{name:'일산스포츠센터',exact:true}).click();await page.goBack();await expect(dialog(page)).not.toBeVisible();await expect(page.locator('[data-condition="center"]')).toHaveCount(0);
 await page.locator('#results article').first().getByRole('button',{name:'수업 자세히 보기'}).click();await expect(dialog(page)).toContainText('공공데이터 원본');await page.goBack();await expect(dialog(page)).not.toBeVisible();
 await page.getByRole('button',{name:'조건 지우기',exact:true}).click();await expect(page.locator('#results-title')).toContainText(`${total}개 강좌`);
});

test('family overlap, save/reload/view, calendar and delete undo',async({page})=>{
 await page.getByRole('button',{name:'함께 운동',exact:true}).click();
 await expect(page.locator('#results-title')).toContainText(pairTotal+'개 시간표');
 await expect(page.locator('#results article')).toHaveCount(24);
 await expect(page.locator('#results')).not.toContainText('첫 번째 사람');await expect(page.locator('#results')).not.toContainText('두 번째 사람');
 await setGroup(page,'a','adult');
 await setGroup(page,'b','child');
 for(const [person,year] of [['성인','1988'],['어린이','2016']]){
  await openCondition(page,'sport',person==='성인'?'a':'b');await dialog(page).getByRole('textbox',{name:'종목 목록 검색'}).fill('스케이트');await dialog(page).getByRole('button',{name:'스케이트',exact:true}).click();await apply(page);
  await openCondition(page,'level',person==='성인'?'a':'b');await dialog(page).getByRole('button',{name:'처음 배워요',exact:true}).click();await apply(page);
  await openDemographics(page,person==='성인'?'a':'b');await dialog(page).getByLabel(person+' 출생연도',{exact:true}).fill(year);await apply(page);
 }
 await openCondition(page,'center');await dialog(page).getByRole('button',{name:'분당스포츠센터',exact:true}).click();await apply(page);
 await openCondition(page,'schedule');for(const day of ['월','화','수','목','금','토'])await dialog(page).getByRole('button',{name:day+'요일',exact:true}).click();
 await dialog(page).getByLabel('시작 가능 시간').fill('10:00');await dialog(page).getByLabel('마쳐야 할 시간').fill('12:00');await apply(page);
 await expect(page.locator('#results-title')).toContainText('1개 시간표');await expect(page.locator('#results')).toContainText('82,000원');await expect(page.locator('#results')).toContainText('11:00–11:50');await expect(page.locator('#results')).toContainText('서로 기다리지 않음');
 for(const width of [320,390]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.evaluate(()=>{scrollTo(0,0);(document.activeElement as HTMLElement)?.blur();});await page.screenshot({animations:'disabled',path:`reports/screenshots/together-${width}.png`,fullPage:true});}
 await page.locator('#results summary').click();await expect(page.locator('#results h4')).toHaveCount(2);
 const rawNames=await page.locator('#results h4').allTextContents();for(const name of rawNames)expect(data.courses.some(c=>c.name===name)).toBe(true);
 await openCondition(page,'budget');await dialog(page).getByText('각자 예산도 정하기',{exact:true}).click();await expect(dialog(page).getByRole('heading',{name:'성인 월 예산'})).toBeVisible();await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'함께 담기',exact:true}).click();await page.getByRole('button',{name:'담은 강좌 보기',exact:true}).click();
 await expect(page.locator('#plan-page')).toContainText('서로 기다리지 않음');await expect(page.locator('#plan-page')).toContainText('82,000원');await page.screenshot({animations:'disabled',path:'reports/screenshots/react-family-plan.png',fullPage:true});
 await page.getByRole('button',{name:'시간표 저장하기'}).click();await nav(page,'저장한 시간표');await expect(page.locator('#saved-page article')).toHaveCount(1);
 await page.reload();await expect(page.locator('#saved-page article')).toHaveCount(1);await page.getByRole('button',{name:'시간표 보기',exact:true}).click();
 await expect(page.locator('#saved-detail-page')).toContainText('성인');await expect(page.locator('#saved-detail-page')).toContainText('어린이');
 const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'캘린더 파일 받기'}).click();const download=await downloadPromise;const file=await download.path();expect(readFileSync(file!,'utf8').match(/BEGIN:VEVENT/g)).toHaveLength(6);
 await nav(page,'저장한 시간표');await page.getByRole('button',{name:'삭제',exact:true}).click();await expect(page.locator('#saved-page article')).toHaveCount(0);await page.getByRole('button',{name:'되돌리기',exact:true}).click();await expect(page.locator('#saved-page article')).toHaveCount(1);
});

test('expiry while open hides recommendations and fresh source restores them',async({page})=>{
 const oldest=Math.min(...data.liveSources.map(x=>Date.parse(x.observedAt)));
 await page.clock.install({time:oldest+26*3600000-30_000});await page.reload();await expect(page.locator('#results-title')).toContainText(`${total}개 강좌`);
 await page.clock.fastForward(31_000);await expect(page.locator('#results-title')).toHaveText('최신 수업 정보를 확인하지 못했어요');await expect(page.locator('#results article')).toHaveCount(0);
 const refreshed=structuredClone(data),current=await page.evaluate(()=>Date.now());for(const source of refreshed.liveSources)source.observedAt=new Date(current).toISOString();
 await page.route('**/data.json',route=>route.fulfill({json:refreshed}));await page.getByRole('button',{name:'다시 확인',exact:true}).click();await expect(page.locator('#results-title')).toContainText(`${total}개 강좌`);
});

test('responsive mobile shell, accessible sheets, scroll restore and reduced motion',async({page})=>{
 mkdirSync('reports/screenshots',{recursive:true});
 for(const width of [320,390,480,1440]){
  await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('h1').click();await page.screenshot({animations:'disabled',path:`reports/screenshots/react-${width}.png`});
  await openCondition(page,'people');await expect(dialog(page).getByRole('button',{name:'조건 적용',exact:true})).toBeInViewport();if(width===390)await page.screenshot({animations:'disabled',path:'reports/screenshots/react-filter-sheet.png'});await page.keyboard.press('Escape');await expect(dialog(page)).not.toBeVisible();
 }
 await page.setViewportSize({width:390,height:520});await openCondition(page,'people');await expect(dialog(page).getByRole('button',{name:'조건 적용',exact:true})).toBeInViewport();await page.keyboard.press('Escape');
 await page.emulateMedia({reducedMotion:'reduce'});await openCondition(page,'center');expect(await dialog(page).evaluate(e=>getComputedStyle(e).animationName)).toBe('none');await page.keyboard.press('Escape');
 await page.evaluate(()=>scrollTo(0,800));const old=await page.evaluate(()=>scrollY);await page.getByRole('button',{name:'이용 안내',exact:true}).click();await page.goBack();await expect(dialog(page)).not.toBeVisible();await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(old);
});

test('catalog loading error recovers and refresh does not leak external requests',async({page})=>{
 const errorsPage=await page.context().newPage();await errorsPage.route('**/data.json',route=>route.fulfill({status:503,body:'unavailable'}));await errorsPage.goto('/');await expect(errorsPage.getByRole('heading',{name:'강좌를 불러오지 못했어요'})).toBeVisible({timeout:15000});await errorsPage.unroute('**/data.json');await errorsPage.getByRole('button',{name:'다시 불러오기'}).click();await expect(errorsPage.locator('#results-title')).toContainText(`${total}개 강좌`);await errorsPage.close();
 const hosts:string[]=[];page.on('request',request=>hosts.push(new URL(request.url()).hostname));await sport(page,'요가');await page.locator('[data-question-choice="adult"]').click();expect(hosts.every(h=>h==='127.0.0.1')).toBe(true);
});

test('storage failure stays usable, swipe closes once, and built app serves the same data',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage disabled','SecurityError');}}));
 await page.reload();await expect(page.locator('#results-title')).toContainText(`${total}개 강좌`);
 await page.locator('#results article').first().getByRole('button',{name:/강좌 담기/}).click();await page.getByRole('button',{name:'담은 강좌 보기',exact:true}).click();
 await page.getByRole('button',{name:'시간표 저장하기'}).click();await expect(page.getByRole('status')).toContainText('시간표를 저장하지 못했어요. 캘린더 파일로 받아주세요.');
 await nav(page,'강좌 찾기');const before=page.url();await openCondition(page,'center');
 const box=await dialog(page).getByRole('button',{name:'선택창 닫기'}).boundingBox();expect(box).toBeTruthy();
 await page.mouse.move(box!.x+box!.width/2,box!.y+box!.height/2);await page.mouse.down();await page.mouse.move(box!.x+box!.width/2,box!.y+90,{steps:5});await page.mouse.up();
 await expect(dialog(page)).not.toBeVisible();await expect(page).toHaveURL(before);await page.waitForTimeout(100);await expect(page).toHaveURL(before);
 const rootHtml=await (await page.request.get('/')).text();const builtUrl=rootHtml.includes('/assets/')?'http://127.0.0.1:4173':'http://127.0.0.1:4174';
 const built=await page.context().newPage();await built.goto(builtUrl);await expect(built.locator('#results-title')).toContainText(`${total}개 강좌`);
 const catalog=await built.request.get(builtUrl+'/data.json');expect((await catalog.json()).snapshotId).toBe(data.snapshotId);
 const notice=await built.request.get(builtUrl+'/THIRD_PARTY_NOTICES.txt');expect(notice.ok()).toBe(true);expect(await notice.text()).toContain('Lucide');await built.close();
});

test('short embedded preview keeps the full sheet visible and interactive',async({page})=>{
 await page.route('**/preview-harness',route=>route.fulfill({contentType:'text/html',body:'<iframe title="미리보기" src="/" style="width:320px;height:480px;border:0"></iframe>'}));
 await page.goto('/preview-harness');const frame=page.frameLocator('iframe');await expect(frame.locator('#results-title')).toContainText(total);
 await openCondition(frame,'people');await expect(frame.getByRole('dialog')).toBeVisible();
 await expect(frame.getByRole('dialog').getByRole('button',{name:'조건 적용',exact:true})).toBeInViewport();
 await expect.poll(()=>frame.getByRole('dialog').evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+0.5;})).toBe(true);
 await frame.getByRole('dialog').getByRole('button',{name:'조건 적용',exact:true}).click();await expect(frame.getByRole('dialog')).not.toBeVisible();
 await frame.locator('#results article').first().getByRole('button',{name:'수업 자세히 보기'}).click();await expect(frame.getByRole('dialog')).toContainText('어떻게 신청하나요?');
 await page.screenshot({animations:'disabled',path:'reports/screenshots/preview-iframe-sheet.png'});
});

test('days are readable, Korean button words stay together, and storage copy is plain',async({page})=>{
 for(const width of [320,390]){
  await page.setViewportSize({width,height:844});await skipRegion(page);await page.locator('[data-question-choice="@water"]').click();await page.getByRole('button',{name:'다음 질문',exact:true}).click();
  expect(await page.locator('[data-question-choice="adult"]').evaluate(el=>getComputedStyle(el).wordBreak)).toBe('keep-all');
  const first=page.locator('#results article').first();await expect(first.locator('[aria-label^="수업 요일:"]')).toContainText('요일');
  await page.screenshot({animations:'disabled',path:`reports/screenshots/readable-questions-${width}.png`});
  await openCondition(page,'center');await expect(dialog(page).getByRole('button',{name:'올림픽스포츠센터',exact:true})).toBeVisible();await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'조건 지우기',exact:true}).click();
 }
 await page.locator('#results article').first().scrollIntoViewIfNeeded();await page.screenshot({animations:'disabled',path:'reports/screenshots/readable-course-days.png'});
 await nav(page,'저장한 시간표');await expect(page.locator('#saved-page')).not.toContainText('브라우저');
});


test('preview transforms and scrolling cannot hide the sheet behind the overlay',async({page})=>{
 await page.setViewportSize({width:390,height:600});await page.evaluate(()=>{document.body.style.transform='translateZ(0)';scrollTo(0,900);});
 await openCondition(page,'center');
 await expect.poll(()=>dialog(page).evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+0.5;})).toBe(true);
 await expect(dialog(page).getByRole('button',{name:'조건 적용',exact:true})).toBeInViewport();
 await dialog(page).getByRole('button',{name:'일산스포츠센터',exact:true}).click();await apply(page);
 await expect(dialog(page)).not.toBeVisible();await expect(page.locator('[data-condition="center"]')).toHaveText('일산스포츠센터');
});


test('title weekdays drive the course card without explanation labels',async({page})=>{
 await sport(page,'골프');await openCondition(page,'center');await dialog(page).getByRole('button',{name:'일산스포츠센터',exact:true}).click();await apply(page);
 const course=page.locator('[data-course="0ce5222a950567d5"]');await expect(course).toBeVisible();
 const days=course.locator('[aria-label^="수업 요일:"]');await expect(days).toHaveText('수업 요일월요일수요일금요일');
 await expect(page.locator('main')).not.toContainText('강좌명 기준');await expect(page.locator('main')).not.toContainText('지금은 모든 수업');
 await course.scrollIntoViewIfNeeded();await page.screenshot({animations:'disabled',path:'reports/screenshots/title-weekdays-clean.png'});
});

test('multiple solo courses, original titles, conflicts, remove undo and two-course saved view',async({page})=>{
 const ids=['f999c9f5ff2e6c58','4d5cdefa608b1e4d','25ef4858c840fd2f'];
 const row=(id:string)=>page.locator(`[data-course="${id}"]`);
 for(const id of ids){const c=data.courses.find(c=>c.id===id)!;await expect(row(id).getByRole('heading')).toHaveText(c.name);await row(id).getByRole('button',{name:c.name+' 강좌 담기',exact:true}).click();}
 for(const id of ids)await expect(row(id)).toHaveAttribute('data-added','true');
 const conflict=row('aec14fad7aa2b556');await expect(conflict.getByRole('button',{name:/시간 겹침$/})).toBeDisabled();await expect(conflict.getByRole('button',{name:'수업 자세히 보기'})).toBeEnabled();
 const first=data.courses.find(c=>c.id===ids[0])!;await row(ids[0]).getByRole('button',{name:first.name+' 담은 강좌에서 빼기'}).click();
 await expect(row(ids[0])).toHaveAttribute('data-added','false');await expect(conflict.getByRole('button',{name:/강좌 담기$/})).toBeEnabled();
 await page.getByRole('button',{name:'되돌리기',exact:true}).click();await expect(row(ids[0])).toHaveAttribute('data-added','true');
 await page.getByRole('button',{name:'함께 운동',exact:true}).click();await page.getByRole('button',{name:'혼자 운동',exact:true}).click();for(const id of ids)await expect(row(id)).toHaveAttribute('data-added','true');
 await page.getByRole('navigation').getByRole('button',{name:/담은 강좌/}).click();
 await expect(page.locator('[data-plan-course]')).toHaveCount(3);await page.getByRole('button',{name:'화요일 시간표'}).click();await expect(page.getByLabel('오늘의 수업').getByRole('article')).toHaveCount(2);
 const second=data.courses.find(c=>c.id===ids[1])!;await page.locator(`[data-plan-course="${ids[1]}"]`).getByRole('button',{name:second.name+' 담은 강좌에서 빼기'}).click();await expect(page.locator('[data-plan-course]')).toHaveCount(2);
 await page.getByRole('button',{name:'시간표 저장하기'}).click();await nav(page,'저장한 시간표');await page.reload();await page.getByRole('button',{name:'시간표 보기',exact:true}).click();await expect(page.locator('[data-saved-course]')).toHaveCount(2);await expect(page.locator('#saved-detail-page')).toContainText('혼자 운동');
 const downloading=page.waitForEvent('download');await page.getByRole('button',{name:'캘린더 파일 받기'}).click();const file=await (await downloading).path();expect(readFileSync(file!,'utf8').match(/BEGIN:VEVENT/g)).toHaveLength(20);
 for(const width of [320,390]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.evaluate(()=>{scrollTo(0,0);(document.activeElement as HTMLElement)?.blur();});await page.screenshot({animations:'disabled',path:`reports/screenshots/solo-multi-${width}.png`,fullPage:true});}
});

 test('same-group people remain distinguishable and filters can apply before choosing both',async({page})=>{
 await page.getByRole('button',{name:'함께 운동',exact:true}).click();
 await openCondition(page,'sport','a');await dialog(page).getByRole('textbox',{name:'종목 목록 검색'}).fill('요가');await dialog(page).getByRole('button',{name:'요가',exact:true}).click();await apply(page);
 await expect(page.locator('[data-condition="a"]')).toContainText('요가');await expect(page.locator('#results article').first()).toBeVisible();await expect(page.locator('#results-title')).not.toContainText(pairTotal+'개 시간표');
 await setGroup(page,'a','adult');await setGroup(page,'b','adult');
 await expect(page.locator('[data-condition="a"]')).toContainText('성인 1');await expect(page.locator('[data-condition="b"]')).toContainText('성인 2');
 const chips=page.getByLabel('선택한 조건',{exact:true});await expect(chips.locator('[data-condition="a"], [data-condition="b"]')).toHaveCount(2);await expect(chips.locator('[data-condition="a"]')).toContainText('성인 1 · 요가');await expect(chips.getByRole('button',{name:'성인 2 조건 해제',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'조건 지우기',exact:true}).click();await expect(page.locator('#results-title')).toContainText(pairTotal+'개 시간표');
 });

test('region first, addresses, center synchronization and unrestricted reset',async({page})=>{
 await page.getByRole('button',{name:'조건 지우기',exact:true}).click();await page.reload();await expect(page.getByRole('heading',{name:'어디에서 운동하고 싶으세요?'})).toBeVisible();
 await expect(page.locator('#results-title')).toContainText(total+'개 강좌');
 for(const width of [320,390]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`reports/screenshots/region-first-${width}.png`});}
 await page.locator('[data-region-choice="songpa"]').click();await page.getByRole('button',{name:'다음 질문',exact:true}).click();await expect(page.getByRole('heading',{name:'혼자 할 운동을 골라주세요'})).toBeVisible();
 const count=singles(data.courses,changeTopic(initialFilters(),'region','songpa')).length;
 await expect(page.locator('#results-title')).toContainText(count.toLocaleString()+'개 강좌');await expect(page.locator('[data-condition="center"]')).toHaveText('서울 송파');
 await openCondition(page,'center');await expect(dialog(page)).toContainText('경기 성남시 분당구 · 중앙공원로 35');await expect(dialog(page)).toContainText('경기 고양시 일산동구 · 중앙로 1182');
 await page.screenshot({animations:'disabled',path:'reports/screenshots/region-center-sheet.png'});
 await dialog(page).getByRole('button',{name:'올림픽수영장',exact:true}).click();await apply(page);
 await expect(page.locator('[data-condition="center"]')).toHaveText('올림픽수영장');
 await page.getByRole('button',{name:'이전',exact:true}).click();await expect(page.locator('[data-region-choice="songpa"]')).toHaveAttribute('aria-pressed','true');
 await page.locator('[data-region-choice="ilsan"]').click();await page.getByRole('button',{name:'다음 질문',exact:true}).click();await expect(page.locator('[data-condition="center"]')).toHaveText('경기 일산');
 await page.getByRole('button',{name:'함께 운동',exact:true}).click();await expect(page.getByRole('heading',{name:'어디에서 운동하고 싶으세요?'})).toBeVisible();await skipRegion(page);await expect(page.getByRole('heading',{name:'함께 할 운동을 골라주세요'})).toBeVisible();
 await page.getByRole('button',{name:'이전',exact:true}).click();await page.locator('[data-region-choice="bundang"]').click();await page.getByRole('button',{name:'다음 질문',exact:true}).click();
 await expect(page.locator('[data-condition="center"]')).toHaveText('경기 분당');await expect(page.locator('#results article')).toHaveCount(24);
 await page.getByRole('button',{name:'조건 지우기',exact:true}).click();await expect(page.getByRole('heading',{name:'어디에서 운동하고 싶으세요?'})).toBeVisible();await expect(page.locator('#results-title')).toContainText(pairTotal+'개 시간표');
 await skipRegion(page);await expect(page.getByRole('heading',{name:'함께 할 운동을 골라주세요'})).toBeVisible();
});

test('together tags clear independent budgets and shared preferences',async({page})=>{
 await page.getByRole('button',{name:'함께 운동',exact:true}).click();await setGroup(page,'a','adult');await setGroup(page,'b','child');
 await openCondition(page,'family');await dialog(page).getByRole('button',{name:'같은 요일만',exact:true}).click();await dialog(page).getByRole('button',{name:'15분까지',exact:true}).click();await apply(page);
 await openCondition(page,'budget');await dialog(page).getByText('각자 예산도 정하기',{exact:true}).click();await dialog(page).locator('section').nth(0).getByRole('button',{name:'100,000원 이하',exact:true}).click();await dialog(page).locator('section').nth(1).getByRole('button',{name:'150,000원 이하',exact:true}).click();await apply(page);
 const chips=page.getByLabel('선택한 조건',{exact:true});await expect(chips.getByRole('button',{name:'어린이 150,000원 이하 조건 해제',exact:true})).toBeVisible();
 for(const width of [320,390]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
 await chips.getByRole('button',{name:'성인 100,000원 이하 조건 해제',exact:true}).click();await chips.getByRole('button',{name:'15분까지 기다림 조건 해제',exact:true}).click();expect(await appliedFilters(page)).toMatchObject({sameDays:true,maxWait:null,a:{budget:null},b:{budget:150000}});
 await page.getByRole('button',{name:'조건 지우기',exact:true}).click();await expect(chips.locator('[data-condition]')).toHaveCount(0);await expect(page.locator('#results-title')).toContainText(pairTotal+'개 시간표');
});

test('brand intro ends after one second without delaying data, and respects reduced motion',async({page})=>{
 let release!:()=>void;const gate=new Promise<void>(resolve=>release=resolve);
 await page.route('**/data.json',async route=>{await gate;await route.continue();});
 await page.reload();
 const intro=page.locator('[data-brand-intro]');await expect(intro).toBeVisible();
 await expect(page.locator('header').locator('..')).toHaveAttribute('inert','');
 await expect(intro).toHaveCount(0,{timeout:2000});
 await expect(page.getByRole('heading',{name:'강좌를 확인하고 있어요'})).toBeVisible();
 release();await expect(page.locator('#results-title')).toContainText(total+'개 강좌');await page.unroute('**/data.json');
 await expect(page.getByRole('button',{name:'가뿐 강좌 찾기',exact:true})).toBeVisible();await expect(page).toHaveTitle('가뿐 | 찾기는 쉽게, 시작은 가뿐하게');
 await page.getByRole('button',{name:'함께 운동',exact:true}).click();await expect(intro).toHaveCount(0);
 await page.emulateMedia({reducedMotion:'reduce'});await page.reload();await expect(page.locator('#results-title')).toContainText(pairTotal+'개 시간표');await expect(intro).toHaveCount(0);
});

test('reload preserves both drafts and filters; save toast opens saved; clearing is independent',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 const soloIds=['f999c9f5ff2e6c58','4d5cdefa608b1e4d'];
 for(const id of soloIds)await page.locator(`[data-course="${id}"]`).getByRole('button',{name:/강좌 담기$/}).click();
 await openCondition(page,'center');await dialog(page).getByRole('button',{name:'올림픽수영장',exact:true}).click();await apply(page);
 await nav(page,'담은 강좌');await page.reload();await expect(page.locator('[data-plan-course]')).toHaveCount(2);await expect(page.getByRole('navigation').getByRole('button',{name:/담은 강좌/})).toHaveAttribute('aria-current','page');
 await page.getByRole('button',{name:'시간표 저장하기',exact:true}).click();await page.getByRole('button',{name:'저장한 시간표 보기',exact:true}).click();await expect(page.locator('#saved-page article')).toHaveCount(1);await page.reload();await expect(page.locator('#saved-page article')).toHaveCount(1);
 await nav(page,'강좌 찾기');await expect(page.locator('[data-condition="center"]')).toHaveText('올림픽수영장');await page.getByRole('button',{name:'함께 운동',exact:true}).click();
 await setGroup(page,'a','adult');await setGroup(page,'b','child');
 const pair=page.locator('#results article').first();await pair.locator('summary').click();const names=await pair.locator('h4').allTextContents();await pair.getByRole('button',{name:'함께 담기',exact:true}).click();await page.getByRole('button',{name:'담은 강좌 보기',exact:true}).click();
 await page.reload();await expect(page.getByRole('button',{name:'함께 운동',exact:true})).toHaveAttribute('aria-pressed','true');await page.locator('#plan-page summary').filter({hasText:'수업 정보'}).click();for(const name of names)await expect(page.locator('#plan-page h4').filter({hasText:name})).toBeVisible();
 await page.getByRole('button',{name:'시간표 저장하기',exact:true}).click();await page.getByRole('button',{name:'저장한 시간표 보기',exact:true}).click();await expect(page.locator('#saved-page article')).toHaveCount(2);await page.reload();await expect(page.locator('#saved-page article')).toHaveCount(2);
 await nav(page,'강좌 찾기');expect((await appliedFilters(page)).a.group).toBe('adult');expect((await appliedFilters(page)).b.group).toBe('child');await expect(page.locator('[data-condition="center"]')).toHaveCount(0);
 await page.getByRole('button',{name:'혼자 운동',exact:true}).click();await expect(page.locator('[data-condition="center"]')).toHaveText('올림픽수영장');await nav(page,'담은 강좌');await expect(page.locator('[data-plan-course]')).toHaveCount(2);
 await page.getByRole('button',{name:'비우기',exact:true}).click();await page.reload();await expect(page.getByRole('heading',{name:'아직 담은 강좌가 없어요'})).toBeVisible();
 await page.getByRole('button',{name:'함께 운동',exact:true}).click();await expect(page.getByRole('button',{name:'시간표 저장하기',exact:true})).toBeVisible();
 await nav(page,'저장한 시간표');await expect(page.locator('#saved-page article')).toHaveCount(2);await page.locator('#saved-page article').first().getByRole('button',{name:'삭제',exact:true}).click();await page.reload();await expect(page.locator('#saved-page article')).toHaveCount(1);
 await nav(page,'담은 강좌');await expect(page.getByRole('button',{name:'시간표 저장하기',exact:true})).toBeVisible();
});

test('navigation labels stay on one line and dismissing toast keeps the action',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 const first=page.locator('#results article').first();await first.getByRole('button',{name:/강좌 담기$/}).click();
 const toast=page.getByRole('status').filter({has:page.getByRole('button',{name:'알림 닫기',exact:true})});
 await expect(toast.getByRole('button',{name:'담은 강좌 보기',exact:true})).toBeVisible();
 for(const width of [320,390,480]){
  await page.setViewportSize({width,height:844});
  const labels=await page.getByRole('navigation',{name:'주요 메뉴'}).getByRole('button').evaluateAll(buttons=>buttons.map(button=>{
   const label=button.lastElementChild!,range=document.createRange();range.selectNodeContents(label);const r=label.getBoundingClientRect(),b=button.getBoundingClientRect();
   return {text:label.textContent,lines:range.getClientRects().length,fits:r.left>=b.left&&r.right<=b.right&&label.scrollWidth<=label.clientWidth};
  }));
  expect(labels.map(x=>x.text)).toEqual(['강좌 찾기','담은 강좌','저장한 시간표']);expect(labels.every(x=>x.lines===1&&x.fits)).toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({animations:'disabled',path:`reports/screenshots/navigation-toast-${width}.png`});
 }
 await toast.getByRole('button',{name:'알림 닫기',exact:true}).click();await expect(toast).toHaveCount(0);await expect(first).toHaveAttribute('data-added','true');
 await nav(page,'담은 강좌');await expect(page).toHaveTitle('담은 강좌 | 가뿐');await expect(page.locator('#plan-page h1')).toContainText('담은 강좌');
 await page.getByRole('button',{name:'시간표 저장하기',exact:true}).click();await expect(toast.getByRole('button',{name:'저장한 시간표 보기',exact:true})).toBeVisible();
 await page.setViewportSize({width:320,height:844});await page.screenshot({animations:'disabled',path:'reports/screenshots/saved-toast-320.png'});expect(await toast.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 await toast.getByRole('button',{name:'알림 닫기',exact:true}).click();await expect(page.locator('#plan-page')).toBeVisible();await nav(page,'저장한 시간표');await expect(page.locator('#saved-page article')).toHaveCount(1);await expect(page).toHaveTitle('저장한 시간표 | 가뿐');
 await page.goBack();await expect(page).toHaveTitle('담은 강좌 | 가뿐');await nav(page,'강좌 찾기');await expect(page).toHaveTitle('가뿐 | 찾기는 쉽게, 시작은 가뿐하게');
});

for(const mode of ['solo','family'] as const)test(`saved ${mode} detail never replaces drafts or search choices`,async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.locator('#results article').first().getByRole('button',{name:/강좌 담기/}).click();
 await page.getByRole('button',{name:'함께 운동',exact:true}).click();
 await page.locator('#results article').first().getByRole('button',{name:'함께 담기',exact:true}).click();
 const pairs=families(data.courses.map(applyTitleWeekdays),{...initialFilters(),mode:'family'});
 const chosen=mode==='solo'?[data.courses[2]]:[pairs[2].a,pairs[2].b];
 const item={mode,ids:chosen.map(c=>c.id),names:chosen.map(c=>c.name),center:chosen[0].centerName,month:chosen[0].month,date:'2026-11-27T00:00:00.000Z'};
 await page.evaluate(item=>localStorage.setItem('first-exercise-plans',JSON.stringify([item])),item);
 await page.reload();await nav(page,'저장한 시간표');
 const before=await storedPlans(page);
 await page.getByRole('button',{name:'시간표 보기',exact:true}).click();
 await expect(page.locator('#saved-detail-page')).toBeVisible();
 await expect(page.locator('#plan-page')).toHaveCount(0);
 await expect(page.locator('[data-saved-course]')).toHaveCount(chosen.length);
 await expect(page.locator('nav button[aria-label="저장한 시간표"]')).toHaveAttribute('aria-current','page');
 await expect(page).toHaveTitle('저장한 시간표 | 가뿐');await expect(dialog(page)).toHaveAccessibleName('저장한 시간표');
 for(const c of chosen)await expect(page.locator(`[data-saved-course="${c.id}"] h3`)).toHaveText(c.name);
 const lastDay=page.locator('#saved-detail-page button[aria-label$="요일 시간표"]:enabled').last();await lastDay.click();await expect(lastDay).toHaveAttribute('aria-pressed','true');
 for(const width of [320,390]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:`reports/screenshots/saved-detail-${mode}-${width}.png`,fullPage:true});
 }
 await page.reload();await expect(page.locator('[data-saved-course]')).toHaveCount(chosen.length);
 await expect(dialog(page)).toBeVisible();
 expect(await storedPlans(page)).toEqual(before);
 await dialog(page).getByRole('button',{name:'닫기',exact:true}).click();await expect(dialog(page)).not.toBeVisible();
 await expect(page.locator('#saved-page article')).toHaveCount(1);
 await page.getByRole('button',{name:'시간표 보기',exact:true}).click();await page.goBack();await expect(page.locator('#saved-page article')).toHaveCount(1);
 expect(await storedPlans(page)).toEqual(before);
 await nav(page,'담은 강좌');await expect(page.getByRole('button',{name:'함께 운동',exact:true})).toHaveAttribute('aria-pressed','true');
});

test('direct saved detail keeps missing course names and returns to saved list',async({page})=>{
 const item={mode:'solo' as const,ids:['removed-course'],names:['저장해 둔 수영 강좌'],center:'올림픽수영장',month:'2026-11',date:'2026-11-26T00:00:00Z'};
 await page.evaluate(item=>localStorage.setItem('first-exercise-plans',JSON.stringify([item])),item);
 await page.goto('/#saved?'+new URLSearchParams({plan:savedPlanKey(item)}));await page.reload();
 const detail=page.locator('#saved-detail-page');await expect(detail.getByRole('heading',{name:'저장해 둔 수영 강좌'})).toBeVisible();
 await expect(detail.getByRole('button',{name:'캘린더 파일 받기'})).toBeDisabled();await expect(detail).not.toContainText('월 합계');
 await page.reload();await expect(dialog(page)).toBeVisible();await page.keyboard.press('Escape');await expect(dialog(page)).not.toBeVisible();await expect(page.locator('#saved-page article')).toHaveCount(1);
});

test('saved timetable centered modal restores list position, traps focus and fits short previews',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 const c=data.courses[0];
 const items=Array.from({length:10},(_,i)=>({mode:'solo',ids:[c.id],names:[c.name],center:c.centerName,month:c.month,date:`2026-11-27T00:00:${String(i).padStart(2,'0')}Z`}));
 await page.evaluate(items=>localStorage.setItem('first-exercise-plans',JSON.stringify(items)),items);await page.reload();await nav(page,'저장한 시간표');
 const trigger=page.locator('[data-saved-open]').nth(7);await trigger.scrollIntoViewIfNeeded();await trigger.focus();
 const scroll=await page.evaluate(()=>scrollY),before=await storedPlans(page);
 await trigger.click();await expect(dialog(page)).toHaveAccessibleName('저장한 시간표');
 await expect(page.locator('#saved-page')).toBeAttached();
 for(const size of [{width:320,height:844},{width:390,height:360}]){
  await page.setViewportSize(size);
  await expect.poll(async()=>{const r=await dialog(page).boundingBox();return !!r&&r.y>=0&&r.y+r.height<=size.height-15&&Math.abs(r.y+r.height/2-size.height/2)<2;}).toBe(true);
  const box=await dialog(page).boundingBox();expect(box!.y).toBeGreaterThanOrEqual(0);expect(box!.y+box!.height).toBeLessThanOrEqual(size.height-15);expect(Math.abs(box!.y+box!.height/2-size.height/2)).toBeLessThan(2);expect(Math.abs(box!.x+box!.width/2-size.width/2)).toBeLessThan(2);expect(box!.x).toBeGreaterThanOrEqual(15);await expect(dialog(page).getByRole('button',{name:'선택창 닫기',exact:true})).toHaveCount(0);
  await expect(dialog(page).getByRole('button',{name:'닫기',exact:true})).toBeInViewport();
  await dialog(page).getByRole('button',{name:'캘린더 파일 받기'}).scrollIntoViewIfNeeded();await expect(dialog(page).getByRole('button',{name:'닫기',exact:true})).toBeInViewport();
  expect(await dialog(page).evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
  await page.keyboard.press('Tab');expect(await dialog(page).evaluate(e=>e.contains(document.activeElement))).toBe(true);
  await page.locator('#saved-detail-page').evaluate(e=>e.scrollTop=0);
  await page.screenshot({path:`reports/screenshots/saved-popup-${size.width}-${size.height}.png`});
 }
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({media:'print'});await expect(dialog(page)).toBeVisible();await expect(page.locator('#saved-detail-page')).toBeVisible();await expect(page.locator('#saved-page')).not.toBeVisible();
 expect(await page.locator('#saved-detail-page').evaluate(e=>e.scrollHeight<=e.clientHeight+1)).toBe(true);await page.emulateMedia({media:'screen'});
 await page.keyboard.press('Escape');await expect(dialog(page)).not.toBeVisible();await expect(trigger).toBeFocused();await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(scroll);
 await trigger.click();await page.mouse.click(5,5);await expect(dialog(page)).not.toBeVisible();await expect(trigger).toBeFocused();
 await trigger.click();await page.goBack();await expect(dialog(page)).not.toBeVisible();
 expect(await storedPlans(page)).toEqual(before);
});
