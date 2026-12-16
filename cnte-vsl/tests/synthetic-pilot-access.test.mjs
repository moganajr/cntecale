import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createSyntheticPilotServer} from '../live-server/syntheticPilotServer.js';
import {createSyntheticPilotReadModel,createSyntheticPilotResolver,PILOT_AUDIENCE,PILOT_ISSUER,PILOT_TENANT,MAX_TOKEN_AGE_MS} from '../live-server/syntheticPilotAuthority.js';
import {accessMode,permits} from '../live-server/institutionalAccess.js';
const {publicKey,privateKey}=generateKeyPairSync('ed25519');
const other=generateKeyPairSync('ed25519');
let now=Date.now();
const clock=()=>now;
const mint=(sub,extra={},key=privateKey)=>{
 const claims={sub,iss:PILOT_ISSUER,aud:PILOT_AUDIENCE,tenant:PILOT_TENANT,iat:now,exp:now+60000,...extra};
 const payload=Buffer.from(JSON.stringify(claims)).toString('base64url');
 return payload+'.'+sign(null,Buffer.from(payload,'ascii'),key).toString('base64url');
};
let checks=0;
const check=(condition,description)=>{assert.ok(condition,description);checks++;};
const resolver=createSyntheticPilotResolver({publicKey,clock});
const student=mint('synthetic-student-a'),peer=mint('synthetic-student-b'),faculty=mint('synthetic-lecturer-a'),head=mint('synthetic-head'),qa=mint('synthetic-qa'),admin=mint('synthetic-admin');
for(const [token,role] of [[student,'student'],[peer,'student'],[faculty,'lecturer'],[head,'department-head'],[qa,'quality-assurance'],[admin,'administrator']]){
 const p=await resolver(token);check(p?.grants[0].role===role,'Signed role resolved from server registry');
}
for(const token of [null,'pilot-room-token','bad.token',mint('unregistered-user'),mint('synthetic-student-a',{role:'administrator'}),mint('synthetic-student-a',{tenant:'ciu'}),mint('synthetic-student-a',{aud:'different'}),mint('synthetic-student-a',{iss:'different'}),mint('synthetic-student-a',{exp:now}),mint('synthetic-student-a',{iat:now+1}),mint('synthetic-student-a',{exp:now+MAX_TOKEN_AGE_MS+1}),mint('synthetic-student-a',{},other.privateKey),student.split('.')[0]+'.'+other.publicKey.export({format:'der',type:'spki'}).toString('base64url')]){
 check(await resolver(token)===null,'Reject invalid or forged credential');
}
const p=await resolver(student);
check(!permits(p,'record.read-own',{tenantId:'another-tenant',studentSubject:p.subject,courseId:'synthetic-chemistry'},now),'Cross-tenant denied');
check(createSyntheticPilotReadModel({clock})({...p},'/api/pilot/identity').status===401,'Read model rejects cloned principal');
check(!permits({...p},'record.read-own',{tenantId:PILOT_TENANT,studentSubject:p.subject,courseId:'synthetic-chemistry'},now),'Forged principal denied');
check(accessMode({}).officialRecords===false,'Official records disabled');
assert.throws(()=>accessMode({VSL_ACCESS_MODE:'institutional'}),/not enabled/);checks++;
assert.throws(()=>createSyntheticPilotResolver({}),/key required/);checks++;
const blocked=spawnSync(process.execPath,[fileURLToPath(new URL('../live-server/syntheticPilotServer.js',import.meta.url))],{env:{PATH:process.env.PATH},encoding:'utf8',timeout:5000});
check(blocked.status!==0&&blocked.stderr.includes('Explicit synthetic pilot mode'),'Fails closed on absent explicit config');
const server=createSyntheticPilotServer({publicKey,clock});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const base='http://127.0.0.1:'+server.address().port;
async function req(path,token,status,method='GET'){
 const r=await fetch(base+path,{method,headers:token?{Authorization:'Bearer '+token}:{}});
 check(r.status===status,method+' '+path+' expected '+status+' got '+r.status);
 check(r.headers.get('cache-control')==='no-store','Responses cannot be cached');
 return r.json();
}
try{
 await req('/api/pilot/identity',null,401);
 const identity=await req('/api/pilot/identity',qa,200);check(identity.synthetic&&identity.officialRecords===false&&identity.roles[0]==='quality-assurance','QA identity test-only');
 const own=await req('/api/pilot/evidence/own',student,200);check(own.records.length===1&&own.records[0].studentSubject==='synthetic-student-a'&&own.records[0].score===100,'Student own approved only');
 const peerOwn=await req('/api/pilot/evidence/own',peer,200);check(peerOwn.records.length===1&&peerOwn.records[0].studentSubject==='synthetic-student-b','Independent peer evidence');
 await req('/api/pilot/evidence/course/synthetic-chemistry',student,403);
 await req('/api/pilot/quality/institution',student,403);
 const course=await req('/api/pilot/evidence/course/synthetic-chemistry',faculty,200);check(course.records.length===1&&course.records[0].score===100,'Faculty assigned course approved only');
 await req('/api/pilot/evidence/course/synthetic-physics',faculty,403);
 await req('/api/pilot/evidence/own',faculty,403);
 await req('/api/pilot/quality/institution',faculty,403);
 const dep=await req('/api/pilot/quality/department/synthetic-chemistry-department',head,200);check(dep.counts.total===2&&dep.counts.approved===1&&!Object.hasOwn(dep,'records'),'Department head aggregate only');
 await req('/api/pilot/quality/department/synthetic-physics-department',head,403);
 await req('/api/pilot/quality/institution',head,403);
 const all=await req('/api/pilot/quality/institution',qa,200);check(all.counts.total===3&&all.counts.approved===2&&all.counts.submitted===1&&!JSON.stringify(all).includes('student-a'),'QA aggregate without individual identifiers');
 await req('/api/pilot/quality/department/synthetic-physics-department',qa,200);
 await req('/api/pilot/evidence/course/synthetic-chemistry',qa,403);
 await req('/api/pilot/evidence/own',qa,403);
 await req('/api/pilot/access',qa,403);
 const ac=await req('/api/pilot/access',admin,200);check(ac.grantManagement===false&&ac.officialIntegration===false,'Admin metadata only');
 await req('/api/pilot/evidence/course/synthetic-chemistry',admin,403);
 await req('/api/pilot/quality/institution',admin,403);
 await req('/api/pilot/access',admin,405,'POST');
 await req('/api/pilot/evidence/own?studentSubject=synthetic-student-b',student,400);
 await req('/api/rooms',faculty,404);
 now+=60001;
 await req('/api/pilot/identity',qa,401);
 check(await resolver(student)===null,'Expired identity rejected');
 console.log('R3C3 PASS '+checks+' checks: signed synthetic identities, scope, QA privacy, fail-closed, no official records');
}finally{
 await new Promise(resolve=>server.close(resolve));
}
