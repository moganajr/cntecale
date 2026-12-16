/** R3C.4B.1 real-provider integration harness (synthetic only).
 * Tested on Hostinger with Dex 2.46.1-alpine and openid-client 6.8.1.
 * Copy this file to /test/integration.mjs; copy cnte-vsl sources to /test/candidate.
 * Install openid-client@6.8.1 in /test with scripts disabled before isolating network.
 * Mount an operator-created /test/creds.json (passwords.student, passwords.lecturer,
 * client); never commit or print that file. Configure Dex local test users
 * vsl-test-student and vsl-test-lecturer at student@vsl.invalid and lecturer@vsl.invalid.
 * Run only in a disposable network namespace shared with isolated Dex, no public ports.
 * HTTP is permitted ONLY in this loopback fixture, not institutional deployment.
 * Run: node --experimental-global-webcrypto /test/integration.mjs
 */
import * as oidc from 'openid-client';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const {passwords,client}=JSON.parse(fs.readFileSync('/test/creds.json'));
const issuer='http://127.0.0.1:15556/dex',clientId='vsl-r3c4b-test',callback='http://127.0.0.1:18083/callback';
const config=await oidc.discovery(new URL(issuer),clientId,client,undefined,{execute:[oidc.allowInsecureRequests,oidc.enableNonRepudiationChecks]});
assert.equal(config.serverMetadata().issuer,issuer);
assert.ok(config.serverMetadata().code_challenge_methods_supported.includes('S256'));
console.log('PASS discovery and S256 support');
const unescape=x=>x.replaceAll('&amp;','&').replaceAll('&#38;','&').replaceAll('&#34;','"');
async function login(role,password=passwords[role]){
 const verifier=oidc.randomPKCECodeVerifier(),state=oidc.randomState(),nonce=oidc.randomNonce();
 let url=oidc.buildAuthorizationUrl(config,{redirect_uri:callback,scope:'openid email',code_challenge:await oidc.calculatePKCECodeChallenge(verifier),code_challenge_method:'S256',state,nonce});
 let cookies=new Map(),method='GET',body,submitted=false;
 for(let i=0;i<15;i++){
  if(url.origin===new URL(callback).origin&&url.pathname==='/callback')return {url,verifier,state,nonce};
  assert.equal(url.origin,new URL(issuer).origin);
  const headers={cookie:[...cookies].map(([k,v])=>k+'='+v).join('; ')};
  if(method==='POST')headers['content-type']='application/x-www-form-urlencoded';
  const res=await fetch(url,{redirect:'manual',method,body,headers,signal:AbortSignal.timeout(10000)});
  for(const c of res.headers.getSetCookie()){const v=c.split(';')[0],j=v.indexOf('=');cookies.set(v.slice(0,j),v.slice(j+1));}
  if(res.status>=300&&res.status<400){url=new URL(res.headers.get('location'),url);method='GET';body=undefined;continue;}
  const html=await res.text();
  const form=html.match(/<form\b[^>]*action=["']([^"']*)["'][^>]*>/i);
  if(form&&!submitted&&/name=["']login["']/.test(html)&&/name=["']password["']/.test(html)){
   url=new URL(unescape(form[1]),url);method='POST';body=new URLSearchParams({login:role+'@vsl.invalid',password});submitted=true;continue;
  }
  if(!submitted){const link=html.match(/href=["']([^"']*\/auth\/local[^"']*)["']/i);if(link){url=new URL(unescape(link[1]),url);continue;}}
  throw Error('Controlled login did not reach callback: HTTP '+res.status+', submitted='+submitted);
 }
 throw Error('Redirect limit');
}
const grant=(f,overrides={})=>oidc.authorizationCodeGrant(config,f.url,{expectedState:f.state,expectedNonce:f.nonce,pkceCodeVerifier:f.verifier,...overrides});
for(const role of ['student','lecturer']){
 const f=await login(role),tokens=await grant(f),claims=tokens.claims();
 assert.equal(claims.iss,issuer);assert.equal(claims.aud,clientId);assert.equal(claims.nonce,f.nonce);assert.ok(claims.exp>Date.now()/1000);assert.equal(claims.email,role+'@vsl.invalid');assert.ok(claims.sub);
 console.log('PASS signed authorization code + PKCE, '+role+'; sub='+claims.sub);
 await assert.rejects(grant(f));console.log('PASS authorization code replay rejected');
}
for(const [name,override] of [['state',{expectedState:oidc.randomState()}],['nonce',{expectedNonce:oidc.randomNonce()}],['PKCE',{pkceCodeVerifier:oidc.randomPKCECodeVerifier()}]]){
 const f=await login('student');await assert.rejects(grant(f,override));console.log('PASS invalid '+name+' rejected');
}
console.log('OIDC REAL PROVIDER ACCEPTANCE PASS');

import {generateKeyPairSync} from 'node:crypto';
import {createSyntheticOidcBinding} from './candidate/live-server/syntheticOidcBinding.js';
import {createSyntheticLabGateway} from './candidate/live-server/syntheticLabGateway.js';
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const bridge=createSyntheticOidcBinding({issuer,clientId,privateKey,subjectMappings:[['ChB2c2wtdGVzdC1zdHVkZW50EgVsb2NhbA','synthetic-student-a'],['ChF2c2wtdGVzdC1sZWN0dXJlchIFbG9jYWw','synthetic-lecturer-a']]});
const gateway=createSyntheticLabGateway({publicKey});
await new Promise(r=>gateway.server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+gateway.server.address().port;
async function request(course,token){return fetch(base+'/api/pilot/labs/'+course+'/exam',{headers:{authorization:'Bearer '+token}});}
try{
 for(const role of ['student','lecturer']){
  const flow=await login(role),tokens=await grant(flow),claims=tokens.claims();
  const session=bridge.createFromVerifiedClaims(claims);assert.ok(session);
  const credential=bridge.getGatewayCredential(session);assert.ok(credential);
  const own=await request('synthetic-chemistry',credential);assert.equal(own.status,200);
  const data=await own.json();assert.equal(data.synthetic,true);assert.equal(data.officialRecords,false);
  assert.equal((await request('synthetic-physics',credential)).status,403);
  assert.equal((await request('synthetic-chemistry',tokens.id_token)).status,401);
  assert.equal(bridge.logout(session),true);assert.equal(bridge.getGatewayCredential(session),null);
  console.log('PASS actual '+role+' identity -> server mapped session -> scoped lab gateway; cross-course and raw ID-token rejected; logout blocks new credentials');
 }
 console.log('OIDC TO REAL LAB GATEWAY ACCEPTANCE PASS');
}finally{await new Promise(r=>gateway.server.close(r));}
