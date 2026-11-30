import {describe,expect,it} from 'vitest';
import {newerGuidance} from '../../src/guidance';
const state=(checkedAt:string)=>({sources:{},tennis:{status:'verified',checkedAt,rows:[]}});
describe('안내 자료 선택',()=>{
 it('더 최근에 확인한 자료를 쓴다',()=>{
  const old=state('2026-11-30T01:00:00Z'),fresh=state('2026-11-30T01:15:00Z');
  expect(newerGuidance([old,fresh])).toBe(fresh);
  expect(newerGuidance([fresh,old])).toBe(fresh);
 });
 it('확인 시각을 읽을 수 없는 자료보다 읽을 수 있는 자료를 먼저 쓴다',()=>{
  const broken=state('이상한 값'),valid=state('2026-11-30T01:00:00Z');
  expect(newerGuidance([broken,valid])).toBe(valid);
 });
});
