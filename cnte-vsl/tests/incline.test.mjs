import assert from 'node:assert/strict';
import {INCLINE_CASES,INCLINE_ASSIGNMENTS,newInclineRoom,inclineAction,inclineAnalysis,inclineAssessment,inclineStudentState} from '../src/inclinePractical.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
const steps=angles=>['ppe','mount',...angles.flatMap(v=>['slope:'+v,'release','measure'])];
for(const [id,angles] of Object.entries(INCLINE_CASES)){const s=newInclineRoom(id);inclineAction(s,'measure');assert.equal(s.readings.length,0);for(const step of steps(angles))inclineAction(s,step);const a=inclineAnalysis(s);assert.ok(a.acceleration[1]>a.acceleration[0]);assert.ok(Math.abs(a.acceleration[0]-9.81*Math.sin(angles[0]*Math.PI/180))<.01);assert.equal(s.readings[0].points.length,5);assert.equal(s.readings[0].points.at(-1).s,1);inclineAction(s,'calculate:'+a.acceleration.join(':'));inclineAction(s,'record');assert.equal(inclineAssessment(s).score,100);assert.equal(inclineStudentState(s).caseId,undefined);inclineAction(s,'record');assert.equal(s.records.length,1)}
const wrong=newInclineRoom();for(const step of [...steps([10,20]),'calculate:0:0','record'])inclineAction(wrong,step);assert.equal(inclineAssessment(wrong).score,70);
const early=newInclineRoom();for(const step of ['ppe','mount','slope:30','release'])inclineAction(early,step);assert.equal(early.run,null);
let seq=0;const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>100000,choose:()=>2,id:()=>String(++seq)});
engine.register({id:'incline',lab:'incline',mode:'examination',durationMinutes:10,attemptLimit:1,assignments:INCLINE_ASSIGNMENTS,rubric:DEFAULT_RUBRIC});
const a=engine.start('incline','student');assert.equal(a.assignment.id,'ramp-c');const s=newInclineRoom('ramp-c');for(const action of steps([20,30])){inclineAction(s,action);assert.equal(engine.perform(a.id,{id:action}).feedback,null)}for(const action of ['calculate:'+inclineAnalysis(s).acceleration.join(':'),'record'])assert.equal(engine.perform(a.id,{id:action}).feedback,null);assert.equal(engine.submit(a.id).assessment.score,100);assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);
console.log('Incline passed: three slope pairs, ideal motion traces, acceleration estimates and faculty review.');
