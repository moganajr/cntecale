import assert from 'node:assert/strict';
import {DENSITY_SAMPLES,DENSITY_ASSIGNMENTS,newDensityRoom,densityAction,densityAssessment,densityAnalysis,densityStudentState} from '../src/densityPractical.js';
import {createPracticalExamEngine} from '../live-server/practicalExamEngine.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
for(const [id,sample] of Object.entries(DENSITY_SAMPLES)){
 const s=newDensityRoom(id);densityAction(s,'collect');assert.equal(s.collected,false);
 for(const action of ['ppe','calibrate:50','container','tare','collect','weigh'])densityAction(s,action);
 assert.equal(s.massG,sample.massG);assert.equal(s.volumeMl,sample.volumeMl);
 densityAction(s,'observe:'+sample.volumeMl+':false');assert.equal(s.readingMl,null);
 const observed=sample.volumeMl+.5;densityAction(s,'observe:'+observed+':true');
 densityAction(s,'calculate:'+(sample.massG/observed).toFixed(4));densityAction(s,'record');
 assert.equal(densityAssessment(s).score,100);assert.equal(densityAssessment(s).passed,true);
 const a=densityAnalysis(s.records[0]);assert.ok(a.standardUncertainty>0);
 assert.equal(densityStudentState(s).sampleId,undefined);assert.equal(densityStudentState(s).events,undefined);
}
const wrong=newDensityRoom();for(const action of ['ppe','calibrate:50','container','tare','collect','weigh','observe:40:true','calculate:2','record'])densityAction(wrong,action);
assert.equal(densityAssessment(wrong).score,80);assert.equal(densityAssessment(wrong).passed,false);
const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,choose:n=>n-1});
engine.register({id:'density-exam',lab:'density',mode:'examination',durationMinutes:5,attemptLimit:1,assignments:DENSITY_ASSIGNMENTS});
const a=engine.start('density-exam','learner');assert.equal(a.assignment.id,'density-c');
for(const id of ['ppe','calibrate:50','container','tare','collect','weigh','observe:30:true','calculate:1.26','record'])assert.equal(engine.perform(a.id,{id}).feedback,null);
assert.equal(engine.submit(a.id).assessment.score,100);
console.log('Density practical passed: three sample variants, measurement sequence, uncertainty, calculation grading, randomized assignment adapter and formal assessment.');
