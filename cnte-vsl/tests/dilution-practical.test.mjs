import assert from 'node:assert/strict';
import {DILUTION_SAMPLES,DILUTION_ASSIGNMENTS,newDilutionRoom,dilutionAction,dilutionAssessment,dilutionAnalysis,requiredAliquot,dilutedConcentration,dilutionStudentState} from '../src/dilutionPractical.js';
import {createPracticalExamEngine} from '../live-server/practicalExamEngine.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
function procedure(sample,aliquot=requiredAliquot(sample.stockM,sample.targetM,sample.finalMl)){
 const actions=['ppe','plan:'+aliquot,'pipette','rinse','aspirate:'+aliquot,'transfer'];let remaining=sample.finalMl-aliquot;
 for(const increment of [20,5,1,.1])while(remaining+1e-6>=increment){actions.push('deliver:'+increment);remaining-=increment}
 return [...actions,'meniscus:'+sample.finalMl+':true','confirm','mix','calculate:'+dilutedConcentration(sample.stockM,aliquot,sample.finalMl).toFixed(5),'record'];
}
for(const [id,sample] of Object.entries(DILUTION_SAMPLES)){
 const s=newDilutionRoom(id);dilutionAction(s,'transfer');assert.equal(s.transferred,false);
 for(const act of procedure(sample))dilutionAction(s,act);
 assert.equal(s.volumeMl,100);assert.equal(dilutionAssessment(s).score,100);assert.equal(dilutionAssessment(s).passed,true);
 const a=dilutionAnalysis(s.records[0]);assert.ok(Math.abs(a.concentration-sample.targetM)<1e-10);assert.ok(a.standardUncertainty>0);
 assert.equal(dilutionStudentState(s).events,undefined);
}
const wrong=newDilutionRoom();for(const act of procedure(DILUTION_SAMPLES['dilution-a'],20))dilutionAction(wrong,act);
assert.equal(dilutionAssessment(wrong).score,70);assert.equal(dilutionAssessment(wrong).passed,false);
const over=newDilutionRoom();for(const act of ['ppe','plan:25','pipette','rinse','aspirate:25','transfer','deliver:20','deliver:20','deliver:20','deliver:20','meniscus:105:true','confirm'])dilutionAction(over,act);assert.equal(over.confirmed,false);
const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,choose:n=>n-1});
engine.register({id:'dilution-exam',lab:'dilution',mode:'examination',durationMinutes:5,attemptLimit:1,assignments:DILUTION_ASSIGNMENTS});
const a=engine.start('dilution-exam','learner');assert.equal(a.assignment.id,'dilution-c');for(const id of procedure(DILUTION_SAMPLES['dilution-c']))assert.equal(engine.perform(a.id,{id}).feedback,null);
assert.equal(engine.submit(a.id).assessment.score,100);
console.log('Dilution practical passed: three variants, conservation model, measurement and overfill gates, uncertainty, rubric and randomized formal adapter.');
