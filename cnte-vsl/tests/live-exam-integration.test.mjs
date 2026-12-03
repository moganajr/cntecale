import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
const port=23000+Math.floor(Math.random()*5000),base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['live-server/server.js'],{cwd:fileURLToPath(new URL('..',import.meta.url)),env:{...process.env,HOST:'127.0.0.1',PORT:String(port),LIVE_PREVIEW_KEY:'',VSL_EXAM_STORE:''},stdio:'ignore'});
async function api(path,body,identity){
 const headers={'Content-Type':'application/json'};if(identity)headers.Authorization='Bearer '+identity.token;
 const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)});
 const data=await r.json();assert.ok(r.ok,JSON.stringify(data));return data;
}
try{
 let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(base+'/api/health')).ok;if(ready)break}catch{}await sleep(100)}assert.ok(ready);
 const teacher=await api('/api/rooms',{name:'Exam lecturer',mode:'spatial',spatialLab:'quantitative-chemistry'});
 const room='/api/rooms/'+teacher.room,exam=room+'/exam';
 const student=await api(room+'/join',{name:'Exam student',mode:'spatial'}),peer=await api(room+'/join',{name:'Exam peer',mode:'spatial'});
 assert.equal((await api(exam,undefined,student)).configured,false);
 const configured=await api(exam,{mode:'examination',durationMinutes:1,attemptLimit:1},teacher);assert.equal(configured.config.mode,'examination');
 await api(exam+'/accommodation',{studentId:peer.id,extraMinutes:1},teacher);
 const a=await api(exam+'/start',{},student),other=await api(exam+'/start',{},peer);
 assert.equal(a.attempt.deadlineAt-a.attempt.startedAt,60000);assert.equal(other.attempt.deadlineAt-other.attempt.startedAt,120000);
 for(const actionId of ['ppe','calibrate:50','container','tare','weigh:NaCl:0.584','dissolve','transfer','deliver:20','deliver:20','deliver:20','deliver:20','meniscus:100:true','fill','mix','record']){
  const view=await api(exam+'/action',{actionId},student);assert.equal(view.feedback,null);assert.equal(view.attempt.state.events,undefined);
 }
 assert.equal((await api(exam,undefined,peer)).attempt.state.records.length,0);
 const submitted=await api(exam+'/submit',{},student);assert.equal(submitted.attempt.status,'submitted');assert.equal(submitted.attempt.assessment,undefined);
 const roster=await api(exam,undefined,teacher);const attempt=roster.learners.find(p=>p.id===student.id).attempts[0];assert.equal(attempt.assessment.score,100);
 const reviewed=await api(exam+'/review',{studentId:student.id,attemptId:attempt.id,decision:'approved',comment:'Complete',criteria:{accuracy:100,procedure:100,equipment:100,safety:100,records:100}},teacher);
 assert.equal(reviewed.learners.find(p=>p.id===student.id).attempts[0].review.rubricScore,100);
 assert.equal((await api(exam,undefined,student)).attempt.review.decision,'approved');
 assert.equal((await fetch(base+'/practical-exam.html')).status,200);
 assert.equal((await fetch(base+'/src/practicalExam.js')).status,200);
 // Create a separate untended one-minute attempt; wait for the scheduled expiry.
 const late=await api(room+'/join',{name:'Timer learner',mode:'spatial'});
 const timed=await api(exam+'/start',{},late);
 await sleep(Math.max(0,timed.attempt.deadlineAt-Date.now()+500));
 const expired=await api(exam,undefined,late);assert.equal(expired.attempt.status,'submitted');assert.equal(expired.attempt.submissionReason,'expired');
 console.log('Live examination HTTP integration passed: configuration, accommodation, independent attempts, restricted feedback, complete practical, review and scheduled expiry.');
}finally{server.kill()}
