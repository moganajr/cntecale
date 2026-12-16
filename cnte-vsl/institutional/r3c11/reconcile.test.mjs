import assert from 'node:assert/strict';
import {reconcile} from './reconcile.mjs';
const now=Date.parse('2026-12-16T12:00:00Z'),issuer='https://synthetic-idp.invalid',audience='synthetic-vsl-r3c11';
const context={synthetic:true,officialRecords:false,tenant:'synthetic-ciu',issuer,audience,checkedAt:now};
const names=Array.from({length:30},(_,i)=>'synthetic-student-'+i);
const directory=names.map((learner,i)=>({issuer,subject:'uid-'+i,learner,status:'active',checkedAt:now,email:'shared@vsl.invalid'}));
const enrollment=names.map((learner,i)=>({learner,cohort:i<15?'synthetic-chem-a':'synthetic-phys-a',course:i<15?'synthetic-chemistry':'synthetic-physics',term:'2026-T3',reviewer:i<15?'synthetic-lecturer-a':'synthetic-lecturer-b',tenant:context.tenant,status:'active',checkedAt:now}));
const records=enrollment.map((e,i)=>({id:'12345678-1234-1234-1234-'+String(i).padStart(12,'0'),cohort:e.cohort,student:e.learner,reviewer:e.reviewer,score:60+i,rubric:[70,85,100][i%3],at:now-1000,sourceHash:'a'.repeat(64)}));
const fixture={context,directory,enrollment,projection:{synthetic:true,officialRecords:false,source:'synthetic-r3c11-pilot',snapshotHash:'b'.repeat(64),generation:42,createdAt:now,records},corrections:[]};
let tests=0;const run=f=>{f();tests++},copy=()=>structuredClone(fixture);
run(()=>{const r=reconcile(fixture,now);assert.equal(r.candidates.length,30);assert.equal(r.rejected.length,0);assert.equal(r.readOnly,true);assert.equal(r.officialRecords,false);assert.equal(r.requiresRegistrarQAApproval,true);assert.equal(new Set(r.candidates.map(c=>c.id)).size,30);assert.equal(new Set(r.candidates.map(c=>c.score)).size,30);assert.equal(new Set(r.candidates.map(c=>c.rubric)).size,3)});
run(()=>{const before=JSON.stringify(fixture);reconcile(fixture,now);assert.equal(JSON.stringify(fixture),before)});
run(()=>{const f=copy();f.directory.reverse();f.enrollment.reverse();f.projection.records.reverse();assert.equal(reconcile(f,now).checksum,reconcile(fixture,now).checksum)});
run(()=>{const f=copy();f.directory[0].status='revoked';f.enrollment[1].status='revoked';f.projection.records[2].reviewer='synthetic-lecturer-b';f.corrections=[{id:records[3].id,state:'pending'}];const r=reconcile(f,now);assert.equal(r.candidates.length,26);assert.deepEqual(r.rejected.map(x=>x.reason),['unmapped-or-revoked-identity','missing-or-revoked-enrollment','reviewer-mismatch','pending-correction'])});
run(()=>{const f=copy();f.directory.shift();assert.equal(reconcile(f,now).rejected[0].reason,'unmapped-or-revoked-identity')});
run(()=>{const f=copy();f.enrollment.shift();assert.equal(reconcile(f,now).rejected[0].reason,'missing-or-revoked-enrollment')});
for(const mutate of [
 f=>f.context.officialRecords=true,f=>f.context.synthetic=false,f=>f.context.tenant='real',f=>f.context.issuer='https://wrong.invalid',f=>f.context.audience='wrong',f=>f.context.checkedAt=now-900001,f=>f.context.checkedAt=now+1,
 f=>f.directory[0].issuer='https://wrong.invalid',f=>f.directory[0].checkedAt=now-900001,f=>f.directory.push({...f.directory[0],learner:names[1]}),f=>f.directory.push({...f.directory[0],subject:'new-sub'}),
 f=>f.enrollment[0].tenant='other',f=>f.enrollment[0].term='2026-T4',f=>f.enrollment[0].checkedAt=now-900001,f=>f.enrollment.push({...f.enrollment[0],course:'synthetic-other'}),
 f=>f.projection.officialRecords=true,f=>f.projection.source='real-prod',f=>f.projection.snapshotHash='bad',f=>f.projection.createdAt=now+1,f=>f.projection.records.push({...f.projection.records[0]}),f=>f.projection.records[0].score=101,f=>f.projection.records[0].rubric=null,f=>f.projection.records[0].sourceHash='bad',f=>f.projection.records[0].student='real-student',f=>f.projection.records[0].at=now+1,f=>f.corrections.push({id:'bad',state:'pending'})
])run(()=>{const f=copy();mutate(f);assert.throws(()=>reconcile(f,now))});
console.log('R3C11 mock-only CALE reconciliation: '+tests+' cases PASS; 30 synthetic evidence fixtures, 4 simultaneous rejection types checked');
