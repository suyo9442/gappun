import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import type {Course} from '../../src/types';
import {registrationWindow,visitRequired,admissionFee,policyVerified} from '../../src/enrollment';
const sample=JSON.parse(readFileSync('dist/data.json','utf8')).courses[0] as Course;
describe('verified center registration and cost rules',()=>{
 it('uses the previous calendar month including year boundaries and leap February',()=>{
  expect(registrationWindow({...sample,center:'swimming',month:'2027-01'},'new')).toBe('12월 27–31일');
  expect(registrationWindow({...sample,center:'ilsan',month:'2028-03'},'new')).toBe('2월 25–29일');
  expect(registrationWindow({...sample,center:'ilsan'},'returning')).toBe('재등록 날짜는 센터 확인');
 });
 it('handles known visit-only exceptions without classifying every sport as visit-only',()=>{
  expect(visitRequired({...sample,center:'olympic',sport:'농구',name:'어린이 농구'},'new')).toBe(true);
  expect(visitRequired({...sample,center:'swimming',sport:'요가',name:'요가'},'new')).toBe(false);
  expect(visitRequired({...sample,center:'ilsan',name:'복합 패키지'},'new')).toBe(true);
 });
 it('never treats unknown admission fees as zero or silently deducts a discount',()=>{
  expect(admissionFee('new','other')).toBeNull();expect(admissionFee('new','adult')).toBe(10000);expect(admissionFee('new','student')).toBe(5000);expect(admissionFee('returning','adult')).toBe(0);
 });
 it('hides guidance when its source changed, expired or could not be fetched',()=>{
  const at=Date.parse('2026-11-27T00:00:00Z'),status={checkedAt:new Date(at).toISOString(),registration:'verified',discount:'changed'};
  expect(policyVerified(status,'registration',at)).toBe(true);expect(policyVerified(status,'discount',at)).toBe(false);
  expect(policyVerified(status,'registration',at+26*3600000)).toBe(false);expect(policyVerified(undefined,'registration',at)).toBe(false);
 });
});
