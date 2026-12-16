/** Run in a disposable container sharing only the dedicated Dex network namespace.
 * Copy to /test/https-integration.mjs, sources to /test/candidate, install openid-client 6.8.1.
 * Use test-only TLS cert trusted via NODE_EXTRA_CA_CERTS, never disable TLS checks.
 * Dex redirect must be https://127.0.0.1:18083/callback. No public ports.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {openSyntheticEvidenceStore} from './candidate/live-server/syntheticEvidenceStore.js';
import * as oidc from 'openid-client';
import {connectSyntheticOidc,createSyntheticBrowserApp} from './candidate/live-server/syntheticBrowserApp.js';
const {passwords,client}=JSON.parse(fs.readFileSync('/test/creds.json'));
const issuer='http://127.0.0.1:15556/dex',clientId='vsl-r3c4b-test',origin='https://127.0.0.1:18083';
const config=await connectSyntheticOidc(oidc,{issuer,clientId,clientSecret:client});
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vsl-r3c5-real-https-')),key=randomBytes(32),persistence=openSyntheticEvidenceStore({directory:dir,key,initialize:true});
const app=await createSyntheticBrowserApp({persistence,oidc,config,issuer,clientId,origin,tls:{key:fs.readFileSync('/test/key.pem'),cert:fs.readFileSync('/test/cert.pem')},subjectMappings:[['ChB2c2wtdGVzdC1zdHVkZW50EgVsb2NhbA','synthetic-student-a'],['ChF2c2wtdGVzdC1sZWN0dXJlchIFbG9jYWw','synthetic-lecturer-a']]});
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
try{
 const lab='/api/pilot/labs/synthetic-chemistry/exam';
 assert.equal((await req(lab)).status,401);
 for(const role of ['student','lecturer']){
  const sid=await signIn(role),headers={cookie:sid};
  const dashboard=await req('/',{headers});assert.equal(dashboard.status,200);
  const html=await dashboard.text();assert.match(html,new RegExp(role==='student'?'Student laboratory dashboard':'Lecturer laboratory dashboard'));
  assert.equal((await req(lab,{headers})).status,200);
  assert.equal((await req('/api/pilot/labs/synthetic-physics/exam',{headers})).status,403);
  assert.equal((await req(lab+'/start',{method:'POST',headers:{...headers,origin:'https://other.invalid','content-type':'application/json'},body:'{}'})).status,403);
  const csrf=html.match(/name="csrf" value="([^"]+)"/)[1],token=app.binding.getGatewayCredential(sid.split('=')[1]);
  assert.equal(app.binding.isGatewayCredentialActive(token),true);
  const logout=await req('/logout',{method:'POST',headers:{...headers,origin,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({csrf})});assert.equal(logout.status,303);
  assert.equal((await req(lab,{headers})).status,401);
  assert.equal((await fetch('http://127.0.0.1:'+app.gateway.server.address().port+lab,{headers:{authorization:'Bearer '+token}})).status,401);
  console.log('PASS real '+role+' OIDC -> HTTPS cookie -> dashboard & lab access, cross-course denial, CSRF denial, callback replay and immediate credential revocation');
 }
 const events=persistence.audit();assert.equal(events.filter(e=>e.operation==='session.login').length,2);assert.equal(events.filter(e=>e.operation==='session.logout').length,2);assert.ok(events.some(e=>e.operation==='session.denied'));console.log('PASS durable actual OIDC login/logout/callback denial audit');
 console.log('REAL OIDC HTTPS SESSION ACCEPTANCE PASS');
}finally{await new Promise(r=>app.server.close(r));await new Promise(r=>setImmediate(r));await app.gateway.drain();fs.rmSync(dir,{recursive:true,force:true});key.fill(0);}
