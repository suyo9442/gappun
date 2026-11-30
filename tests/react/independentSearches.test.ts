import {beforeEach,it,expect} from 'vitest';
import {emptyWorkspace,readWorkspace,writeWorkspace} from '../../src/workspace';
import {useAppStore,currentQuestion} from '../../src/store';
import {clone,topics} from '../../src/domain';
const state=()=>useAppStore.getState();
beforeEach(()=>useAppStore.setState({...emptyWorkspace(),planIds:[],saved:[]}));
it('isolates every filter, question progress, resets and both carts across modes',()=>{
 const solo=clone(state().filters);solo.center='ilsan';Object.assign(solo.a,{sport:'수영',group:'adult',gender:'female',birthYear:1990,level:'intro',budget:70000,days:[0,2,4],after:600,before:900});
 state().apply(solo,['region','a.sport']);state().review('a.group');state().setPlan(['solo']);
 state().mode('family');expect(state().filters).toEqual({...emptyWorkspace().filters,mode:'family'});expect(state().answered).toEqual([]);expect(state().question).toBeNull();
 const family=clone(state().filters);family.center='bundang';Object.assign(family.a,{sport:'요가',group:'teen',gender:'male',birthYear:2010,level:'experienced',budget:50000,days:[1,3],after:900,before:1200});family.b.sport='스케이트';family.totalBudget=100000;family.maxWait=15;family.sameDays=true;
 state().apply(family,['region']);state().review('region');state().setPlan(['a','b']);state().mode('solo');expect(state().filters).toEqual(solo);expect(state().question).toBe('a.group');expect(state().planIds).toEqual(['solo']);
 state().reset();expect(state().filters).toEqual(emptyWorkspace().filters);state().mode('family');expect(state().filters).toEqual(family);expect(state().question).toBe('region');expect(state().planIds).toEqual(['a','b']);
 state().mode('solo');expect(state().filters).toEqual(emptyWorkspace().filters);expect(state().planIds).toEqual(['solo']);
});
it('persists the inactive search and active edits independently over reload',()=>{
 state().answer('region','songpa');state().answer('a.sport','수영');state().mode('family');state().answer('region','bundang');state().answer('b.sport','스케이트');
 let raw='';writeWorkspace({setItem:(_,v)=>raw=v},state());const restored=readWorkspace({getItem:()=>raw});useAppStore.setState(restored);
 expect(state().filters.center).toBe('@bundang');expect(state().filters.b.sport).toBe('스케이트');state().mode('solo');expect(state().filters.center).toBe('@songpa');expect(state().filters.a.sport).toBe('수영');state().mode('family');expect(state().filters.b.sport).toBe('스케이트');
});
it('migrates existing shared choices once without coupling future changes or losing carts',()=>{
 const {searches,...old}=emptyWorkspace();old.filters.center='ilsan';old.filters.a.sport='수영';old.filters.b.sport='스케이트';old.answered=['region'];old.soloPlanIds=['solo'];old.familyPlanIds=['a','b'];
 const restored=readWorkspace({getItem:()=>JSON.stringify({version:1,...old})});expect(restored.searches.family?.filters).toEqual({...old.filters,mode:'family'});expect(restored.searches.family?.filters.a).not.toBe(restored.filters.a);
 useAppStore.setState(restored);state().answer('a.sport','요가');state().mode('family');expect(state().filters.a.sport).toBe('수영');expect(state().soloPlanIds).toEqual(['solo']);expect(state().familyPlanIds).toEqual(['a','b']);
});
it('completed or legacy null progress stays at the final real question and returns to region without clearing',()=>{
 const f=clone(state().filters);f.a.sport='수영';state().apply(f,topics(f));state().review('a.level');expect(currentQuestion(f,topics(f),null)).toBe('a.level');state().next('a.level');expect(state().question).toBe('region');expect(state().filters.a.sport).toBe('수영');
});
