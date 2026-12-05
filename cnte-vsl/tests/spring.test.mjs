import assert from 'node:assert/strict';
import {SPRING_CASES,SPRING_ASSIGNMENTS,newSpringRoom,springAction,springAnalysis,springAssessment,springStudentState} from '../src/springPractical.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
const steps=['ppe','mount','zero',...[1,2,3].flatMap(v=>['force:'+v,'measure','clean'])];
for(const [id,k] of Object.entries(SPRING_CASES)){const s=newSpringRoom(id);springAction(s,'measure');assert.equal(s.readings.length,0);for(const step of steps)springAction(s,step);const a=springAnalysis(s);assert.ok(Math.abs(a.constant-k)<.05);assert.ok(Math.abs(a.energy-4.5/k)<.001);assert.equal(s.cleared,3);springAction(s,'calculate:'+a.constant+':'+a.energy);springAction(s,'record');assert.equal(springAssessment(s).score,100);assert.equal(springStudentState(s).caseId,undefined);springAction(s,'record');assert.equal(s.records.length,1)}
const wrong=newSpringRoom();for(const step of [...steps,'calculate:5:0','record'])springAction(wrong,step);assert.equal(springAssessment(wrong).score,65);
const early=newSpringRoom();for(const step of ['ppe','mount','zero','force:3'])springAction(early,step);assert.equal(early.force,null);
let seq=0;const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>100000,choose:()=>2,id:()=>String(++seq)});
engine.register({id:'spring',lab:'spring',mode:'examination',durationMinutes:10,attemptLimit:1,assignments:SPRING_ASSIGNMENTS,rubric:DEFAULT_RUBRIC});
const a=engine.start('spring','student');assert.equal(a.assignment.id,'spring-c');const s=newSpringRoom('spring-c');for(const action of steps){springAction(s,action);assert.equal(engine.perform(a.id,{id:action}).feedback,null)}for(const action of ['calculate:'+springAnalysis(s).constant+':'+springAnalysis(s).energy,'record'])assert.equal(engine.perform(a.id,{id:action}).feedback,null);assert.equal(engine.submit(a.id).assessment.score,100);assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);
console.log('Spring passed: three synthetic stiffness cases, unloaded reference, force-extension fit, energy and faculty review.');
