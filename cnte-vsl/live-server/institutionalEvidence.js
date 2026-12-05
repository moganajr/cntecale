import {createHash} from 'node:crypto';
import {permits} from './institutionalAccess.js';
import {courseScopeKey} from './cnteEnrollment.js';
const id=value=>{if(typeof value!=='string'||!value||value.length>128||value.trim()!==value)throw Error('Invalid evidence identifier');return value};
const score=value=>{if(!Number.isFinite(value)||value<0||value>100)throw Error('Invalid competency score');return value};
const canonical=value=>{
 if(value===null||typeof value==='string'||typeof value==='boolean')return value;
 if(typeof value==='number'&&Number.isFinite(value))return value;
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object'&&Object.getPrototypeOf(value)===Object.prototype)return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
 throw Error('Invalid source evidence value');
};
/** Called only with a server-stored institutional attempt, not a pilot record or browser upload.
 * The binding is created by verified CNTE enrollment and assessment integration in a future stage.
 */
export function buildInstitutionalEvidence(attempt,reviewer,now=Date.now()){
 const b=attempt?.institutionalBinding,r=attempt?.review,a=attempt?.assessment;
 if(!b||b.verified!==true||attempt.status!=='reviewed'||r?.decision!=='approved')throw Error('Approved institutional attempt required');
 if(attempt.participantId!==b.studentSubject||r.facultyId!==reviewer?.subject||attempt.lab!==b.lab)throw Error('Institutional evidence identity mismatch');
 const courseId=courseScopeKey({code:b.course_code,academic_year:b.academic_year,term:b.term});
 if(!permits(reviewer,'attempt.review',{tenantId:b.tenantId,courseId},now))throw Error('Authorized CNTE reviewer required');
 const modelScore=score(a?.score),facultyScore=r.rubricScore==null?null:score(r.rubricScore),threshold=r.competencyThreshold??null,met=r.competencyMet??null;
 if(typeof a.passed!=='boolean'||threshold===null&&met!==null||threshold!==null&&(!Number.isInteger(threshold)||threshold<1||threshold>100||facultyScore===null||typeof met!=='boolean'||met!==(facultyScore>=threshold)))throw Error('Invalid competency outcome');
 if(!Number.isSafeInteger(r.at)||r.at<0||r.at>now)throw Error('Invalid approval date');
 const digest=createHash('sha256').update(JSON.stringify(canonical(attempt))).digest('hex');
 return Object.freeze({institutional:true,decision:'approved',attempt_id:id(attempt.id),assessment_id:id(b.assessmentId),submission_id:id(b.submissionId),student_subject:id(b.studentSubject),course_code:id(b.course_code),academic_year:id(b.academic_year),term:b.term,lab:id(b.lab),model_score:modelScore,model_passed:a.passed,faculty_score:facultyScore,competency_threshold:threshold,competency_met:met,reviewed_by_subject:id(reviewer.subject),reviewed_at:new Date(r.at).toISOString(),source_digest:digest});
}
