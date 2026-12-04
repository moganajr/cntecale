import assert from 'node:assert/strict';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
import {SPATIAL_EXAM_ADAPTERS,IRRIGATION_ASSIGNMENTS,irrigationStudentState} from '../live-server/spatialExamAdapters.js';
import {IRR_PARTS} from '../src/irrigationRoomState.js';
let time=100000,seq=0;
const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>time,choose:()=>0,id:()=>String(++seq)});
for(const assignment of IRRIGATION_ASSIGNMENTS){
 engine.register({id:assignment.id,lab:'irrigation',mode:'examination',durationMinutes:5,attemptLimit:1,assignments:[assignment],rubric:DEFAULT_RUBRIC});
 const a=engine.start(assignment.id,'learner'),action=(id,text)=>{const r=engine.perform(a.id,{id,text});assert.equal(r.feedback,null);return r.attempt.state};
 const fault=assignment.id==='irrigation-restriction';assert.equal(a.state.faultMode,fault);
 assert.throws(()=>action('fault'),/assigned virtual challenge is fixed/);
 assert.throws(()=>action('start'),/Virtual action unavailable/);
 action('safety');for(const part of IRR_PARTS){action(part);action('bench')}
 const trial=()=>{action('start');assert.throws(()=>action('record'),/Virtual action unavailable/);time+=2500;assert.equal(engine.inspect(a.id).state.elapsed,2.5);time+=2500;const state=engine.inspect(a.id).state;assert.equal(state.elapsed,5);assert.equal(state.flow,null);action('record');assert.throws(()=>action('record'),/Virtual action unavailable/)};
 trial();
 if(fault){action('inspect');action('diagnoseValve');assert.equal(engine.inspect(a.id).state.diagnosed,false);action('diagnose');action('insert');action('store');action('spare');action('bench');action('drain');trial()}
 else {action('drain');action('high');trial()}
 const note='The collected volume increased at the same duration in the synthetic model.';
 assert.throws(()=>action('notes','x'.repeat(2001)),/2000/);action('notes',note);
 const projected=irrigationStudentState(engine.inspect(a.id).state);assert.equal(projected.notes,note);assert.equal(projected.events,undefined);assert.equal(projected.flowAt,undefined);assert.equal(projected.records.length,2);assert.equal(projected.records[1].volume,2*projected.records[0].volume);
 const result=engine.submit(a.id);assert.equal(result.assessment.score,100);assert.equal(result.assessment.passed,true);
 assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);assert.throws(()=>action('start'),/locked/);
}
console.log('Irrigation examination passed: both synthetic assignments, server timing, restricted feedback, interpretation, 100/100 and locked review.');
