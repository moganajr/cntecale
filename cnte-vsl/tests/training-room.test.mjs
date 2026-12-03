import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {TRAINING_SCENARIOS,MEDICAL_PARTS,newTrainingRoom,trainingAction,trainingReport,alignmentStatus,encodeTrainingAction,parseTrainingAction,projectTrainingDrag} from '../src/trainingRoomState.js';
import {freshSpatial,applySpatialAction,spatialAssessment,SPATIAL_LABS} from '../src/spatialClassroomCore.js';
import {LABS,aggregateReport} from '../src/reportArchive.js';
import {createTrainingAsset} from '../src/trainingAssets.js';
const e=newTrainingRoom('engineering');assert.equal(trainingReport(e).score,0);assert.match(trainingAction(e,{id:'record'}),/Inspect/);trainingAction(e,{id:'opening',value:128});assert.equal(e.opening,100);assert.match(trainingAction(e,{id:'record'}),/do not match/);trainingAction(e,{id:'opening',value:32});trainingAction(e,{id:'record'});assert.equal(e.sample,1);assert.equal(e.measurements.length,1);trainingAction(e,{id:'opening',value:64});trainingAction(e,{id:'record'});assert.equal(trainingReport(e).passed,true);trainingAction(e,{id:'record'});assert.equal(e.measurements.length,2);
const m=newTrainingRoom('medical');assert.match(trainingAction(m,{id:'identify',part:'stand'}),/not the requested/);assert.equal(m.identified.length,0);for(const part of MEDICAL_PARTS)trainingAction(m,{id:'identify',part});assert.equal(trainingReport(m).passed,true);trainingAction(m,{id:'identify',part:'patient'});assert.equal(m.identified.length,4);
const v=newTrainingRoom('tvet');assert.match(trainingAction(v,{id:'fit'}),/not aligned/);trainingAction(v,{id:'move',x:.75,z:-.25});assert.equal(alignmentStatus(v).aligned,false);trainingAction(v,{id:'rotate',value:360});assert.equal(alignmentStatus(v).aligned,true);trainingAction(v,{id:'fit'});assert.equal(trainingReport(v).passed,true);trainingAction(v,{id:'move',x:9,z:9});assert.equal(v.pose.x,.75);
assert.equal(newTrainingRoom('unknown').scenario,'engineering');
const mat=new T.MeshStandardMaterial(),palette={steel:mat,trim:mat};
for(const scenario of Object.keys(TRAINING_SCENARIOS)){const model=createTrainingAsset(T,scenario,palette),state=newTrainingRoom(scenario);model.update(state);model.root.updateMatrixWorld(true);assert.ok(model.targets.length>0);assert.ok(model.targets.every(t=>t.userData.action));model.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));}
const gauge=createTrainingAsset(T,'engineering',palette);let initial=newTrainingRoom('engineering');gauge.update(initial);const jaw=gauge.targets.find(t=>t.userData.action==='opening'),before=jaw.position.x;trainingAction(initial,{id:'opening',value:32});gauge.update(initial);assert.ok(jaw.position.x<before);
const grab={x:1,z:0},start={opening:80,pose:{x:.2,z:.1}};
assert.deepEqual(projectTrainingDrag('opening',start,grab,{x:.136,z:0}),{id:'opening',value:32});
assert.equal(projectTrainingDrag('opening',start,grab,{x:99,z:0}).value,100);
assert.equal(projectTrainingDrag('opening',start,grab,null),null);
assert.deepEqual(projectTrainingDrag('move',start,grab,grab),{id:'move',x:.2,z:.1});
assert.deepEqual(projectTrainingDrag('move',start,grab,{x:99,z:-99}),{id:'move',x:1.45,z:-.65});
assert.equal(start.opening,80);
const fixture=createTrainingAsset(T,'tvet',palette),fixtureState=newTrainingRoom('tvet'),component=fixture.targets.find(t=>t.userData.action==='move');
fixture.update({...fixtureState,visualLift:true});assert.equal(component.position.y,.09);
fixture.update(fixtureState);assert.equal(component.position.y,0);assert.equal(fixtureState.visualLift,undefined);
const page=readFileSync(new URL('../training-room.html',import.meta.url),'utf8');assert.match(page,/Practice independently or join a live lecturer demonstration/);assert.match(page,/no real patient data|No real patient data/);const catalog=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');for(const scenario of Object.keys(TRAINING_SCENARIOS))assert.ok(catalog.includes('training-room.html?scenario='+scenario));
console.log('Applied Skills Studio: three synthetic scenarios, bounded controls, asset transforms, catalogue links and assessment passed.');
assert.equal(encodeTrainingAction('engineering',{id:'opening',value:32}),'opening:32');assert.equal(parseTrainingAction('engineering','opening:101'),null);assert.equal(parseTrainingAction('medical','identify:patient'),null);assert.deepEqual(parseTrainingAction('tvet',encodeTrainingAction('tvet',{id:'move',x:.75,z:-.25})),{id:'move',x:.75,z:-.25});assert.equal(parseTrainingAction('tvet','rotate:360'),null);
for(const scenario of Object.keys(TRAINING_SCENARIOS)){const lab='training-'+scenario,state=freshSpatial(lab);assert.ok(SPATIAL_LABS.includes(lab));assert.ok(LABS[lab]);assert.equal(state.scenario,scenario);assert.equal(spatialAssessment(lab,state).score,0);assert.throws(()=>applySpatialAction(lab,state,{id:'unsupported'}));const a=aggregateReport({lab,simulationOnly:true,exportedAt:new Date().toISOString(),learners:[{assessment:spatialAssessment(lab,state),observations:state.records}]},'12345678-1234-1234-1234-123456789012');assert.equal(a.participants,1);assert.equal(a.observed,0);}
console.log('Applied skills classroom transport and anonymous report compatibility passed.');
