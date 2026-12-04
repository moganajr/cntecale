import assert from 'node:assert/strict';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
import {SPATIAL_EXAM_ADAPTERS,GEAR_ASSIGNMENTS,gearStudentState} from '../live-server/spatialExamAdapters.js';
import {GEAR_PARTS,GEAR_DOCK} from '../src/gearRoomState.js';
let time=100000,seq=0;
const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>time,choose:()=>0,id:()=>String(++seq)});
for(const assignment of GEAR_ASSIGNMENTS){
 engine.register({id:assignment.id,lab:'engineering',mode:'examination',durationMinutes:5,attemptLimit:1,assignments:[assignment],rubric:DEFAULT_RUBRIC});
 const a=engine.start(assignment.id,'learner'),action=(id,text)=>{const r=engine.perform(a.id,{id,text});assert.equal(r.feedback,null);return r.attempt.state};
 assert.throws(()=>action('fault'),/assigned virtual challenge is fixed/);assert.throws(()=>action('precision'),/assigned virtual challenge is fixed/);
 const fault=assignment.id==='gear-fault',precision=assignment.id==='gear-precision';
 assert.equal(a.state.faultMode,fault);assert.equal(a.state.precisionMode,precision);action('safety');
 if(!fault)for(const part of GEAR_PARTS){action(part);action('bench');if(precision){const [x,z]=GEAR_DOCK[part];action('align:'+x+':'+z+':0');action('fit')}}
 const trial=()=>{action('test');for(let i=0;i<8;i++)action('turn');action('record');action('stop')};
 trial();
 if(fault){action('inspect');action('diagnoseInput');assert.equal(engine.inspect(a.id).state.diagnosed,false);action('diagnose');action('driven');action('store');action('spare');action('bench');trial()}
 const note='The measured virtual revolutions demonstrate a consistent model relationship.';
 assert.throws(()=>action('notes','x'.repeat(2001)),/2000/);action('notes',note);
 const projected=gearStudentState(engine.inspect(a.id).state);assert.equal(projected.notes,note);assert.equal(projected.events,undefined);
 const result=engine.submit(a.id);assert.equal(result.assessment.score,100);assert.equal(result.assessment.passed,true);
 assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);
 assert.throws(()=>action('turn'),/locked/);
}
console.log('Mechanical examination passed: all three fixed synthetic assignments, restricted feedback, saved interpretation, 100/100 and locked review.');
