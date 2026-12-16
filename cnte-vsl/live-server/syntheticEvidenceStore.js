/** R3C.5 isolated synthetic evidence store: single writer, authenticated snapshots,
 * hash-chained access audit, atomic rename + fsync. No production DB binding.
 * The externally provided 32-byte HMAC key must be protected and retained separately.
 * A previous valid snapshot can be replayed by a privileged operator; no external anchor.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
const NAME='vsl-synthetic-evidence.json',LIMIT=16*1024*1024,MAX_EVENTS=10000;
const zero='0'.repeat(64),digest=s=>createHash('sha256').update(s).digest('hex');
const clone=x=>structuredClone(x);
function keyCheck(key){if(!Buffer.isBuffer(key)||key.length!==32)throw Error('Dedicated 32-byte evidence key required');}
function privateDir(dir){if(!path.isAbsolute(dir))throw Error('Absolute isolated directory required');const st=fs.lstatSync(dir);if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)!==0||fs.realpathSync(dir)!==dir)throw Error('Private real directory required');return dir;}
function readFile(file){const st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||(st.mode&0o077)!==0||st.size>LIMIT)throw Error('Unsafe evidence file');return fs.readFileSync(file,'utf8');}
function mac(key,payload){return createHmac('sha256',key).update(payload).digest('hex');}
function seal(key,state){const payload=JSON.stringify(state);const raw=JSON.stringify({payload,mac:mac(key,payload)});if(Buffer.byteLength(raw)>LIMIT)throw Error('Evidence capacity exceeded');return raw;}
function verify(key,raw){
 keyCheck(key);const x=JSON.parse(raw);
 if(typeof x.payload!=='string'||typeof x.mac!=='string'||! /^[a-f0-9]{64}$/.test(x.mac)||!timingSafeEqual(Buffer.from(x.mac,'hex'),Buffer.from(mac(key,x.payload),'hex')))throw Error('Evidence authentication failed');
 const s=JSON.parse(x.payload);
 if(s.schema!==1||s.synthetic!==true||s.officialRecords!==false||!Number.isSafeInteger(s.createdAt)||!Number.isSafeInteger(s.generation)||s.generation<0||!Array.isArray(s.audit)||s.audit.length>MAX_EVENTS||!Array.isArray(s.revocations)||!(s.exam===null||s.exam?.schema===1))throw Error('Invalid synthetic evidence schema');
 let prev=zero;
 for(let i=0;i<s.audit.length;i++){
  const {hash,...entry}=s.audit[i];
  if(entry.seq!==i+1||entry.prev!==prev||hash!==digest(JSON.stringify(entry)))throw Error('Audit chain invalid');
  prev=hash;
 }
 if(s.auditHead!==prev)throw Error('Audit head invalid');
 return s;
}
function syncDir(dir){const fd=fs.openSync(dir,'r');try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}}
function writeAtomic(dir,name,raw,{exclusive=false}={}){
 const tmp=path.join(dir,'.evidence-'+randomBytes(12).toString('hex')),dest=path.join(dir,name);
 let fd;try{
  fd=fs.openSync(tmp,'wx',0o600);fs.writeFileSync(fd,raw,'utf8');fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;
  if(exclusive){fs.linkSync(tmp,dest);fs.unlinkSync(tmp);}else fs.renameSync(tmp,dest);
  syncDir(dir);
 }finally{if(fd!==undefined)fs.closeSync(fd);if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
}
const eventShape=e=>{if(!Number.isSafeInteger(e.at)||!(e.subject===null||/^synthetic-[a-z-]+$/.test(e.subject))||typeof e.operation!=='string'||! /^[a-z.-]+$/.test(e.operation)||!(e.scope===null||/^(synthetic-[a-z-]+|unknown)$/.test(e.scope))||!Number.isInteger(e.status)||e.status<100||e.status>599)throw Error('Invalid audit event');return {at:e.at,subject:e.subject,operation:e.operation,scope:e.scope,status:e.status};};
export function openSyntheticEvidenceStore({directory,key,clock=Date.now,initialize=false}={}){
 keyCheck(key);key=Buffer.from(key);const dir=privateDir(directory),file=path.join(dir,NAME),lock=path.join(dir,'.writer-lock');
 const lockFd=fs.openSync(lock,'wx',0o600);let closed=false,failed=false,current,pending=null;
 try{
  fs.writeFileSync(lockFd,String(process.pid));fs.fsyncSync(lockFd);
  if(fs.existsSync(file)){if(initialize)throw Error('Refusing to initialize existing evidence');current=verify(key,readFile(file));}
  else{if(!initialize)throw Error('Evidence file missing; explicit initialization required');current={schema:1,synthetic:true,officialRecords:false,createdAt:clock(),generation:0,exam:null,audit:[],auditHead:zero,revocations:[]};writeAtomic(dir,NAME,seal(key,current),{exclusive:true});}
 }catch(e){fs.closeSync(lockFd);fs.unlinkSync(lock);throw e;}
 function usable(){if(closed||failed)throw Error('Evidence store unavailable');}
 function begin(){usable();if(pending)throw Error('Nested evidence transaction');pending={...current,audit:current.audit.slice(),revocations:current.revocations.slice()};}
 function save(exam){usable();if(!pending||exam?.schema!==1)throw Error('Evidence transaction required');pending.exam=clone(exam);}
 function record(event){usable();if(!pending)throw Error('Evidence transaction required');if(pending.audit.length>=MAX_EVENTS)throw Error('Audit capacity reached');const entry={seq:pending.audit.length+1,prev:pending.auditHead,...eventShape(event)};const hash=digest(JSON.stringify(entry));pending.audit.push({...entry,hash});pending.auditHead=hash;}
 function revoke(subject){usable();if(!pending||!/^synthetic-[a-z-]+$/.test(subject))throw Error('Invalid revocation');if(!pending.revocations.includes(subject))pending.revocations.push(subject);}
 function commit(){usable();if(!pending)throw Error('No evidence transaction');try{if(pending.exam!==current.exam||pending.audit.length!==current.audit.length||pending.revocations.length!==current.revocations.length){pending.generation=current.generation+1;writeAtomic(dir,NAME,seal(key,pending));current=pending;}pending=null;}catch(e){failed=true;pending=null;throw e;}}
 function abort(){pending=null;failed=true;}
 function backup(destination){usable();if(pending)throw Error('Transaction active');const out=privateDir(destination);if(out===dir)throw Error('Backup directory must differ');const raw=readFile(file),verified=verify(key,raw);if(verified.generation!==current.generation||verified.auditHead!==current.auditHead)throw Error('Evidence changed outside writer');writeAtomic(out,NAME,raw,{exclusive:true});return {generation:verified.generation,auditHead:verified.auditHead,sha256:digest(raw)};}
 function close(){if(closed)return;closed=true;fs.closeSync(lockFd);fs.unlinkSync(lock);syncDir(dir);key.fill(0);}
 return Object.freeze({load:()=>{usable();return clone(current.exam)},createdAt:()=>current.createdAt,begin,save,record,revoke,commit,abort,backup,audit:()=>{usable();return clone(current.audit)},revocations:()=>clone(current.revocations),close});
}
export function restoreSyntheticEvidence({backupDirectory,destination,key}={}){
 const src=privateDir(backupDirectory),dest=privateDir(destination);if(src===dest||fs.readdirSync(dest).length)throw Error('Restore requires a new empty private directory');
 const raw=readFile(path.join(src,NAME)),s=verify(key,raw);writeAtomic(dest,NAME,raw,{exclusive:true});return {generation:s.generation,auditHead:s.auditHead,sha256:digest(raw)};
}
