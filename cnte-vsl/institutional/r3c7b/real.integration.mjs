import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {Pool} from 'pg';
import * as oidc from 'openid-client';
import {openSyntheticEvidenceStore} from './candidate/live-server/syntheticEvidenceStore.js';
import {connectSyntheticOidc,createSyntheticBrowserApp} from './candidate/live-server/syntheticBrowserApp.js';
import {createInstitutionalAdapter} from './institutional/r3c7/adapter.mjs';
const {passwords,client,mappings}=JSON.parse(fs.readFileSync('/test/creds-new.json'));
const issuer='http://127.0.0.1:15556/dex',clientId='vsl-r3c7b-test',origin='https://127.0.0.1:18083';
const phase=process.argv[2];assert.ok(['examine','verify'].includes(phase));
const root='/test/evidence-'+phase;
fs.mkdirSync(root,{mode:0o700});
const dir=fs.mkdtempSync(path.join(root,'primary-')),backup=fs.mkdtempSync(path.join(root,'backup-')),keys=fs.mkdtempSync(path.join(root,'operator-key-')),key=randomBytes(32);
fs.writeFileSync(path.join(keys,'evidence-hmac.key'),key,{mode:0o600});
const pool=new Pool({host:'127.0.0.1',port:5432,database:'vsl_r3c7b',user:'vsl7b_login',password:fs.readFileSync('/test/app-db-secret','utf8'),max:3,connectionTimeoutMillis:3000,statement_timeout:5000});
const config=await connectSyntheticOidc(oidc,{issuer,clientId,clientSecret:client});
const persistence=openSyntheticEvidenceStore({directory:dir,key,initialize:true});
const app=await createSyntheticBrowserApp({persistence,oidc,config,issuer,clientId,origin,tls:{key:fs.readFileSync('/test/tls-key.pem'),cert:fs.readFileSync('/test/tls-cert.pem')},subjectMappings:mappings,institutional:createInstitutionalAdapter(pool)});
await new Promise(r=>app.server.listen(18083,'127.0.0.1',r));
const unescape=x=>x.replaceAll('&amp;','&').replaceAll('&#38;','&').replaceAll('&#34;','"');
const req=(path,opts={})=>fetch(origin+path,{redirect:'manual',...opts});
const cookie=(res,name)=>res.headers.getSetCookie().find(c=>c.startsWith(name+'='))?.split(';')[0];
async function signIn(role){
 const start=await req('/login');assert.equal(start.status,303);
 const tx=cookie(start,'__Host-vsl-login');assert.ok(tx);
 let url=new URL(start.headers.get('location')),cookies=new Map(),method='GET',body,submitted=false;
 for(let i=0;i<15;i++){
  if(url.origin===origin&&url.pathname==='/callback'){
   const res=await req(url.pathname+url.search,{headers:{cookie:tx}});assert.equal(res.status,303);
   const sid=cookie(res,'__Host-vsl-session');assert.ok(sid);assert.ok(res.headers.getSetCookie().some(c=>c.startsWith('__Host-vsl-session=')&&c.includes('Secure; HttpOnly; SameSite=Lax')));
   assert.equal((await req(url.pathname+url.search,{headers:{cookie:tx}})).status,400);
   return sid;
  }
  assert.equal(url.origin,new URL(issuer).origin);
  const headers={cookie:[...cookies].map(([k,v])=>k+'='+v).join('; ')};
  if(method==='POST')headers['content-type']='application/x-www-form-urlencoded';
  const res=await fetch(url,{redirect:'manual',method,body,headers,signal:AbortSignal.timeout(10000)});
  for(const c of res.headers.getSetCookie()){const v=c.split(';')[0],j=v.indexOf('=');cookies.set(v.slice(0,j),v.slice(j+1));}
  if(res.status>=300&&res.status<400){url=new URL(res.headers.get('location'),url);method='GET';body=undefined;continue;}
  const html=await res.text(),form=html.match(/<form\b[^>]*action=["']([^"']*)["'][^>]*>/i);
  if(form&&!submitted&&/name=["']login["']/.test(html)&&/name=["']password["']/.test(html)){url=new URL(unescape(form[1]),url);method='POST';body=new URLSearchParams({login:role+'@vsl.invalid',password:passwords[role]});submitted=true;continue;}
  if(!submitted){const link=html.match(/href=["']([^"']*\/auth\/local[^"']*)["']/i);if(link){url=new URL(unescape(link[1]),url);continue;}}
  throw Error('Provider login did not reach HTTPS callback; status='+res.status);
 }
 throw Error('Redirect limit');
}
let checks=0;
const eq=(a,b)=>{assert.equal(a,b);checks++};const ok=a=>{assert.ok(a);checks++};
const lab='/api/pilot/labs/synthetic-chemistry/exam';
const inst='/institutional';
async function dashboard(role){
 const sid=await signIn(role),headers={cookie:sid};
 eq((await req('/',{headers})).status,303);
 const page=await req(inst,{headers});eq(page.status,200);
 const html=await page.text();ok(html.includes('Institutional laboratory management'));ok(html.includes('synthetic-chem-a'));
 if(role==='student'||role==='lecturer'){ok(!html.includes('synthetic-chem-b'));ok(!html.includes('synthetic-phys-a'))}
 if(role==='head'){ok(html.includes('synthetic-chem-b'));ok(!html.includes('synthetic-phys-a'))}
 if(role==='qa'||role==='admin'){ok(html.includes('synthetic-phys-a'))}
 const csrf=html.match(/name="csrf" value="([^"]+)"/)[1];
 return {headers,csrf,html};
}
async function request(s,p,status,data,form=false){
 const response=await req(p,{method:data===undefined?'GET':'POST',headers:{...s.headers,...(data===undefined?{}:{origin,'content-type':form?'application/x-www-form-urlencoded':'application/json','x-vsl-csrf':s.csrf})},body:data===undefined?undefined:form?new URLSearchParams({...data,csrf:s.csrf}):JSON.stringify(data)});
 eq(response.status,status);if(response.headers.get('content-type')?.includes('application/json'))return response.json();
}
async function logout(s){await request(s,'/logout',303,{},true);await request(s,inst,401)}
try{
 eq((await req(inst)).status,401);
 const permissions=(await pool.query("SELECT current_user AS u, has_table_privilege(current_user,'vsl7.evidence','SELECT') AS can_read, has_table_privilege(current_user,'vsl7.evidence','UPDATE') AS can_write, has_table_privilege(current_user,'vsl7.audit','DELETE') AS can_delete")).rows[0];
 eq(permissions.u,'vsl7b_login');eq(permissions.can_read,false);eq(permissions.can_write,false);eq(permissions.can_delete,false);
 if(phase==='examine'){
  const lecturer=await dashboard('lecturer'),student=await dashboard('student');
  await request(lecturer,lab,201,{mode:'examination',durationMinutes:15,attemptLimit:1});
  await request(student,lab+'/start',201,{});
  for(const actionId of ['ppe','calibrate:50','container','tare','weigh:NaCl:0.584','dissolve','transfer','deliver:20','deliver:20','deliver:20','deliver:20','meniscus:100:true','fill','mix','record'])await request(student,lab+'/action',200,{actionId});
  const submitted=await request(student,lab+'/submit',200,{});eq(submitted.attempt.status,'submitted');ok(!Object.hasOwn(submitted.attempt,'assessment'));
  eq((await request(student,lab+'/report',200)).records.length,0);
  const attempt=(await request(lecturer,lab,200)).learners[0].attempts[0];eq(attempt.assessment.score,100);
  await request(lecturer,lab+'/review',200,{studentId:'synthetic-student-a',attemptId:attempt.id,decision:'approved',comment:'Synthetic R7B approval',criteria:{accuracy:100,procedure:100,equipment:100,safety:100,records:100}});
  const record=(await request(student,lab+'/report',200)).records[0];eq(record.attemptId,attempt.id);eq(record.review.decision,'approved');
  await request(student,'/api/pilot/labs/synthetic-physics/exam',403);
  await logout(student);await logout(lecturer);
  await app.gateway.backup(backup);
  console.log('R3C7B EXAM PASS '+checks+' assertions; real OIDC, lab practical 100, lecturer review, authenticated backup');
 }else{
  const people={};for(const role of ['student','lecturer','head','qa','admin']){people[role]=await dashboard(role);console.log('PASS real '+role+' OIDC -> HTTPS dashboard -> PostgreSQL');}
  const {student,lecturer,head,qa,admin}=people;
  const preview=inst+'/cale-preview?cohort=synthetic-chem-a';
  const result=await request(lecturer,preview,200);eq(result.data.records.length,1);eq(Number(result.data.records[0].score),100);eq(result.officialRecords,false);ok(result.data.readOnly);
  const eid=result.data.records[0].id;ok(student.html.includes(eid));
  for(const person of [student,head,qa,admin])await request(person,preview,403);
  await request(lecturer,inst+'/cohort-evidence?cohort=synthetic-phys-a',403);
  await request(lecturer,preview+'&actor=synthetic-admin',400);
  await request(student,inst+'/schedule',403,{cohort:'synthetic-chem-a',starts:'2027-02-01T09:00:00Z',ends:'2027-02-01T10:00:00Z'},true);
  await request(admin,inst+'/schedule',303,{cohort:'synthetic-chem-a',starts:'2027-02-01T09:00:00Z',ends:'2027-02-01T10:00:00Z'},true);
  await request(lecturer,inst+'/schedule',409,{cohort:'synthetic-chem-a',starts:'2027-02-01T09:30:00Z',ends:'2027-02-01T10:30:00Z'},true);
  await request(student,inst+'/correction-request',303,{evidence:eid,reason:'Synthetic review request'},true);
  eq((await request(lecturer,preview,200)).data.records.length,0);
  const h=await req(inst,{headers:head.headers});const html=await h.text();const rid=html.match(/#(\d+) · synthetic-chem-a · pending/)[1];ok(rid);
  await request(lecturer,inst+'/correction-close',403,{id:rid},true);
  await request(head,inst+'/correction-close',303,{id:rid},true);
  eq(Number((await request(lecturer,preview,200)).data.records[0].score),100);
  eq((await req(inst+'/schedule',{headers:admin.headers,method:'POST',headers:{...admin.headers,origin,'content-type':'application/x-www-form-urlencoded'},body:'cohort=synthetic-chem-a'})).status,403);
  for(const s of Object.values(people))await logout(s);
  await app.gateway.backup(backup);
  console.log('R3C7B DATABASE/ROLE PASS '+checks+' assertions; five verified identities, scope, scheduling, CALE preview, correction and logout');
 }
}finally{await new Promise(r=>app.server.close(r));await new Promise(r=>setImmediate(r));await app.gateway.drain();await pool.end();key.fill(0)}
