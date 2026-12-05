import assert from 'node:assert/strict';
import {CHROMA_CASES,CHROMA_ASSIGNMENTS,newChromaRoom,chromaAction,chromaAnalysis,chromaAssessment,chromaStudentState} from '../src/chromatographyPractical.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
const steps=['ppe','baseline','spot','load','develop','develop','develop','develop','mark'];
for(const [id,c] of Object.entries(CHROMA_CASES)){const s=newChromaRoom(id);chromaAction(s,'develop');assert.equal(s.front,0);for(const step of steps)chromaAction(s,step);assert.deepEqual(chromaAnalysis(s).rf,c);chromaAction(s,'measure:8:'+s.bands.join(':'));chromaAction(s,'calculate:'+c.join(':'));chromaAction(s,'record');assert.equal(chromaAssessment(s).score,100);assert.equal(chromaStudentState(s).caseId,undefined);chromaAction(s,'record');assert.equal(s.records.length,1)}
const wrong=newChromaRoom();for(const step of [...steps,'measure:8:1:3','calculate:0.1:0.2','record'])chromaAction(wrong,step);assert.equal(chromaAssessment(wrong).score,60);
let seq=0;const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>100000,choose:()=>2,id:()=>String(++seq)});
engine.register({id:'paper',lab:'chromatography',mode:'examination',durationMinutes:10,attemptLimit:1,assignments:CHROMA_ASSIGNMENTS,rubric:DEFAULT_RUBRIC});
const a=engine.start('paper','student');assert.equal(a.assignment.id,'color-c');for(const action of [...steps,'measure:8:1:7','calculate:0.125:0.875','record'])assert.equal(engine.perform(a.id,{id:action}).feedback,null);assert.equal(engine.submit(a.id).assessment.score,100);assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);
console.log('Chromatography passed: three synthetic mixtures, staged separation, migration measurements, Rf, restricted feedback and faculty approval.');
