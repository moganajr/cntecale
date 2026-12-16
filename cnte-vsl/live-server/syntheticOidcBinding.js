/** Test-only identity binding. Does NOT perform OIDC verification.
 * Invoke solely after a server-side OIDC client's successful authorization-code
 * grant with signature, issuer, audience, expiration, nonce, state and PKCE checks.
 * Never pass request body, decoded JWT or unverified claims to this function.
 */
import {randomBytes,createHash,sign} from 'node:crypto';
import {PILOT_ISSUER,PILOT_TENANT,PILOT_AUDIENCE,MAX_TOKEN_AGE_MS} from './syntheticPilotAuthority.js';
const subjects=new Set(['synthetic-student-a','synthetic-student-b','synthetic-lecturer-a','synthetic-lecturer-b','synthetic-head','synthetic-qa','synthetic-admin']);
const hash=s=>createHash('sha256').update(s).digest('hex');
export function createSyntheticOidcBinding({issuer,clientId,subjectMappings,privateKey,clock=Date.now,maxSessions=100}={}){
 if(typeof issuer!=='string'||!issuer.startsWith('http://127.0.0.1:')||new URL(issuer).hostname!=='127.0.0.1'||!clientId||privateKey?.type!=='private'||privateKey.asymmetricKeyType!=='ed25519')throw Error('Restricted pilot configuration required');
 if(!Number.isInteger(maxSessions)||maxSessions<1||maxSessions>1000)throw Error('Invalid session capacity');
 const mappings=new Map(subjectMappings);
 if(!mappings.size||[...mappings].some(([sub,val])=>typeof sub!=='string'||!sub||!subjects.has(val))||new Set(mappings.values()).size!==mappings.size)throw Error('Invalid synthetic identity mapping');
 const sessions=new Map(),revoked=new Set(),issued=new Map();
 function createFromVerifiedClaims(claims){
  const now=clock();
  const aud=typeof claims?.aud==='string'?[claims.aud]:claims?.aud;
  const subject=mappings.get(claims?.sub);
  if(claims?.iss!==issuer||!Array.isArray(aud)||aud.length!==1||aud[0]!==clientId||(claims.azp!==undefined&&claims.azp!==clientId)||!subject||revoked.has(subject)||!Number.isSafeInteger(claims.exp)||!Number.isSafeInteger(claims.iat)||claims.exp*1000<=now||claims.iat*1000>now||claims.exp<=claims.iat)return null;
  for(const [k,v] of sessions)if(v.exp<=now)sessions.delete(k);
  if(sessions.size>=maxSessions)return null;
  const token=randomBytes(32).toString('base64url');
  sessions.set(hash(token),{subject,exp:Math.min(claims.exp*1000,now+MAX_TOKEN_AGE_MS)});
  return token;
 }
 function getSession(session){
  if(typeof session!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(session))return null;
  const k=hash(session),entry=sessions.get(k);
  if(!entry||entry.exp<=clock()||revoked.has(entry.subject)){sessions.delete(k);return null;}
  return {...entry};
 }
 function getGatewayCredential(session){
  if(typeof session!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(session))return null;
  const k=hash(session),entry=sessions.get(k),now=clock();
  if(!entry||entry.exp<=now||revoked.has(entry.subject)){sessions.delete(k);return null;}
  const encoded=Buffer.from(JSON.stringify({iss:PILOT_ISSUER,tenant:PILOT_TENANT,aud:PILOT_AUDIENCE,sub:entry.subject,jti:randomBytes(16).toString('base64url'),iat:now,exp:Math.min(entry.exp,now+30000)})).toString('base64url');
  const credential=encoded+'.'+sign(null,Buffer.from(encoded,'ascii'),privateKey).toString('base64url');
  for(const [h,v] of issued)if(v.exp<=now||!sessions.has(v.sessionKey))issued.delete(h);
  if(issued.size>=maxSessions*64)return null;
  issued.set(hash(credential),{sessionKey:k,exp:Math.min(entry.exp,now+30000)});
  return credential;
 }
 function isGatewayCredentialActive(credential){
  if(typeof credential!=='string'||credential.length>2048)return false;
  const h=hash(credential),v=issued.get(h),entry=v&&sessions.get(v.sessionKey),now=clock();
  if(!v||v.exp<=now||!entry||entry.exp<=now||revoked.has(entry.subject)){issued.delete(h);return false;}
  return true;
 }
 return Object.freeze({createFromVerifiedClaims,getSession,getGatewayCredential,isGatewayCredentialActive,logout:session=>typeof session==='string'&&sessions.delete(hash(session)),revokeSubject:subject=>{revoked.add(subject);for(const [k,v] of sessions)if(v.subject===subject)sessions.delete(k);}});
}
