import assert from 'node:assert/strict';
import {THERMAL_CASES,THERMAL_ASSIGNMENTS,newThermalRoom,thermalAction,thermalAssessment,thermalAnalysis,temperatureRise,specificHeat,thermalStudentState} from '../src/thermalPractical.js';
import {createPracticalExamEngine} from '../live-server/practicalExamEngine.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
function procedure(c){const final=c.initialC+temperatureRise(c.energyJ,c.massG);return ['ppe','calorimeter','load','thermometer','initial:'+c.initialC,'heat','heat','heat','heat','final:'+final,'calculate:4.18','record']}
for(const [id,c] of Object.entries(THERMAL_CASES)){
 const s=newThermalRoom(id);thermalAction(s,'heat');assert.equal(s.energyJ,0);
 for(const act of procedure(c))thermalAction(s,act);
 assert.equal(s.timeS,60);assert.equal(s.points.length,5);assert.equal(s.energyJ,c.energyJ);
 assert.equal(thermalAssessment(s).score,100);assert.equal(thermalAssessment(s).passed,true);
 const a=thermalAnalysis(s.records[0]);assert.ok(Math.abs(a.specificHeat-4.18)<1e-10);assert.ok(a.standardUncertainty>0);assert.ok(Math.abs(a.energyBalanceJ)<1e-8);
 assert.equal(thermalStudentState(s).events,undefined);assert.equal(thermalStudentState(s).caseId,undefined);
 const last=s.temperatureC;thermalAction(s,'heat');assert.equal(s.temperatureC,last);
}
assert.throws(()=>specificHeat(100,50,0),/Invalid/);
const wrong=newThermalRoom();for(const act of procedure(THERMAL_CASES['thermal-a']).map(x=>x==='calculate:4.18'?'calculate:5':x))thermalAction(wrong,act);assert.equal(thermalAssessment(wrong).score,85);assert.equal(thermalAssessment(wrong).passed,false);
const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,choose:n=>n-1});
engine.register({id:'thermal-exam',lab:'thermal',mode:'examination',durationMinutes:5,attemptLimit:1,assignments:THERMAL_ASSIGNMENTS});
const a=engine.start('thermal-exam','learner');assert.equal(a.assignment.id,'thermal-c');for(const act of procedure(THERMAL_CASES['thermal-c']))assert.equal(engine.perform(a.id,{id:act}).feedback,null);assert.equal(engine.submit(a.id).assessment.score,100);
console.log('Water calorimetry passed: three virtual cases, energy conservation, bounded input, temperature timeline, uncertainty, calculation and examination adapter.');
