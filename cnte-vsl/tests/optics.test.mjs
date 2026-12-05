import assert from 'node:assert/strict';
import {OPTICS_CASES,OPTICS_ASSIGNMENTS,newOpticsRoom,opticsAction,opticsAnalysis,opticsAssessment,opticsStudentState} from '../src/opticsPractical.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
const steps=f=>['ppe','mount',... [30,40].flatMap(u=>['object:'+u,'screen:'+(u*f/(u-f)).toFixed(1),'measure'])];
for(const [id,c] of Object.entries(OPTICS_CASES)){const s=newOpticsRoom(id);opticsAction(s,'measure');assert.equal(s.readings.length,0);for(const step of steps(c.f))opticsAction(s,step);const a=opticsAnalysis(s);assert.ok(Math.abs(a.focalLength-c.f)<.05);assert.ok(Math.abs(s.rayEnds[0]-s.rayEnds[1])<.02);opticsAction(s,'calculate:'+a.focalLength+':'+a.magnification);opticsAction(s,'record');assert.equal(opticsAssessment(s).score,100);assert.equal(opticsStudentState(s).caseId,undefined);opticsAction(s,'record');assert.equal(s.records.length,1)}
const wrong=newOpticsRoom();for(const step of [...steps(8),'calculate:20:3','record'])opticsAction(wrong,step);assert.equal(opticsAssessment(wrong).score,70);
const off=newOpticsRoom();for(const step of ['ppe','mount','object:30','screen:50','measure'])opticsAction(off,step);assert.equal(off.readings.length,0);
let seq=0;const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>100000,choose:()=>2,id:()=>String(++seq)});
engine.register({id:'optics',lab:'optics',mode:'examination',durationMinutes:10,attemptLimit:1,assignments:OPTICS_ASSIGNMENTS,rubric:DEFAULT_RUBRIC});
const a=engine.start('optics','student');assert.equal(a.assignment.id,'mirror-a');for(const action of [...steps(12),'calculate:12:0.667','record'])assert.equal(engine.perform(a.id,{id:action}).feedback,null);assert.equal(engine.submit(a.id).assessment.score,100);assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);
console.log('Optics passed: two lenses and a concave mirror, ray convergence, focus, focal length, magnification and faculty review.');
