import assert from 'node:assert/strict';
import {REFRACTOMETRY_CASES,REFRACTOMETRY_ASSIGNMENTS,newRefractometryRoom,refractometryAction,refractometryAssessment,refractometryAnalysis,refractometryStudentState} from '../src/refractometryPractical.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
const steps=['ppe','zero','standard','load','measure','clean','load','measure','clean'];
for(const [i,id] of Object.keys(REFRACTOMETRY_CASES).entries()){
 const s=newRefractometryRoom(id);refractometryAction(s,'measure');assert.equal(s.readings.length,0);
 for(const a of steps)refractometryAction(s,a);
 const analysis=refractometryAnalysis(s);assert.equal(analysis.concentration,[5,12,18][i]);assert.equal(analysis.halfRange,.2);
 refractometryAction(s,'calculate:'+analysis.concentration);refractometryAction(s,'record');assert.equal(refractometryAssessment(s).score,100);
 refractometryAction(s,'record');assert.equal(s.records.length,1);assert.equal(refractometryStudentState(s).caseId,undefined);assert.equal(refractometryStudentState(s).events,undefined);
}
const wrong=newRefractometryRoom();for(const a of [...steps,'calculate:19','record'])refractometryAction(wrong,a);assert.equal(refractometryAssessment(wrong).score,75);assert.equal(refractometryAssessment(wrong).passed,false);
let seq=0;const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>100000,choose:()=>2,id:()=>String(++seq)});
engine.register({id:'optical',lab:'refractometry',mode:'examination',durationMinutes:10,attemptLimit:1,assignments:REFRACTOMETRY_ASSIGNMENTS,rubric:DEFAULT_RUBRIC});
const a=engine.start('optical','student');assert.equal(a.assignment.id,'sucrose-c');for(const action of [...steps,'calculate:18','record'])assert.equal(engine.perform(a.id,{id:action}).feedback,null);assert.equal(engine.submit(a.id).assessment.score,100);assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);assert.throws(()=>engine.perform(a.id,{id:'measure'}),/locked/);
console.log('Refractometry passed: three synthetic samples, calibration, repeatability, calculation, cleanup, restricted formal feedback and faculty approval.');
