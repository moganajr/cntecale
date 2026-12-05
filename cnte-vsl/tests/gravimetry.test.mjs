import assert from 'node:assert/strict';
import {GRAV_CASES,GRAV_ASSIGNMENTS,newGravRoom,gravAction,gravAnalysis,gravAssessment,gravStudentState} from '../src/gravimetryPractical.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
const steps=['ppe','reference','container','tare','load','measure','advance','measure','advance','measure','advance','measure'];
for(const [id,c] of Object.entries(GRAV_CASES)){const s=newGravRoom(id);gravAction(s,'measure');assert.equal(s.wet,null);for(const step of steps)gravAction(s,step);assert.equal(gravAnalysis(s).percentage,c);assert.equal(gravAnalysis(s).lastChange,.005);assert.ok(gravAnalysis(s).resolutionUncertainty>0&&gravAnalysis(s).resolutionUncertainty<.01);gravAction(s,'calculate:'+c);gravAction(s,'record');assert.equal(gravAssessment(s).score,100);assert.equal(gravStudentState(s).caseId,undefined);gravAction(s,'record');assert.equal(s.records.length,1)}
const wrong=newGravRoom();for(const step of [...steps,'calculate:99','record'])gravAction(wrong,step);assert.equal(gravAssessment(wrong).score,85);
const early=newGravRoom();for(const step of ['ppe','reference','container','tare','load','measure','advance','advance'])gravAction(early,step);assert.equal(early.stage,1);
let seq=0;const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>100000,choose:()=>2,id:()=>String(++seq)});
engine.register({id:'grav',lab:'gravimetry',mode:'examination',durationMinutes:10,attemptLimit:1,assignments:GRAV_ASSIGNMENTS,rubric:DEFAULT_RUBRIC});
const a=engine.start('grav','student');assert.equal(a.assignment.id,'mass-c');for(const action of [...steps,'calculate:35','record'])assert.equal(engine.perform(a.id,{id:action}).feedback,null);assert.equal(engine.submit(a.id).assessment.score,100);assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);
console.log('Gravimetry passed: three synthetic samples, balance checks, staged stable readings, mass loss and formal faculty review.');
