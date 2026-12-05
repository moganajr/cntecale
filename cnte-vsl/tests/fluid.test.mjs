import assert from 'node:assert/strict';
import {FLUID_CASES,FLUID_ASSIGNMENTS,newFluidRoom,fluidAction,fluidAnalysis,fluidAssessment,fluidStudentState} from '../src/fluidPractical.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
const steps=['ppe','mount',...[.1,.2,.3].flatMap(v=>['depth:'+v,'measure']),...[100,200].flatMap(v=>['volume:'+v,'float'])];
for(const [id,c] of Object.entries(FLUID_CASES)){const s=newFluidRoom(id);fluidAction(s,'measure');assert.equal(s.pressure.length,0);for(const step of steps)fluidAction(s,step);const a=fluidAnalysis(s);assert.equal(a.density,c);assert.ok(Math.abs(a.predictedForce-a.observedForce)<.0001);assert.equal(s.buoyancy[1].force,s.buoyancy[0].force*2);fluidAction(s,'calculate:'+a.density+':'+a.predictedForce);fluidAction(s,'record');assert.equal(fluidAssessment(s).score,100);assert.equal(fluidStudentState(s).caseId,undefined);fluidAction(s,'record');assert.equal(s.records.length,1)}
const wrong=newFluidRoom();for(const step of [...steps,'calculate:0:0','record'])fluidAction(wrong,step);assert.equal(fluidAssessment(wrong).score,70);
let seq=0;const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>100000,choose:()=>2,id:()=>String(++seq)});
engine.register({id:'fluid',lab:'fluid',mode:'examination',durationMinutes:10,attemptLimit:1,assignments:FLUID_ASSIGNMENTS,rubric:DEFAULT_RUBRIC});
const a=engine.start('fluid','student');assert.equal(a.assignment.id,'fluid-c');const s=newFluidRoom('fluid-c');for(const action of steps){fluidAction(s,action);assert.equal(engine.perform(a.id,{id:action}).feedback,null)}for(const action of ['calculate:'+fluidAnalysis(s).density+':'+fluidAnalysis(s).predictedForce,'record'])assert.equal(engine.perform(a.id,{id:action}).feedback,null);assert.equal(engine.submit(a.id).assessment.score,100);assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);
console.log('Fluid passed: three synthetic liquids, pressure-depth fit, displaced volume, Archimedes comparison and faculty review.');
