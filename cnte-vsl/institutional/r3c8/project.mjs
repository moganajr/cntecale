import fs from 'node:fs';
import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const zero='0'.repeat(64);
const rooms={C5010001:{cohort:'synthetic-chem-a',lab:'quantitative-chemistry',student:'synthetic-student-a',reviewer:'synthetic-lecturer-a'},C5010002:{cohort:'synthetic-phys-a',lab:'physics',student:'synthetic-student-b',reviewer:'synthetic-lecturer-b'}};
export function project(raw,key){
 if(!Buffer.isBuffer(key)||key.length!==32||Buffer.byteLength(raw)>16*1024*1024)throw Error('Invalid source/key');
 const w=JSON.parse(raw),mac=createHmac('sha256',key).update(w.payload).digest('hex');
 if(typeof w.mac!=='string'||! /^[a-f0-9]{64}$/.test(w.mac)||!timingSafeEqual(Buffer.from(mac,'hex'),Buffer.from(w.mac,'hex')))throw Error('Source authentication failed');
 const s=JSON.parse(w.payload);
 if(s.schema!==1||s.synthetic!==true||s.officialRecords!==false||!Number.isSafeInteger(s.generation)||s.generation<0||!Number.isSafeInteger(s.createdAt)||s.createdAt<=0||!Array.isArray(s.audit)||s.audit.length>10000)throw Error('Invalid source');
 let prev=zero;const auditHashes=[];
 for(const [i,e] of s.audit.entries()){const {hash:h,...entry}=e;if(entry.seq!==i+1||entry.prev!==prev||h!==hash(JSON.stringify(entry)))throw Error('Audit chain invalid');prev=h;auditHashes.push(h);}
 if(prev!==s.auditHead)throw Error('Audit head invalid');
 const records=[],seen=new Set();
 if(s.exam!==null){
  if(s.exam.schema!==1||!Array.isArray(s.exam.engine?.attempts)||!Array.isArray(s.exam.sessions))throw Error('Exam structure invalid');
  const attempts=new Map(s.exam.engine.attempts.map(a=>[a.id,a]));
  if(attempts.size!==s.exam.engine.attempts.length)throw Error('Duplicate attempts');
  for(const session of s.exam.sessions){
   const code=session.room.code,room=rooms[code];
   if(!room||session.config.lab!==room.lab||session.config.id!==code||session.room.teacherName!==room.reviewer||session.room.learners.length!==1||session.room.learners[0].id!==room.student)throw Error('Unexpected synthetic room assignment');
   for(const [student,ids] of session.attempts){
    if(student!==room.student)throw Error('Unexpected student');
    for(const id of ids){
     const a=attempts.get(id);if(!a||seen.has(id)||a.examId!==code||a.lab!==room.lab||! /^[0-9a-f-]{36}$/.test(id))throw Error('Invalid attempt');
     seen.add(id);
     if(a.status!=='reviewed'||a.review?.decision!=='approved')continue;
     if(a.review.facultyId!==room.reviewer||!Number.isFinite(a.assessment?.score)||a.assessment.score<0||a.assessment.score>100||!(a.review.rubricScore===null||Number.isFinite(a.review.rubricScore)&&a.review.rubricScore>=0&&a.review.rubricScore<=100)||!Number.isSafeInteger(a.review.at)||a.review.at<=0)throw Error('Invalid approved evidence');
     records.push({id,cohort:room.cohort,lab:room.lab,student,reviewer:room.reviewer,score:a.assessment.score,rubric:a.review.rubricScore,at:a.review.at,sourceHash:hash(JSON.stringify(a))});
    }
   }
  }
  if(seen.size!==attempts.size)throw Error('Unmapped attempt');
 }
 return {synthetic:true,officialRecords:false,source:'synthetic-r3c8-pilot',createdAt:s.createdAt,generation:s.generation,snapshotHash:hash(raw),auditHashes,records};
}
export function readProjection(file,key){
 const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
 try{const st=fs.fstatSync(fd);if(!st.isFile()||st.mode&0o077||st.size>16*1024*1024)throw Error('Unsafe evidence source');return project(fs.readFileSync(fd,'utf8'),key);}finally{fs.closeSync(fd);}
}
