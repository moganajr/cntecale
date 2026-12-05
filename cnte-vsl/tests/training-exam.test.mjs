import assert from 'node:assert/strict';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
import {SPATIAL_EXAM_ADAPTERS,TRAINING_ASSIGNMENTS,trainingStudentState} from '../live-server/spatialExamAdapters.js';
import {TRAINING_LABS} from '../src/trainingRoomState.js';
let time=100000,seq=0;
const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>time,choose:()=>0,id:()=>String(++seq)});
const correct={'training-engineering':['inspect','opening:32','record','inspect','opening:64','record'],'training-medical':['identify:display','identify:controls','identify:housing','identify:stand'],'training-tvet':['move:0.750:-0.250','rotate:0','fit']};
const incorrect={'training-engineering':['opening:10','record','opening:20','record'],'training-medical':['identify:stand','identify:stand','identify:stand','identify:stand'],'training-tvet':['move:0:0','rotate:90','fit']};
for(const lab of TRAINING_LABS){
 engine.register({id:lab,lab,mode:'examination',durationMinutes:5,attemptLimit:1,assignments:TRAINING_ASSIGNMENTS[lab],rubric:DEFAULT_RUBRIC});
 for(const [name,actions] of [['correct',correct[lab]],['incorrect',incorrect[lab]]]){
  const a=engine.start(lab,name);assert.equal(a.state.examFormal,true);
  const act=id=>{const r=engine.perform(a.id,{id});assert.equal(r.feedback,null);return r.attempt.state};
  assert.throws(()=>act('unknown'),/Virtual action unavailable/);for(const id of actions)act(id);
  const projected=trainingStudentState(engine.inspect(a.id).state);assert.equal(projected.events,undefined);assert.ok(projected.records.length);
  const before=projected.records.length;for(const id of actions)act(id);assert.equal(engine.inspect(a.id).state.records.length,before);
  const result=engine.submit(a.id);assert.equal(result.assessment.passed,name==='correct');if(name==='correct')assert.equal(result.assessment.score,100);else assert.ok(result.assessment.score<100);
  assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,result.assessment.score);assert.throws(()=>act(actions[0]),/locked/);
 }
 const guided=lab+'-guided';engine.register({id:guided,lab,mode:'guided',assignments:TRAINING_ASSIGNMENTS[lab],rubric:DEFAULT_RUBRIC});
 const g=engine.start(guided,'practice');assert.equal(g.state.examFormal,false);for(const id of correct[lab])assert.ok(engine.perform(g.id,{id}).feedback);assert.equal(engine.submit(g.id).assessment.score,100);
}
console.log('Applied Skills examination passed: three correct and three incorrect synthetic responses, guided practice, fixed records, restricted feedback and faculty review.');
