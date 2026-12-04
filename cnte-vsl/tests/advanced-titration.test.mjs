import assert from 'node:assert/strict';
import {TITRATION_CASES,TITRATION_ASSIGNMENTS,newAdvancedTitration,advancedTitrationAction,advancedTitrationAssessment,advancedTitrationAnalysis,advancedTitrationStudentState} from '../src/advancedTitration.js';
import {roomEndpoint,roomPH,newTitrationRoom} from '../src/titrationRoomState.js';
import {createPracticalExamEngine} from '../live-server/practicalExamEngine.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
const setup=['safety','flask','bench','burette','bench','sample','flask','store','reference','burette','store','indicator','flask','store','inspect'];
const actions=volume=>[...setup,...Array(Math.floor(volume/5)).fill('deliver:5'),'deliver:.1','observe:0:'+(volume+.1)+':true','record'];
for(const [id,c] of Object.entries(TITRATION_CASES)){
 const s=newAdvancedTitration(id),end=c.acidMolarity*c.acidVolumeMl/c.baseMolarity;
 for(const act of actions(Math.round(end)))advancedTitrationAction(s,act);
 assert.equal(s.records[0].accepted,true);assert.ok(s.points.length>1);assert.ok(roomPH(s.trial)>7);
 advancedTitrationAction(s,'next');for(const act of actions(Math.round(end)))advancedTitrationAction(s,act);
 const analysis=advancedTitrationAnalysis(s);assert.equal(analysis.summary.concordant,true);assert.ok(analysis.standardUncertainty>0);
 advancedTitrationAction(s,'calculate:'+analysis.concentration.toFixed(5));advancedTitrationAction(s,'notes:Concordant virtual trials support the measured concentration.');
 assert.equal(advancedTitrationAssessment(s).score,100);assert.equal(advancedTitrationAssessment(s).passed,true);
 const view=advancedTitrationStudentState(s);assert.equal(view.trial.assignment,undefined);assert.equal(view.records[0].accepted,undefined);assert.equal(advancedTitrationStudentState(s,true).records[0].accepted,true);
}
const failed=newAdvancedTitration();for(const act of [...setup,'deliver:5','observe:0:5:true','record'])advancedTitrationAction(failed,act);assert.equal(failed.records[0].accepted,false);assert.equal(advancedTitrationAssessment(failed).passed,false);
const original=newTitrationRoom();original.sampleMl=25;assert.equal(roomEndpoint(original),25);
const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,choose:n=>n-1});
engine.register({id:'titration-exam',lab:'advanced-titration',mode:'examination',durationMinutes:5,attemptLimit:1,assignments:TITRATION_ASSIGNMENTS});
const a=engine.start('titration-exam','learner');
for(const id of [...actions(30),'next',...actions(30),'calculate:0.1204','notes:Concordant virtual trials support the measured concentration.'])assert.equal(engine.perform(a.id,{id}).feedback,null);
assert.equal(engine.submit(a.id).assessment.score,100);
console.log('Advanced titration passed: existing model parameterization, three cases, repeated concordance, observed curves, uncertainty, calculation and randomized exam adapter.');
