import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {accessMode,normalizeVerifiedPrincipal,permits,createInstitutionalResolver} from '../live-server/institutionalAccess.js';
const now=100000,resource={tenantId:'ciu',departmentId:'science',courseId:'chem-101',studentSubject:'stu'};
const principal=(subject,role,departmentIds=[],courseIds=[])=>normalizeVerifiedPrincipal({subject,tenantId:'ciu',issuer:'test-authority',expiresAt:now+1000,grants:[{role,departmentIds,courseIds}]},now);
const student=principal('stu','student',[],['chem-101']),lecturer=principal('lec','lecturer',[],['chem-101']),head=principal('head','department-head',['science']),qa=principal('qa','quality-assurance'),admin=principal('admin','administrator');
assert.equal(accessMode({}).mode,'pilot');assert.throws(()=>accessMode({VSL_ACCESS_MODE:'institutional'}),/not enabled/);assert.throws(()=>accessMode({VSL_ACCESS_MODE:'unknown'}),/Unsupported/);
assert.ok(permits(student,'attempt.start',resource,now));assert.ok(permits(student,'record.read-own',resource,now));assert.ok(!permits(student,'attempt.review',resource,now));assert.ok(!permits(student,'record.read-own',{...resource,studentSubject:'other'},now));
assert.ok(permits(lecturer,'attempt.review',resource,now));assert.ok(!permits(lecturer,'attempt.review',{...resource,courseId:'unassigned'},now));
assert.ok(permits(head,'quality.read-department',resource,now));assert.ok(!permits(head,'quality.read-department',{...resource,departmentId:'other'},now));
assert.ok(permits(qa,'quality.read-institution',resource,now));assert.ok(!permits(qa,'record.read-course',resource,now));assert.ok(permits(admin,'access.manage',resource,now));assert.ok(!permits(admin,'attempt.review',resource,now));
for(const p of [student,lecturer,head,qa,admin]){assert.ok(!permits(p,'access.manage',{...resource,tenantId:'other'},now));assert.ok(!permits(p,'attempt.start',resource,now+1000));}
assert.ok(!permits({...student},'attempt.start',resource,now));assert.throws(()=>normalizeVerifiedPrincipal({subject:'stu'},now),/Invalid/);
const resolver=createInstitutionalResolver({issuer:'test-authority',tenantId:'ciu',clock:()=>now,verifyIdentity:async credential=>credential==='verified-fixture'?{issuer:'test-authority',tenantId:'ciu',subject:'stu',expiresAt:now+500}:null,loadGrants:async()=>[{role:'student',departmentIds:[],courseIds:['chem-101']}]});
assert.equal(await resolver('unverified-fixture'),null);assert.ok(permits(await resolver('verified-fixture'),'attempt.start',resource,now));
const root=fileURLToPath(new URL('..',import.meta.url)),blocked=spawnSync(process.execPath,['live-server/server.js'],{cwd:root,env:{...process.env,VSL_ACCESS_MODE:'institutional',HOST:'127.0.0.1'},encoding:'utf8',timeout:5000});assert.notEqual(blocked.status,0);assert.match(blocked.stderr,/Institutional access is not enabled/);
console.log('Institutional access foundation passed: provider boundary, least-privilege role scope, expiry, tenant isolation and institutional startup hold.');
