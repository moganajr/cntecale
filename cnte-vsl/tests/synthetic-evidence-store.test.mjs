import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {generateKeyPairSync,randomBytes,sign} from 'node:crypto';
import {createSyntheticLabGateway} from '../live-server/syntheticLabGateway.js';
import {openSyntheticEvidenceStore,restoreSyntheticEvidence} from '../live-server/syntheticEvidenceStore.js';
import {PILOT_ISSUER,PILOT_AUDIENCE,PILOT_TENANT} from '../live-server/syntheticPilotAuthority.js';
const retained=process.env.VSL_EVIDENCE_TEST_ROOT||null;
const root=retained??fs.mkdtempSync(path.join(os.tmpdir(),'vsl-r3c5-'));
if(retained&&(!path.isAbsolute(root)||fs.realpathSync(root)!==root||fs.readdirSync(root).length||(fs.statSync(root).mode&0o077)))throw Error('Retained evidence root must be new, empty and private');
const dir=n=>fs.mkdtempSync(path.join(root,n+'-')),primary=dir('primary'),backup=dir('backup'),restored=dir('restored');
const key=randomBytes(32),{publicKey,privateKey}=generateKeyPairSync('ed25519');
if(retained){const keys=dir('operator-key');fs.writeFileSync(path.join(keys,'evidence-hmac.key'),key,{mode:0o600,flag:'wx'});}
let now=Date.now(),checks=0,app,store;
const eq=(a,b)=>{assert.equal(a,b);checks++},ok=(a)=>{assert.ok(a);checks++},throws=(f)=>{assert.throws(f);checks++};
const student='synthetic-student-a',teacher='synthetic-lecturer-a',peer='synthetic-student-b',qa='synthetic-qa',admin='synthetic-admin',head='synthetic-head';
const chem='/api/pilot/labs/synthetic-chemistry/exam',physics='/api/pilot/labs/synthetic-physics/exam',quality='/api/pilot/quality/institution';
const file='vsl-synthetic-evidence.json';
function mint(sub){const payload=Buffer.from(JSON.stringify({sub,iss:PILOT_ISSUER,aud:PILOT_AUDIENCE,tenant:PILOT_TENANT,iat:now,exp:now+60000})).toString('base64url');return payload+'.'+sign(null,Buffer.from(payload,'ascii'),privateKey).toString('base64url');}
async function start(directory,initialize=false,wrap=x=>x){store=openSyntheticEvidenceStore({directory,key,initialize,clock:()=>now});app=createSyntheticLabGateway({publicKey,clock:()=>now,persistence:wrap(store)});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));}
async function stop(){if(app){await new Promise(r=>app.server.close(r));await app.drain();app=null;}}
async function request(route,actor,status,body){const response=await fetch('http://127.0.0.1:'+app.server.address().port+route,{method:body===undefined?'GET':'POST',headers:{...(actor?{authorization:'Bearer '+mint(actor)}:{}),...(body!==undefined?{'content-type':'application/json'}:{})},body:body===undefined?undefined:JSON.stringify(body)});const data=await response.json();eq(response.status,status);eq(data.synthetic,true);eq(data.officialRecords,false);return data;}
try{
 throws(()=>openSyntheticEvidenceStore({directory:primary,key}));
 await start(primary,true);
 throws(()=>openSyntheticEvidenceStore({directory:primary,key}));
 await request(chem,teacher,201,{mode:'examination',durationMinutes:15,attemptLimit:1});
 await request(chem+'/start',student,201,{});
 for(const actionId of ['ppe','calibrate:50','container','tare','weigh:NaCl:0.584','dissolve','transfer','deliver:20','deliver:20','deliver:20','deliver:20','meniscus:100:true','fill','mix','record'])await request(chem+'/action',student,200,{actionId});
 const submitted=await request(chem+'/submit',student,200,{});
 eq(submitted.attempt.status,'submitted');ok(!Object.hasOwn(submitted.attempt,'assessment'));
 eq((await request(chem+'/report',student,200)).records.length,0);
 const attempt=(await request(chem,teacher,200)).learners[0].attempts[0];
 eq(attempt.assessment.score,100);
 await request(chem+'/review',peer,403,{studentId:student,attemptId:attempt.id,decision:'approved'});
 await request(chem+'/review',teacher,200,{studentId:student,attemptId:attempt.id,decision:'approved',comment:'Synthetic durable approval',criteria:{accuracy:100,procedure:100,equipment:100,safety:100,records:100}});
 const original=(await request(chem+'/report',student,200)).records[0];eq(original.attemptId,attempt.id);eq(original.review.decision,'approved');
 const stats=await request(quality,qa,200);eq(stats.counts.approved,1);ok(!JSON.stringify(stats).includes(student));
 await request(chem+'/report',peer,403);await request(chem+'/report',qa,403);await request('/api/pilot/audit',head,403);
 await app.auditSession(student,'session.login',200);await app.auditSession(student,'session.logout',200);await app.revokeSubject(peer);await request(physics,peer,401);
 const audit=await request('/api/pilot/audit',admin,200);ok(audit.events.some(e=>e.operation==='attempt.review'&&e.subject===teacher&&e.status===200));ok(audit.events.some(e=>e.operation==='identity.revoke'));ok(audit.events.some(e=>e.operation==='session.login'&&e.subject===student));ok(audit.events.some(e=>e.operation==='session.logout'&&e.subject===student));ok(!JSON.stringify(audit).includes('Synthetic durable approval'));ok(!JSON.stringify(audit).includes(mint(student)));
 const backupMeta=await app.backup(backup);ok(backupMeta.generation>0);ok(/^[a-f0-9]{64}$/.test(backupMeta.sha256));await assert.rejects(app.backup(backup));checks++;
 await stop();
 throws(()=>openSyntheticEvidenceStore({directory:primary,key:randomBytes(32)}));
 await start(primary);const post=(await request(chem+'/report',student,200)).records[0];eq(JSON.stringify(post),JSON.stringify(original));
 eq((await request(quality,qa,200)).counts.approved,1);await request(physics,peer,401);
 const after=await request('/api/pilot/audit',admin,200);ok(after.events.length>audit.events.length);eq(after.events[0].hash,audit.events[0].hash);
 await stop();
 const restoreMeta=restoreSyntheticEvidence({backupDirectory:backup,destination:restored,key});eq(restoreMeta.sha256,backupMeta.sha256);eq(restoreMeta.auditHead,backupMeta.auditHead);throws(()=>restoreSyntheticEvidence({backupDirectory:backup,destination:restored,key}));
 await start(restored);eq(JSON.stringify((await request(chem+'/report',student,200)).records[0]),JSON.stringify(original));await request(physics,peer,401);await stop();
 const corrupt=dir('corrupt');fs.copyFileSync(path.join(backup,file),path.join(corrupt,file));const blob=JSON.parse(fs.readFileSync(path.join(corrupt,file),'utf8'));blob.payload=blob.payload.replace('Synthetic durable approval','Tampered evidence');fs.writeFileSync(path.join(corrupt,file),JSON.stringify(blob),{mode:0o600});throws(()=>openSyntheticEvidenceStore({directory:corrupt,key}));throws(()=>restoreSyntheticEvidence({backupDirectory:corrupt,destination:dir('bad-restore'),key}));
 // Inject commit failure before durable write. No successful result and no later mutation.
 const failure=dir('failure');await start(failure,true,s=>({...s,commit(){throw Error('Injected write failure')}}));await request(chem,teacher,503,{mode:'examination',durationMinutes:15,attemptLimit:1});await request(chem,teacher,503);await stop();
 await start(failure);eq((await request(chem,teacher,200)).configured,false);await stop();
 console.log('R3C5 PASS '+checks+' assertions: actual assessment, approved portfolio, QA, atomic evidence/audit, restart, backup/restore, revocation, tamper and write failure');
}finally{await stop();if(!retained)fs.rmSync(root,{recursive:true,force:true});key.fill(0);}
