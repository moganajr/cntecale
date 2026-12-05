import assert from 'node:assert/strict';
import {PENDULUM_CASES,PENDULUM_ASSIGNMENTS,newPendulumRoom,pendulumAction,pendulumAnalysis,pendulumAssessment,pendulumStudentState} from '../src/pendulumPractical.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
const steps=lengths=>['ppe','mount',...lengths.flatMap(v=>['length:'+v,'release','measure'])];
for(const [id,c] of Object.entries(PENDULUM_CASES)){const s=newPendulumRoom(id);pendulumAction(s,'measure');assert.equal(s.readings.length,0);for(const step of steps(c.lengths))pendulumAction(s,step);const a=pendulumAnalysis(s);assert.ok(Math.abs(a.gravity-c.g)<.02);assert.ok(s.readings[2].period>s.readings[0].period);assert.equal(s.readings[0].cycles,10);pendulumAction(s,'calculate:'+a.gravity);pendulumAction(s,'record');assert.equal(pendulumAssessment(s).score,100);assert.equal(pendulumStudentState(s).caseId,undefined);pendulumAction(s,'record');assert.equal(s.records.length,1)}
const wrong=newPendulumRoom();for(const step of [...steps([.25,.5,.75]),'calculate:5','record'])pendulumAction(wrong,step);assert.equal(pendulumAssessment(wrong).score,65);
let seq=0;const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>100000,choose:()=>2,id:()=>String(++seq)});
engine.register({id:'pendulum',lab:'pendulum',mode:'examination',durationMinutes:10,attemptLimit:1,assignments:PENDULUM_ASSIGNMENTS,rubric:DEFAULT_RUBRIC});
const a=engine.start('pendulum','student');assert.equal(a.assignment.id,'pendulum-c');const s=newPendulumRoom('pendulum-c');for(const action of steps([.4,.7,1])){pendulumAction(s,action);assert.equal(engine.perform(a.id,{id:action}).feedback,null)}for(const action of ['calculate:'+pendulumAnalysis(s).gravity,'record'])assert.equal(engine.perform(a.id,{id:action}).feedback,null);assert.equal(engine.submit(a.id).assessment.score,100);assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);
console.log('Pendulum passed: three length sets, period-squared fit, gravity estimate and faculty review.');
