import assert from 'node:assert/strict';
import {ELECTRO_CASES,ELECTRO_ASSIGNMENTS,newElectroRoom,electroAction,electroAnalysis,electroAssessment,electroStudentState} from '../src/electrochemistryPractical.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
const steps=['ppe','ph-check:4','ph-check:7','ec-check','load','ph','ec','clean','load','ph','ec','clean'];
for(const [id,c] of Object.entries(ELECTRO_CASES)){const s=newElectroRoom(id);electroAction(s,'ph');assert.equal(s.ph.length,0);for(const step of steps)electroAction(s,step);assert.equal(electroAnalysis(s).ph.mean,c.ph);assert.equal(electroAnalysis(s).conductivity.mean,c.ec);assert.equal(electroAnalysis(s).ph.halfRange,.04);assert.equal(electroAnalysis(s).conductivity.halfRange,8);electroAction(s,'calculate:'+c.ph+':'+c.ec);electroAction(s,'record');assert.equal(electroAssessment(s).score,100);assert.equal(electroStudentState(s).caseId,undefined);electroAction(s,'record');assert.equal(s.records.length,1)}
const wrong=newElectroRoom();for(const step of [...steps,'calculate:14:4000','record'])electroAction(wrong,step);assert.equal(electroAssessment(wrong).score,80);
let seq=0;const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>100000,choose:()=>2,id:()=>String(++seq)});
engine.register({id:'water-meters',lab:'electrochemistry',mode:'examination',durationMinutes:10,attemptLimit:1,assignments:ELECTRO_ASSIGNMENTS,rubric:DEFAULT_RUBRIC});
const a=engine.start('water-meters','student');assert.equal(a.assignment.id,'water-c');for(const action of [...steps,'calculate:8.1:1120','record'])assert.equal(engine.perform(a.id,{id:action}).feedback,null);assert.equal(engine.submit(a.id).assessment.score,100);assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);
console.log('Electrochemistry passed: three synthetic water cases, paired meter checks, repeatability, calculation, restricted feedback and faculty approval.');
