import {beforeEach,expect,it} from 'vitest';
import {emptyWorkspace,readWorkspace,writeWorkspace} from '../../src/workspace';
import {useAppStore} from '../../src/store';

beforeEach(()=>useAppStore.setState({...emptyWorkspace(),planIds:[]}));
it('advances only the active person and preserves each cursor across tab and mode changes',()=>{
 const s=()=>useAppStore.getState();s().mode('family');s().answer('a.sport','수영');
 expect(s().familyQuestions).toEqual({active:'a',a:'sport',b:'sport'});
 s().familyNext();expect(s().familyQuestions.a).toBe('group');s().selectFamilyPerson('b');s().familyNext();s().familyNext();
 expect(s().familyQuestions).toEqual({active:'b',a:'group',b:'level'});
 s().selectFamilyPerson('a');expect(s().familyQuestions.a).toBe('group');s().familyPrevious();expect(s().familyQuestions.a).toBe('sport');
 s().selectFamilyPerson('b');s().familyNext();expect(s().familyQuestions).toEqual({active:'b',a:'sport',b:'done'});
 s().familyNext();expect(s().familyQuestions.active).toBe('b');s().mode('solo');s().mode('family');expect(s().familyQuestions).toEqual({active:'b',a:'sport',b:'done'});
});
it('shared edits leave both cursors and carts unchanged, and reset clears navigation',()=>{
 const s=()=>useAppStore.getState();useAppStore.setState({familyQuestions:{active:'b',a:'group',b:'level'},soloPlanIds:['solo'],familyPlanIds:['a','b']});
 s().apply({...s().filters,center:'bundang',totalBudget:150000},['center','budget']);
 expect(s()).toMatchObject({familyQuestions:{active:'b',a:'group',b:'level'},soloPlanIds:['solo'],familyPlanIds:['a','b']});
 s().reset();expect(s().familyQuestions).toEqual(emptyWorkspace().familyQuestions);expect(s().soloPlanIds).toEqual(['solo']);
});
it('round-trips independent navigation and migrates old progress without discarding answers',()=>{
 const w=emptyWorkspace();w.filters.mode='family';w.familyQuestions={active:'b',a:'group',b:'done'};w.filters.a.sport='수영';w.soloPlanIds=['solo'];w.familyPlanIds=['a','b'];
 let raw='';writeWorkspace({setItem:(_,v)=>{raw=v;}},w);expect(readWorkspace({getItem:()=>raw})).toEqual(w);
 const {familyQuestions,...legacy}=w;
 const old=readWorkspace({getItem:()=>JSON.stringify({version:1,...legacy,answered:['a.sport','a.group','a.level','b.sport'],question:'b.group'})});
 expect(old.familyQuestions).toEqual({active:'b',a:'done',b:'group'});expect(old.filters).toEqual(w.filters);expect(old.soloPlanIds).toEqual(w.soloPlanIds);expect(old.familyPlanIds).toEqual(w.familyPlanIds);
 const malformed=readWorkspace({getItem:()=>JSON.stringify({version:1,...w,familyQuestions:{active:7,a:'bad',b:null}})});
 expect(malformed.familyQuestions).toEqual({active:'a',a:'sport',b:'sport'});
});
