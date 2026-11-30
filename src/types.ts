export type Group='all'|'adult'|'teen'|'child'|'preschool';
export type Level='intro'|'beginner'|'experienced'|'unknown'|'self'|'group';
export interface Course {
 id:string;center:string;centerName:string;month:string;sport:string;name:string;
 start:string;end:string;days:string;startMin:number;endMin:number;lessonDays:number[];optionalDays:number[];
 price:number;level:Level;levelReason:string;groups:Exclude<Group,'all'>[];birthRange:[number,number]|null;
 gender:'female'|'male'|'any';targetRaw:string;warnings:string[];datasetId:string;
 curriculumVerified?:boolean;apiMatched?:boolean;apiRowId?:string|null;apiCourseId?:string|null;apiEffectivePeriod?:string[]|null;
 observedAt:string;sourceUrl:string;enrollmentUrl:string;curriculumUrl:string;
}
export interface Source {url:string;observedAt:string;month?:string;rows?:number;center?:string;}
export interface Catalog {schemaVersion:number;snapshotId:string;generatedAt:string;freshnessHours:number;courses:Course[];liveSources:Source[];sources:{id:string;name:string;version?:string;url:string;rows:number}[];coverage:{apiRows:number;liveRows:number;matchedRows:number;unmatchedLiveRows:number};}
export interface Profile {sport:string;group:Group;level:'all'|'intro'|'experienced';gender:'all'|'female'|'male';birthYear:number|null;days:number[];after:number;before:number;budget:number|null;}
export interface Filters {mode:'solo'|'family';center:string;a:Profile;b:Profile;sameDays:boolean;maxWait:number|null;totalBudget:number|null;}
export interface Pair {id:string;a:Course;b:Course;common:number[];extraA:number[];extraB:number[];overlap:number;waitA:number;waitB:number;price:number;}
export type Person='a'|'b';
export type PersonQuestionStep='sport'|'group'|'level'|'done';
export interface FamilyQuestionProgress {active:Person;a:PersonQuestionStep;b:PersonQuestionStep;}
export type Topic='region'|'a.sport'|'a.group'|'a.level'|'b.sport'|'b.group'|'b.level'|'schedule'|'center'|'budget'|'family';
export type Section='person'|'sport'|'people'|'level'|'schedule'|'center'|'budget'|'family';
export interface SavedPlan {people?:[string,string];mode?:'solo'|'family';ids:string[];date:string;names:string[];center:string;month:string;snapshotCourses?:Course[];snapshotCapturedAt?:string;snapshotOrigin?:'saved'|'upgrade';}
