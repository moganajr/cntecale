import assert from 'node:assert/strict';
import {SPECTRO_CASES,SPECTRO_ASSIGNMENTS,newSpectroRoom,spectroAction,spectroAnalysis,spectroAssessment,spectroStudentState} from '../src/spectrophotometryPractical.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
const steps=['ppe','scan','wave:520','zero','standard:2','standard:4','standard:8','load','measure','clean','load','measure','clean'];
for(const [id,c] of Object.entries(SPECTRO_CASES)){const s=newSpectroRoom(id);spectroAction(s,'measure');assert.equal(s.readings.length,0);for(const step of steps)spectroAction(s,step);assert.equal(spectroAnalysis(s).concentration,c);assert.equal(spectroAnalysis(s).slope,.08);spectroAction(s,'calculate:'+c);spectroAction(s,'record');assert.equal(spectroAssessment(s).score,100);assert.equal(spectroStudentState(s).caseId,undefined);spectroAction(s,'record');assert.equal(s.records.length,1)}
const wrong=newSpectroRoom();for(const step of [...steps.map(v=>v==='wave:520'?'wave:650':v),'calculate:3','record'])spectroAction(wrong,step);assert.equal(spectroAssessment(wrong).score,90);
let seq=0;const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>100000,choose:()=>2,id:()=>String(++seq)});
engine.register({id:'optical',lab:'spectrophotometry',mode:'examination',durationMinutes:10,attemptLimit:1,assignments:SPECTRO_ASSIGNMENTS,rubric:DEFAULT_RUBRIC});
const a=engine.start('optical','student');assert.equal(a.assignment.id,'dye-c');for(const action of [...steps,'calculate:7','record'])assert.equal(engine.perform(a.id,{id:action}).feedback,null);assert.equal(engine.submit(a.id).assessment.score,100);assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);
console.log('Spectrophotometry passed: wavelength comparison, three calibration samples, repeated observations, restricted formal feedback and faculty approval.');
