import {expect,it} from 'vitest';
import {conditionTags} from '../../src/ConditionBar';
import {initialFilters,topics,changeTopic} from '../../src/domain';
import {useAppStore} from '../../src/store';
it('both modes use shared stages; family adds only person-specific stages and together preferences',()=>{
 const f=initialFilters();expect(topics(f)).toEqual(['region','a.sport','a.group','a.level']);f.mode='family';
 expect(topics(f)).toEqual(['region','a.sport','b.sport','a.group','b.group','a.level','b.level']);
});
it('a person has one editable tag; removing it preserves schedule, budgets and the other person',()=>{
 const f=initialFilters();f.mode='family';f.a.sport=f.b.sport='수영';f.a.group=f.b.group='adult';f.a.level='intro';f.a.gender='female';f.a.birthYear=1990;f.a.budget=70000;f.a.days=[0];f.center='ilsan';
 const tags=conditionTags(f),a=tags.find(x=>x.id==='a')!;expect(a.label).toBe('성인 1 · 수영 · 입문 · 여성 · 1990년생');expect(tags.filter(x=>x.id==='a')).toHaveLength(1);
 const cleared=a.remove(f);expect(cleared.a).toMatchObject({sport:'all',group:'all',level:'all',gender:'all',birthYear:null,budget:70000,days:[0]});expect(cleared.b).toEqual(f.b);expect(cleared.center).toBe('ilsan');expect(f.a.sport).toBe('수영');
});
it('each budget or together preference clears independently',()=>{
 const f=initialFilters();f.mode='family';f.a.budget=70000;f.b.budget=50000;f.totalBudget=100000;f.sameDays=true;f.maxWait=15;
 const tags=conditionTags(f);expect(tags.find(x=>x.id==='abudget')!.remove(f)).toMatchObject({a:{budget:null},b:{budget:50000},totalBudget:100000});
 expect(tags.find(x=>x.id==='maxWait')!.remove(f)).toMatchObject({maxWait:null,sameDays:true,totalBudget:100000});
});
it('family budget question means combined budget; editing a tag leaves the current question and carts intact',()=>{
 const f=initialFilters();f.mode='family';f.a.budget=70000;
 expect(changeTopic(f,'budget',150000)).toMatchObject({totalBudget:150000,a:{budget:70000},b:{budget:null}});
 useAppStore.setState({filters:f,question:'schedule',soloPlanIds:['keep'],familyPlanIds:['a','b'],answered:['region']});useAppStore.getState().apply(changeTopic(f,'budget',150000),['budget']);
 expect(useAppStore.getState()).toMatchObject({question:'schedule',soloPlanIds:['keep'],familyPlanIds:['a','b']});
});

it('editing the first region through its editor does not advance the question',()=>{
 useAppStore.getState().reset();const f=initialFilters();f.center='ilsan';useAppStore.getState().apply(f,['center']);expect(useAppStore.getState().question).toBe('region');
});

it('no preference on core questions preserves independently selected extra conditions',()=>{
 const f=initialFilters();f.mode='family';f.a.gender='female';f.a.birthYear=1988;f.a.budget=70000;f.b.budget=50000;f.totalBudget=150000;
 expect(changeTopic(f,'a.group','all').a).toMatchObject({group:'all',gender:'female',birthYear:1988,budget:70000});
 expect(changeTopic(f,'budget','all')).toMatchObject({totalBudget:null,a:{budget:70000},b:{budget:50000}});
});
