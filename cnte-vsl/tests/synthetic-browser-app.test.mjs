import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {openSyntheticEvidenceStore} from '../live-server/syntheticEvidenceStore.js';
import {createSyntheticBrowserApp} from '../live-server/syntheticBrowserApp.js';
const origin='https://127.0.0.1:18083',issuer='http://127.0.0.1:15556/dex',clientId='test';
const tls={key:fs.readFileSync(process.env.VSL_TEST_TLS_KEY),cert:fs.readFileSync(process.env.VSL_TEST_TLS_CERT)};
let n=0,claimsRole='student',checks=0;
const oidc={randomState:()=>('state'+(++n)),randomNonce:()=>('nonce'+(++n)),randomPKCECodeVerifier:()=>('v'.repeat(43)),calculatePKCECodeChallenge:async()=> 'challenge',buildAuthorizationUrl:(_c,p)=>new URL(issuer+'/auth?'+new URLSearchParams(p)),authorizationCodeGrant:async(_c,url,p)=>{assert.equal(url.searchParams.get('state'),p.expectedState);return {claims:()=>({iss:issuer,aud:clientId,sub:claimsRole,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+300})};}};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vsl-r3c5-browser-')),key=randomBytes(32),persistence=openSyntheticEvidenceStore({directory:dir,key,initialize:true});
const app=await createSyntheticBrowserApp({persistence,oidc,config:{serverMetadata:()=>({issuer})},issuer,clientId,subjectMappings:[['student','synthetic-student-a'],['lecturer','synthetic-lecturer-a']],tls,origin});
await new Promise(r=>app.server.listen(18083,'127.0.0.1',r));
const req=(path,opts={})=>fetch(origin+path,{redirect:'manual',...opts});
const eq=(a,b)=>{assert.equal(a,b);checks++};
const cookie=(res,name)=>res.headers.getSetCookie().find(c=>c.startsWith(name+'='))?.split(';')[0];
const lab='/api/pilot/labs/synthetic-chemistry/exam',other='/api/pilot/labs/synthetic-physics/exam';
async function login(role){
 claimsRole=role;const a=await req('/login');eq(a.status,303);const tx=cookie(a,'__Host-vsl-login');assert.ok(tx);checks++;
 assert.match(a.headers.getSetCookie()[0],/Secure; HttpOnly; SameSite=Lax/);checks++;
 const state=new URL(a.headers.get('location')).searchParams.get('state');
 const b=await req('/callback?code=fake&state='+state,{headers:{cookie:tx}});eq(b.status,303);
 const sid=cookie(b,'__Host-vsl-session');assert.ok(sid);checks++;
 eq((await req('/callback?code=fake&state='+state,{headers:{cookie:tx}})).status,400);
 return sid;
}
try{
 eq((await req(lab)).status,401);eq((await req('/callback?state=no')).status,400);
 for(const role of ['student','lecturer']){
  const sid=await login(role),headers={cookie:sid};
  const dashboard=await req('/',{headers});eq(dashboard.status,200);assert.match(await dashboard.clone().text(),new RegExp(role==='student'?'Student laboratory dashboard':'Lecturer laboratory dashboard'));checks++;
  const csrf=(await dashboard.text()).match(/name="csrf" value="([^"]+)"/)[1];
  eq((await req(lab,{headers})).status,200);eq((await req(other,{headers})).status,403);
  eq((await req(lab,{headers:{...headers,authorization:'Bearer fake'}})).status,403);
  eq((await req(lab+'/start',{method:'POST',headers:{...headers,'content-type':'application/json'},body:'{}'})).status,403);
  eq((await req(lab+'/start',{method:'POST',headers:{...headers,origin,'content-type':'application/json','x-vsl-csrf':'bad'},body:'{}'})).status,403);
  const raw=sid.slice(sid.indexOf('=')+1),issued=app.binding.getGatewayCredential(raw);
  eq(app.binding.isGatewayCredentialActive(issued),true);
  const out=await req('/logout',{method:'POST',headers:{...headers,origin,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({csrf})});eq(out.status,303);
  eq(app.binding.isGatewayCredentialActive(issued),false);
  const g=await fetch('http://127.0.0.1:'+app.gateway.server.address().port+lab,{headers:{authorization:'Bearer '+issued}});eq(g.status,401);
  eq((await req(lab,{headers})).status,401);
 }
 const sid=await login('student'); await app.revokeSubject('synthetic-student-a');eq((await req(lab,{headers:{cookie:sid}})).status,401);
 const events=persistence.audit();eq(events.filter(e=>e.operation==='session.login').length,3);eq(events.filter(e=>e.operation==='session.logout').length,2);{eq(events.some(e=>e.operation==='session.denied'),true);eq(events.some(e=>e.operation==='identity.revoke'),true);}
 console.log(checks+' HTTPS browser session assertions passed; simulated OIDC callback, actual gateway and persistent session audit');
}finally{await new Promise(r=>app.server.close(r));await new Promise(r=>setImmediate(r));await app.gateway.drain();fs.rmSync(dir,{recursive:true,force:true});key.fill(0);}
