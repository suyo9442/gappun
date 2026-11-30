import {describe,it,expect} from 'vitest';
import {emptyWorkspace,readWorkspace,writeWorkspace,WORKSPACE_KEY} from '../../src/workspace';

describe('working choices persistence',()=>{
 it('round-trips filters, mode, question progress and both independent carts',()=>{
  const state=emptyWorkspace();state.filters.mode='family';state.filters.center='@songpa';state.filters.a.sport='수영';state.filters.b.group='child';state.answered=['region','a.sport'];state.question='a.group';state.soloPlanIds=['solo1','solo2'];state.familyPlanIds=['parent','child'];
  const saved=new Map<string,string>();expect(writeWorkspace({setItem:(key,value)=>saved.set(key,value)},state)).toBe(true);
  expect(readWorkspace({getItem:key=>saved.get(key)??null})).toEqual(state);expect([...saved.keys()]).toEqual([WORKSPACE_KEY]);
 });
 it('invalid filters cannot crash matching, while intact drafts survive',()=>{
  const base=emptyWorkspace();const raw={version:1,...base,filters:{...base.filters,a:{...base.filters.a,days:'Monday'}},soloPlanIds:['keep-me']};
  const actual=readWorkspace({getItem:()=>JSON.stringify(raw)});expect(actual.filters).toEqual(base.filters);expect(actual.soloPlanIds).toEqual(['keep-me']);
  expect(readWorkspace({getItem:()=>JSON.stringify({...raw,filters:{...base.filters,center:['all']}})}).filters).toEqual(base.filters);
  expect(readWorkspace({getItem:()=>'{broken'})).toEqual(base);expect(readWorkspace({getItem:()=>JSON.stringify({...raw,version:20})})).toEqual(base);
 });
 it('deduplicates course ids and rejects malformed collections',()=>{
  const raw={version:1,...emptyWorkspace(),soloPlanIds:['a','a','b'],familyPlanIds:[7]};const state=readWorkspace({getItem:()=>JSON.stringify(raw)});expect(state.soloPlanIds).toEqual(['a','b']);expect(state.familyPlanIds).toEqual([]);
 });
 it('unavailable storage does not discard the in-memory working state',()=>{
  const state=emptyWorkspace();state.soloPlanIds=['keep'];expect(writeWorkspace({setItem:()=>{throw new Error('Quota exceeded');}},state)).toBe(false);expect(state.soloPlanIds).toEqual(['keep']);expect(readWorkspace({getItem:()=>{throw new Error('Blocked');}})).toEqual(emptyWorkspace());
 });
});

 it('migrates guide-only selections without losing other conditions or either cart',()=>{
  const w=emptyWorkspace();w.filters.center='tennis';w.filters.a.sport='테니스';w.filters.a.group='adult';w.filters.b.sport='축구';w.filters.b.budget=70000;w.soloPlanIds=['solo'];w.familyPlanIds=['parent','child'];
  const actual=readWorkspace({getItem:()=>JSON.stringify({version:1,...w})});
  expect(actual.filters.center).toBe('@songpa');expect(actual.filters.a).toMatchObject({sport:'all',group:'adult'});expect(actual.filters.b).toMatchObject({sport:'all',budget:70000});expect(actual.soloPlanIds).toEqual(w.soloPlanIds);expect(actual.familyPlanIds).toEqual(w.familyPlanIds);
 });
