import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {mkdtemp,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const root=fileURLToPath(new URL('..',import.meta.url)),port=20000+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
const dir=await mkdtemp(join(tmpdir(),'cnte-exam-recovery-')),store=join(dir,'records.json');
let server;
async function stop(){if(server&&server.exitCode===null&&server.signalCode===null){const done=once(server,'exit');server.kill();await done}server=null}
async function start(){server=spawn(process.execPath,['live-server/server.js'],{cwd:root,env:{...process.env,HOST:'127.0.0.1',PORT:String(port),LIVE_PREVIEW_KEY:'',VSL_EXAM_STORE:store},stdio:'ignore'});for(let i=0;i<100;i++){try{if((await fetch(base+'/api/health')).ok)return}catch{}await sleep(100)}throw Error('Server unavailable')}
async function api(path,body,identity){
 const headers={'Content-Type':'application/json'};if(identity)headers.Authorization='Bearer '+identity.token;
 const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)});const data=await r.json();assert.ok(r.ok,JSON.stringify(data));return data;
}
try{
 await start();
 const lecturer=await api('/api/rooms',{name:'Recovery lecturer',mode:'spatial',spatialLab:'quantitative-chemistry'});
 const room='/api/rooms/'+lecturer.room,exam=room+'/exam';
 const student=await api(room+'/join',{name:'Recovery student',mode:'spatial'});
 await api(exam,{mode:'examination',durationMinutes:15,attemptLimit:1},lecturer);
 const peer=await api(room+'/join',{name:'Recovery peer',mode:'spatial'});
 const initial=await api(exam+'/start',{},student);
 const peerAttempt=await api(exam+'/start',{},peer);
 const densityTeacher=await api('/api/rooms',{name:'Density recovery lecturer',mode:'spatial',spatialLab:'quantitative-chemistry'}),densityRoom='/api/rooms/'+densityTeacher.room,densityExam=densityRoom+'/exam';
 const densityLearner=await api(densityRoom+'/join',{name:'Density recovery learner',mode:'spatial'});
 await api(densityExam,{activity:'density',mode:'examination',durationMinutes:15,attemptLimit:1},densityTeacher);
 const densityAttempt=await api(densityExam+'/start',{},densityLearner);await api(densityExam+'/action',{actionId:'ppe'},densityLearner);
 const dilutionTeacher=await api('/api/rooms',{name:'Dilution recovery lecturer',mode:'spatial',spatialLab:'quantitative-chemistry'}),dilutionRoom='/api/rooms/'+dilutionTeacher.room,dilutionExam=dilutionRoom+'/exam';
 const dilutionLearner=await api(dilutionRoom+'/join',{name:'Dilution recovery learner',mode:'spatial'});
 await api(dilutionExam,{activity:'dilution',mode:'examination',durationMinutes:15,attemptLimit:1},dilutionTeacher);
 const dilutionAttempt=await api(dilutionExam+'/start',{},dilutionLearner);await api(dilutionExam+'/action',{actionId:'ppe'},dilutionLearner);
 const titreTeacher=await api('/api/rooms',{name:'Titration recovery lecturer',mode:'spatial',spatialLab:'quantitative-chemistry'}),titreRoom='/api/rooms/'+titreTeacher.room,titreExam=titreRoom+'/exam';
 const titreLearner=await api(titreRoom+'/join',{name:'Titration recovery learner',mode:'spatial'});
 await api(titreExam,{activity:'advanced-titration',mode:'examination',durationMinutes:15,attemptLimit:1},titreTeacher);
 const titreAttempt=await api(titreExam+'/start',{},titreLearner);await api(titreExam+'/action',{actionId:'safety'},titreLearner);
 const thermalTeacher=await api('/api/rooms',{name:'Thermal recovery lecturer',mode:'spatial',spatialLab:'quantitative-chemistry'}),thermalRoom='/api/rooms/'+thermalTeacher.room,thermalExam=thermalRoom+'/exam';
 const thermalLearner=await api(thermalRoom+'/join',{name:'Thermal recovery learner',mode:'spatial'});
 await api(thermalExam,{activity:'thermal',mode:'examination',durationMinutes:15,attemptLimit:1},thermalTeacher);
 const thermalAttempt=await api(thermalExam+'/start',{},thermalLearner);await api(thermalExam+'/action',{actionId:'ppe'},thermalLearner);
 await api(exam+'/action',{actionId:'ppe'},student);
 await api(exam+'/action',{actionId:'calibrate:50'},student);
 const saved=await readFile(store,'utf8');
 for(const identity of [lecturer,student,peer])assert.equal(saved.includes(identity.token),false);
 await stop();await start();
 const recoveredThermal=await api(thermalExam,undefined,thermalLearner);assert.equal(recoveredThermal.laboratory,'thermal');assert.equal(recoveredThermal.attempt.id,thermalAttempt.attempt.id);assert.equal(recoveredThermal.attempt.state.ppe,true);
 const recoveredTitre=await api(titreExam,undefined,titreLearner);assert.equal(recoveredTitre.laboratory,'advanced-titration');assert.equal(recoveredTitre.attempt.id,titreAttempt.attempt.id);assert.equal(recoveredTitre.attempt.state.trial.ppe,true);
 const recoveredDilution=await api(dilutionExam,undefined,dilutionLearner);assert.equal(recoveredDilution.laboratory,'dilution');assert.equal(recoveredDilution.attempt.id,dilutionAttempt.attempt.id);assert.equal(recoveredDilution.attempt.state.ppe,true);
 const recoveredDensity=await api(densityExam,undefined,densityLearner);assert.equal(recoveredDensity.laboratory,'density');assert.equal(recoveredDensity.attempt.id,densityAttempt.attempt.id);assert.equal(recoveredDensity.attempt.state.ppe,true);
 const recovered=await api(exam,undefined,student);
 assert.equal(recovered.persistent,true);assert.equal(recovered.attempt.id,initial.attempt.id);assert.equal(recovered.attempt.deadlineAt,initial.attempt.deadlineAt);
 assert.equal(recovered.attempt.state.calibrated,true);assert.equal((await api(exam,undefined,peer)).attempt.id,peerAttempt.attempt.id);
 for(const actionId of ['container','tare','weigh:NaCl:0.584','dissolve','transfer','deliver:20','deliver:20','deliver:20','deliver:20','meniscus:100:true','fill','mix','record'])await api(exam+'/action',{actionId},student);
 const submission=await api(exam+'/submit',{},student);assert.equal(submission.attempt.status,'submitted');
 assert.equal((await api(exam+'/report',undefined,student)).records.length,0);
 const teacher=await api(exam,undefined,lecturer),attempt=teacher.learners.find(u=>u.id===student.id).attempts[0];
 assert.equal(attempt.assessment.score,100);
 await api(exam+'/review',{studentId:student.id,attemptId:attempt.id,decision:'approved',comment:'Verified pilot'},lecturer);
 await stop();await start();
 const approved=await api(exam+'/report',undefined,student);
 assert.equal(approved.records.length,1);assert.equal(approved.records[0].assessment.score,100);assert.equal(approved.records[0].review.decision,'approved');
 assert.equal((await api(exam+'/report',undefined,peer)).records.length,0);
 const recoveredTeacher=await api(exam,undefined,lecturer),savedAttempt=recoveredTeacher.learners.find(u=>u.id===student.id).attempts[0];
 assert.equal(savedAttempt.audit.at(-1).type,'reviewed');assert.equal(savedAttempt.audit.length,attempt.audit.length+1);
 assert.equal((await api(exam+'/report',undefined,lecturer)).records.length,1);
 console.log('Persistent examination recovery passed: active state, original deadline, roster, approved score, audit and role-scoped export across two server restarts.');
}finally{await stop()}
