import assert from 'node:assert/strict';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
import {SPATIAL_EXAM_ADAPTERS,WATER_ASSIGNMENTS,waterStudentState} from '../live-server/spatialExamAdapters.js';
let time=100000,seq=0;
const setup=()=>createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>time,choose:()=>0,id:()=>String(++seq)});
const engine=setup();
for(const assignment of WATER_ASSIGNMENTS){
 engine.register({id:assignment.id,lab:'water',mode:'examination',durationMinutes:5,attemptLimit:1,assignments:[assignment],rubric:DEFAULT_RUBRIC});
 const a=engine.start(assignment.id,'learner'),target=a.state.targetMl;
 const action=id=>{const r=engine.perform(a.id,{id});assert.equal(r.feedback,null);return r.attempt.state};
 const wait=ms=>{time+=ms;engine.tick();return engine.inspect(a.id).state};
 assert.throws(()=>action('target:30'),/assigned target is fixed/);
 for(const id of ['cylinder','bench','beaker','water'])action(id);
 assert.equal(wait(4000).beakerMl,100);
 action('pour');const measured=wait(target*40);assert.equal(measured.cylinderMl,target);
 action('stop');action('mark:'+target);action('notebook');
 const projected=waterStudentState(engine.inspect(a.id).state);assert.equal(projected.records[0].observed,target);assert.equal(projected.records[0].correct,undefined);assert.equal(projected.events,undefined);
 if(target<100){action('sink');assert.equal(wait(2000).beakerMl,0)}
 action('storage');action('cylinder');action('sink');assert.equal(wait(2000).cylinderMl,0);action('storage');
 const result=engine.submit(a.id);assert.equal(result.assessment.score,100);assert.equal(result.state.flow,null);
 assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);
 assert.equal(waterStudentState(result.state,true).records[0].correct,true);
}
engine.register({id:'expiry-water',lab:'water',mode:'examination',durationMinutes:1,attemptLimit:1,assignments:[WATER_ASSIGNMENTS[0]]});
const a=engine.start('expiry-water','learner');engine.perform(a.id,{id:'beaker'});time=a.deadlineAt-500;engine.perform(a.id,{id:'water'});
const snapshot=engine.snapshot();time=a.deadlineAt+1000;
const restored=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>time,restored:snapshot});
restored.tick();const expired=restored.inspect(a.id);assert.equal(expired.state.beakerMl,12.5);assert.equal(expired.state.flow,null);assert.equal(expired.submittedAt,a.deadlineAt);
console.log('Water examination passed: all four assignments scored 100/100, authoritative flow, restricted student projection, cleanup, review and restored deadline cutoff.');
