import assert from 'node:assert/strict';
import {INDUCTION_CASES,INDUCTION_ASSIGNMENTS,newInductionRoom,inductionAction,inductionAnalysis,inductionAssessment,inductionStudentState} from '../src/inductionPractical.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
const steps=['ppe','mount','zero',...['slow','fast','reverse'].flatMap(v=>['mode:'+v,'release','measure'])];
for(const [id,c] of Object.entries(INDUCTION_CASES)){const s=newInductionRoom(id);inductionAction(s,'measure');assert.equal(s.readings.length,0);for(const step of steps)inductionAction(s,step);const a=inductionAnalysis(s);assert.equal(a.linkage,c);assert.equal(a.halfRange,0);assert.equal(s.readings[1].voltage,2*s.readings[0].voltage);assert.equal(s.readings[2].voltage,-s.readings[1].voltage);inductionAction(s,'calculate:'+a.linkage);inductionAction(s,'record');assert.equal(inductionAssessment(s).score,100);assert.equal(inductionStudentState(s).caseId,undefined);inductionAction(s,'record');assert.equal(s.records.length,1)}
const wrong=newInductionRoom();for(const step of [...steps,'calculate:9','record'])inductionAction(wrong,step);assert.equal(inductionAssessment(wrong).score,75);
let seq=0;const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>100000,choose:()=>2,id:()=>String(++seq)});
engine.register({id:'induction',lab:'induction',mode:'examination',durationMinutes:10,attemptLimit:1,assignments:INDUCTION_ASSIGNMENTS,rubric:DEFAULT_RUBRIC});
const a=engine.start('induction','student');assert.equal(a.assignment.id,'coil-c');for(const action of [...steps,'calculate:4','record'])assert.equal(engine.perform(a.id,{id:action}).feedback,null);assert.equal(engine.submit(a.id).assessment.score,100);assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);
console.log('Induction passed: three synthetic coils, stationary reference, speed and sign comparisons, flux linkage and faculty review.');
