import {permits} from './institutionalAccess.js';
/** Read-only CNTE registration adapter. No registration, fee, or academic record writes. */
const text=(v,max=80)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
export function courseCodeKey(code){return text(code,40)?code.toUpperCase().replace(/\s+/g,''):null}
export function courseScopeKey(scope){
 const code=courseCodeKey(scope?.code),year=scope?.academic_year,term=scope?.term;
 if(!code||!text(year,20)||year!==year.trim()||!['T1','T2','T3'].includes(term))throw Error('CNTE course, academic year and term required');
 const key=JSON.stringify([code,year,term]);if(key.length>128)throw Error('CNTE course scope too long');return key;
}
export function approvedCourseReferences(response){
 if(!response||!Array.isArray(response.courses)||response.courses.length>1000||response.total!==response.courses.length)throw Error('Complete approved course response required');
 const refs=new Map();
 for(const item of response.courses){
  if(item?.status!==undefined&&item.status!=='approved')throw Error('Non-approved enrollment in approved response');const key=courseScopeKey(item);
  if(refs.has(key))throw Error('Duplicate approved course reference');
  refs.set(key,Object.freeze({code:item.code,academic_year:item.academic_year,term:item.term,courseId:key}));
 }
 return Object.freeze([...refs.values()]);
}
/** All callbacks must use authoritative CNTE reads for the verified subject.
 * Never accept student enrollment or faculty decisions from a browser.
 * An unavailable or ambiguous source denies access; no stale authorization fallback.
 */
export function createCnteEnrollmentAccess({loadApprovedCourses,loadTeachingDecision,clock=Date.now}={}){
 if(typeof loadApprovedCourses!=='function'||typeof loadTeachingDecision!=='function')throw Error('CNTE student registration and teaching authority required');
 return Object.freeze({
  async studentAccess(principal,action,scope){
   try{
    const courseId=courseScopeKey(scope),resource={tenantId:scope.tenantId,courseId,studentSubject:scope.studentSubject};
    if(!permits(principal,action,resource,clock())||!['classroom.join','attempt.start','attempt.action','attempt.submit','attempt.read-own','record.read-own'].includes(action))return false;
    const result=await loadApprovedCourses({subject:principal.subject,tenantId:principal.tenantId,academic_year:scope.academic_year,term:scope.term});
    if(result?.subject!==principal.subject||result.academic_year!==scope.academic_year||result.term!==scope.term)return false;
    const refs=approvedCourseReferences(result);if(refs.some(r=>r.academic_year!==scope.academic_year||r.term!==scope.term))return false;
    return refs.some(r=>r.courseId===courseId)&&permits(principal,action,resource,clock());
   }catch{return false}
  },
  async lecturerAccess(principal,action,scope){
   try{
    const courseId=courseScopeKey(scope),resource={tenantId:scope.tenantId,courseId};
    if(!permits(principal,action,resource,clock())||!['classroom.create','classroom.manage','attempt.review','attempt.read-course','record.read-course'].includes(action))return false;
    const decision=await loadTeachingDecision({subject:principal.subject,tenantId:principal.tenantId,code:scope.code,academic_year:scope.academic_year,term:scope.term});
    return decision?.authorized===true&&decision.subject===principal.subject&&decision.tenantId===principal.tenantId&&courseScopeKey(decision)===courseId&&permits(principal,action,resource,clock());
   }catch{return false}
  }
 });
}

export const CNTE_TRIMESTERS=Object.freeze({T1:'Trimester 1',T2:'Trimester 2',T3:'Trimester 3'});
/** Bind the minimal upstream eligibility responses to a trusted institution.
 * readStudent/readLecturer must be implemented by an authenticated server-side
 * CNTE connector; the configured tenant is never taken from the response or browser.
 */
export function bindCnteEligibilityReads({tenantId,readStudent,readLecturer}={}){
 if(!text(tenantId,128)||typeof readStudent!=='function'||typeof readLecturer!=='function')throw Error('Trusted CNTE eligibility connector required');
 const bound=scope=>{if(scope?.tenantId!==tenantId||!text(scope.subject,128)||!text(scope.academic_year,20)||!Object.hasOwn(CNTE_TRIMESTERS,scope.term))throw Error('Invalid CNTE eligibility context');};
 return Object.freeze({
  async loadApprovedCourses(scope){bound(scope);const result=await readStudent({subject:scope.subject,academic_year:scope.academic_year,term:scope.term});if(result?.subject!==scope.subject||result.academic_year!==scope.academic_year||result.term!==scope.term)throw Error('CNTE student response mismatch');return result;},
  async loadTeachingDecision(scope){bound(scope);const key=courseScopeKey(scope),result=await readLecturer({subject:scope.subject,code:scope.code,academic_year:scope.academic_year,term:scope.term});if(result?.subject!==scope.subject||courseScopeKey(result)!==key||typeof result.authorized!=='boolean')throw Error('CNTE lecturer response mismatch');return {subject:result.subject,code:result.code,academic_year:result.academic_year,term:result.term,authorized:result.authorized,tenantId};}
 });
}
