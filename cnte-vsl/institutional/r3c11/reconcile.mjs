import {createHash} from 'node:crypto';
const synthetic = v => typeof v==='string' && /^synthetic-[a-z0-9-]{1,100}$/.test(v);
const opaque = v => typeof v==='string' && /^[a-z0-9._:-]{1,160}$/i.test(v);
const uuid = v => typeof v==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const hash = v => typeof v==='string' && /^[a-f0-9]{64}$/.test(v);
const score = v => Number.isFinite(v) && v>=0 && v<=100;
const issuer = 'https://synthetic-idp.invalid';
const audience = 'synthetic-vsl-r3c11';
const maxAge = 15*60*1000;
const validTime = (v,now)=>Number.isSafeInteger(v)&&v<=now&&v>=now-maxAge;
const key=(...items)=>JSON.stringify(items);
function unique(rows,fn){const result=new Map();for(const row of rows){const k=fn(row);if(result.has(k))throw Error('Ambiguous fixture key');result.set(k,row)}return result}
// Input boundary: this module does not verify OIDC tokens or source HMACs.
// It accepts only synthetic, previously authenticated projection and mock enrollment
// data. Never connect it directly to an untrusted client or official gradebook.
export function reconcile({context, directory, enrollment, projection, corrections=[]},now=Date.now()){
 if(!context||context.synthetic!==true||context.officialRecords!==false||context.tenant!=='synthetic-ciu'||context.issuer!==issuer||context.audience!==audience||!validTime(context.checkedAt,now))throw Error('Invalid synthetic provider context');
 if(!projection||projection.synthetic!==true||projection.officialRecords!==false||projection.source!=='synthetic-r3c11-pilot'||!hash(projection.snapshotHash)||!Number.isSafeInteger(projection.generation)||projection.generation<0||!projection.createdAt||projection.createdAt>now||!Array.isArray(projection.records))throw Error('Invalid synthetic projection');
 if(!Array.isArray(directory)||!Array.isArray(enrollment)||!Array.isArray(corrections)||directory.length>500||enrollment.length>500||projection.records.length>500||corrections.length>500)throw Error('Invalid fixture size');
 for(const row of directory)if(row.issuer!==issuer||!opaque(row.subject)||!synthetic(row.learner)||!['active','revoked'].includes(row.status)||!validTime(row.checkedAt,now))throw Error('Invalid directory fixture');
 const mapped=unique(directory,r=>key(r.issuer,r.subject));
 const byLearner=unique([...mapped.values()],r=>r.learner);
 for(const row of enrollment)if(!synthetic(row.learner)||!synthetic(row.cohort)||!synthetic(row.course)||!/^20[0-9]{2}-T[123]$/.test(row.term)||!synthetic(row.reviewer)||row.tenant!==context.tenant||!['active','revoked'].includes(row.status)||!validTime(row.checkedAt,now))throw Error('Invalid enrollment fixture');
 const enrolled=unique(enrollment,r=>key(r.learner,r.cohort));
 const pending=new Set();for(const c of corrections){if(!uuid(c.id)||!['pending','closed-no-change'].includes(c.state))throw Error('Invalid correction fixture');if(c.state==='pending')pending.add(c.id)}
 const evidence=unique(projection.records,r=>r.id), candidates=[],rejected=[];
 for(const r of evidence.values()){
  if(!uuid(r.id)||!synthetic(r.student)||!synthetic(r.cohort)||!synthetic(r.reviewer)||!hash(r.sourceHash)||!score(r.score)||!score(r.rubric)||!Number.isSafeInteger(r.at)||r.at<=0||r.at>now)throw Error('Invalid approved projection record');
  const id=byLearner.get(r.student), e=enrolled.get(key(r.student,r.cohort));
  const reason=pending.has(r.id)?'pending-correction':id?.status!=='active'?'unmapped-or-revoked-identity':e?.status!=='active'?'missing-or-revoked-enrollment':e.reviewer!==r.reviewer?'reviewer-mismatch':null;
  if(reason){rejected.push({id:r.id,reason});continue}
  candidates.push({id:r.id,learner:r.student,cohort:r.cohort,course:e.course,term:e.term,score:r.score,rubric:r.rubric,reviewer:r.reviewer,approvedAt:r.at,sourceHash:r.sourceHash});
 }
 candidates.sort((a,b)=>a.id.localeCompare(b.id));rejected.sort((a,b)=>a.id.localeCompare(b.id));
 const checksum=createHash('sha256').update(JSON.stringify({generation:projection.generation,snapshotHash:projection.snapshotHash,candidates,rejected})).digest('hex');
 return {schema:'cnte-vsl-cale-reconciliation/mock-v1',synthetic:true,officialRecords:false,readOnly:true,requiresRegistrarQAApproval:true,sourceGeneration:projection.generation,sourceSnapshotHash:projection.snapshotHash,candidates,rejected,checksum};
}
