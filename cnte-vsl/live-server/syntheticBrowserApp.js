/** R3C.4B.2: HTTPS loopback-only browser relying-party candidate.
 * Only synthetic identities, in-memory sessions, no institutional data.
 * OIDC module supplied by the isolated runner; always use connectSyntheticOidc.
 */
import https from 'node:https';
import {randomBytes,generateKeyPairSync,createHash,timingSafeEqual} from 'node:crypto';
import {createSyntheticOidcBinding} from './syntheticOidcBinding.js';
import {createSyntheticLabGateway} from './syntheticLabGateway.js';
const random=()=>randomBytes(32).toString('base64url');
const hash=s=>createHash('sha256').update(s).digest('hex');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeEqual=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const roles={'synthetic-student-a':['Student','synthetic-chemistry'],'synthetic-lecturer-a':['Lecturer','synthetic-chemistry'],'synthetic-student-b':['Student','synthetic-physics'],'synthetic-lecturer-b':['Lecturer','synthetic-physics']};
const SID='__Host-vsl-session',TX='__Host-vsl-login';
const cookie=(k,v,age)=>k+'='+v+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
function readCookie(req,name){const values=(req.headers.cookie??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'=')).map(x=>x.slice(name.length+1));return values.length===1&&/^[A-Za-z0-9_-]{43}$/.test(values[0])?values[0]:null;}
function body(req,kind){return new Promise((resolve,reject)=>{let n=0,parts=[],failed=false;if(req.headers['content-type']?.split(';')[0]!==kind)return reject(Error('Invalid content type'));req.on('data',c=>{n+=c.length;if(n>8192){failed=true;parts=[];reject(Error('Body limit'));}else if(!failed)parts.push(c);});req.on('error',reject);req.on('end',()=>{if(!failed)resolve(Buffer.concat(parts).toString('utf8'));});});}
export async function connectSyntheticOidc(oidc,{issuer,clientId,clientSecret}){
 const u=new URL(issuer);
 if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||u.username||u.password||u.search||u.hash)throw Error('Test-only loopback issuer required');
 return oidc.discovery(u,clientId,clientSecret,undefined,{execute:[oidc.allowInsecureRequests,oidc.enableNonRepudiationChecks]});
}
export async function createSyntheticBrowserApp({oidc,config,issuer,clientId,subjectMappings,tls,origin='https://127.0.0.1:18083',clock=Date.now,persistence=null,institutional=null}={}){
 const u=new URL(origin);
 if(u.protocol!=='https:'||u.hostname!=='127.0.0.1'||u.origin!==origin||!u.port||!tls?.key||!tls?.cert||config.serverMetadata().issuer!==issuer)throw Error('Explicit loopback HTTPS configuration required');
 const callback=origin+'/callback',pending=new Map(),browserSessions=new Map();
 const {privateKey,publicKey}=generateKeyPairSync('ed25519');
 const binding=createSyntheticOidcBinding({issuer,clientId,privateKey,subjectMappings,clock});
 const gateway=createSyntheticLabGateway({publicKey,clock,credentialActive:binding.isGatewayCredentialActive,persistence});
 await new Promise((resolve,reject)=>{gateway.server.once('error',reject);gateway.server.listen(0,'127.0.0.1',resolve);});
 const gatewayOrigin='http://127.0.0.1:'+gateway.server.address().port;
 const baseHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",'Strict-Transport-Security':'max-age=300','X-Frame-Options':'DENY'};
 const html=(title,content)=>'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><style>body{font:16px system-ui;background:#edf3f7;color:#102c39;margin:0}main{max-width:720px;margin:5vh auto;padding:30px;background:white;border:1px solid #c9dadd;border-radius:12px}a,button{display:inline-block;padding:10px 14px;margin:5px 8px 5px 0;background:#087f78;color:white;border:0;border-radius:6px;text-decoration:none;font:inherit}small{color:#475d65}</style><main><small>CNTE VSL · isolated synthetic pilot</small><h1>'+esc(title)+'</h1>'+content+'</main></html>';
 function getBrowser(req){const sid=readCookie(req,SID),entry=sid&&browserSessions.get(hash(sid)),identity=sid&&binding.getSession(sid);if(!entry||!identity){if(sid)browserSessions.delete(hash(sid));return null;}return {sid,identity,csrf:entry.csrf};}
 function prune(){const now=clock();for(const [k,v] of pending)if(v.exp<=now)pending.delete(k);for(const [k,v] of browserSessions)if(v.exp<=now)browserSessions.delete(k);}
 function clearSession(sid){if(sid){binding.logout(sid);browserSessions.delete(hash(sid));}}
 async function relay(session,path,method,data){const credential=binding.getGatewayCredential(session.sid);if(!credential)return {status:401,data:{error:'Session expired'}};const response=await fetch(gatewayOrigin+path,{method,headers:{authorization:'Bearer '+credential,...(data!==undefined?{'content-type':'application/json'}:{})},body:data,signal:AbortSignal.timeout(5000)});return {status:response.status,data:await response.json()};}
 const server=https.createServer({...tls,minVersion:'TLSv1.2',maxHeaderSize:8192},async(req,res)=>{
  const send=(status,value,type='text/plain; charset=utf-8',extra={})=>{res.writeHead(status,{...baseHeaders,'Content-Type':type,...extra});res.end(value);};
  const json=(status,data)=>send(status,JSON.stringify(data),'application/json; charset=utf-8');
  const page=(status,title,content,extra={})=>send(status,html(title,content),'text/html; charset=utf-8',extra);
  const redirect=(location,extra={})=>send(303,'','text/plain; charset=utf-8',{Location:location,...extra});
  try{
   if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!==u.host||req.headers.authorization)return json(403,{error:'Restricted loopback browser'});
   if(!req.url?.startsWith('/')||req.url.startsWith('//'))return json(400,{error:'Invalid request target'});
   const url=new URL(req.url,origin);if(url.origin!==origin)return json(400,{error:'Invalid origin'});
   const path=url.pathname;prune();
   if(path!=='/callback'&&!(institutional&&path.startsWith('/institutional/'))&&url.search)return json(400,{error:'Query parameters not accepted'});
   if(path==='/login'&&req.method==='GET'){
    if(pending.size>=100)return json(503,{error:'Try again later'});
    const tx=random(),state=oidc.randomState(),nonce=oidc.randomNonce(),verifier=oidc.randomPKCECodeVerifier();
    pending.set(hash(tx),{state,nonce,verifier,exp:clock()+120000});
    const target=oidc.buildAuthorizationUrl(config,{redirect_uri:callback,scope:'openid email',state,nonce,code_challenge_method:'S256',code_challenge:await oidc.calculatePKCECodeChallenge(verifier)});
    return redirect(target.href,{'Set-Cookie':cookie(TX,tx,120)});
   }
   if(path==='/callback'&&req.method==='GET'){
    const tx=readCookie(req,TX),k=tx&&hash(tx),p=k&&pending.get(k);if(k)pending.delete(k);
    const wipe=cookie(TX,'',0);
    if(!p||p.exp<=clock()||url.searchParams.getAll('state').length!==1||!safeEqual(p.state,url.searchParams.get('state'))){await gateway.auditSession(null,'session.denied',400);return page(400,'Sign-in rejected','<a href="/login">Start again</a>',{'Set-Cookie':wipe});}
    let claims;try{const token=await oidc.authorizationCodeGrant(config,url,{pkceCodeVerifier:p.verifier,expectedState:p.state,expectedNonce:p.nonce});claims=token.claims();}catch{await gateway.auditSession(null,'session.denied',401);return page(401,'Sign-in rejected','<a href="/login">Start again</a>',{'Set-Cookie':wipe});}
    const sid=binding.createFromVerifiedClaims(claims),identity=sid&&binding.getSession(sid);
    if(!identity||(!roles[identity.subject]&&!institutional)){clearSession(sid);await gateway.auditSession(null,'session.denied',403);return page(403,'Identity not assigned','<a href="/login">Start again</a>',{'Set-Cookie':wipe});}
    try{await gateway.auditSession(identity.subject,'session.login',200);}catch{clearSession(sid);return json(503,{error:'Evidence persistence unavailable'});}
    clearSession(readCookie(req,SID));browserSessions.set(hash(sid),{csrf:random(),exp:identity.exp});
    return redirect('/',{'Set-Cookie':[wipe,cookie(SID,sid,Math.max(1,Math.floor((identity.exp-clock())/1000)))]});
   }
   const session=getBrowser(req);
   if(path==='/'&&req.method==='GET'){
    if(!session)return page(200,'Virtual Science Laboratories','<p>Sign in with a synthetic test account.</p><a href="/login">Sign in</a>');
    if(institutional)return redirect('/institutional');
    const [role,course]=roles[session.identity.subject],lab='/api/pilot/labs/'+course+'/exam';
    const status=await relay(session,lab,'GET');if(status.status!==200)return json(status.status,status.data);
    if(!binding.getSession(session.sid))return json(401,{error:'Session ended'});
    return page(200,role+' laboratory dashboard','<p>Assigned course: <strong>'+esc(course)+'</strong></p><p>Laboratory access verified. Examination '+(status.data.configured===false?'not configured':'available')+'.</p><a href="'+lab+'">Open examination status</a><a href="'+lab+'/report">View evidence report</a><form method="post" action="/logout"><input type="hidden" name="csrf" value="'+session.csrf+'"><button>Sign out</button></form>');
   }
   if(!session)return json(401,{error:'Sign in required'});
   if(institutional&&(path==='/institutional'||path.startsWith('/institutional/'))){
    let params;
    if(req.method==='POST'){
     if(req.headers.origin!==origin)return json(403,{error:'Origin check failed'});
     params=new URLSearchParams(await body(req,'application/x-www-form-urlencoded'));
     if(params.getAll('csrf').length!==1||!safeEqual(params.get('csrf'),session.csrf))return json(403,{error:'CSRF check failed'});
     params.delete('csrf');
    }else if(req.method==='GET')params=url.searchParams;
    else return json(405,{error:'Method not allowed'});
    if([...params.keys()].some(k=>params.getAll(k).length!==1))return json(400,{error:'Duplicate parameter'});
    if(!binding.getSession(session.sid))return json(401,{error:'Session ended'});
    const result=await institutional.handle({subject:session.identity.subject,path,method:req.method,parameters:Object.fromEntries(params),csrf:session.csrf});
    if(!binding.getSession(session.sid))return json(401,{error:'Session ended'});
    if(!result)return json(404,{error:'Unknown route'});
    if(result.html)return page(result.status,'Institutional laboratory management',result.html);
    if(req.method==='POST'&&[200,201].includes(result.status))return redirect('/institutional');
    return json(result.status,result);
   }
   if(req.method==='POST'){
    if(req.headers.origin!==origin)return json(403,{error:'Origin check failed'});
    if(path==='/logout'){
     const data=new URLSearchParams(await body(req,'application/x-www-form-urlencoded'));
     if(data.getAll('csrf').length!==1||!safeEqual(data.get('csrf'),session.csrf))return json(403,{error:'CSRF check failed'});
     clearSession(session.sid);await gateway.auditSession(session.identity.subject,'session.logout',200);return redirect('/',{'Set-Cookie':cookie(SID,'',0)});
    }
    if(!safeEqual(req.headers['x-vsl-csrf'],session.csrf))return json(403,{error:'CSRF check failed'});
   }
   if(!/^\/api\/pilot\/labs\/(synthetic-chemistry|synthetic-physics)\/exam(?:\/(start|action|submit|review|accommodation|report))?$/.test(path)||!['GET','POST'].includes(req.method))return json(404,{error:'Unknown route'});
   const data=req.method==='POST'?await body(req,'application/json'):undefined;
   if(!binding.getSession(session.sid))return json(401,{error:'Session ended'});
   const result=await relay(session,path,req.method,data);
   if(!binding.getSession(session.sid))return json(401,{error:'Session ended'});
   return json(result.status,result.data);
  }catch{return json(400,{error:'Restricted pilot request failed'});}
 });
 server.requestTimeout=10000;server.headersTimeout=10000;
 server.once('close',()=>gateway.server.close());
 return Object.freeze({server,revokeSubject:subject=>{binding.revokeSubject(subject);return gateway.revokeSubject(subject);},binding,gateway});
}
