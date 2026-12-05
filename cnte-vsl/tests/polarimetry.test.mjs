import assert from 'node:assert/strict';
import {POLAR_CASES,POLAR_ASSIGNMENTS,newPolarRoom,polarAction,polarAnalysis,polarAssessment,polarStudentState} from '../src/polarimetryPractical.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
const steps=c=>['ppe','blank','angle:2','measure','clean','reference','angle:7','measure','clean','load','angle:'+(2+c*.5-.1).toFixed(1),'measure','clean','load','angle:'+(2+c*.5+.1).toFixed(1),'measure','clean'];
for(const [id,c] of Object.entries(POLAR_CASES)){const s=newPolarRoom(id);polarAction(s,'measure');assert.equal(s.readings.length,0);for(const step of steps(c))polarAction(s,step);assert.equal(polarAnalysis(s).concentration,c);assert.equal(polarAnalysis(s).halfRange,.2);polarAction(s,'calculate:'+c);polarAction(s,'record');assert.equal(polarAssessment(s).score,100);assert.equal(polarStudentState(s).caseId,undefined);polarAction(s,'record');assert.equal(s.records.length,1)}
const wrong=newPolarRoom();for(const step of [...steps(4),'calculate:19','record'])polarAction(wrong,step);assert.equal(polarAssessment(wrong).score,75);
const off=newPolarRoom();for(const step of ['ppe','blank','angle:15','measure'])polarAction(off,step);assert.equal(off.blank,null);
let seq=0;const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>100000,choose:()=>2,id:()=>String(++seq)});
engine.register({id:'polar',lab:'polarimetry',mode:'examination',durationMinutes:10,attemptLimit:1,assignments:POLAR_ASSIGNMENTS,rubric:DEFAULT_RUBRIC});
const a=engine.start('polar','student');assert.equal(a.assignment.id,'sugar-c');for(const action of [...steps(18),'calculate:18','record'])assert.equal(engine.perform(a.id,{id:action}).feedback,null);assert.equal(engine.submit(a.id).assessment.score,100);assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);
console.log('Polarimetry passed: three synthetic samples, angle minima, calibration, repeated readings and formal faculty review.');
