import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {TRAINING_SCENARIOS,MEDICAL_PARTS,newTrainingRoom,trainingAction,trainingReport,alignmentStatus,encodeTrainingAction,parseTrainingAction,projectTrainingDrag,newBlockTransfer,advanceBlockTransfer,HANDLING_ITEMS,newHandlingInventory,advanceHandling,newSharedHandling,commitHandling,handlingReplay} from '../src/trainingRoomState.js';
import {freshSpatial,applySpatialAction,spatialAssessment,SPATIAL_LABS} from '../src/spatialClassroomCore.js';
import {LABS,aggregateReport} from '../src/reportArchive.js';
import {createTrainingAsset} from '../src/trainingAssets.js';
import {createDemonstrator} from '../src/roomAvatar.js';
import {planRoomRoute,clearSegment,ROOM_OBSTACLES} from '../src/roomNavigation.js';
const roomSource=readFileSync(new URL('../src/trainingRoom.js',import.meta.url),'utf8');assert.match(roomSource,/scene\.add\(new T\.HemisphereLight/);assert.match(roomSource,/new T\.DirectionalLight/);assert.match(roomSource,/scene\.add\(light\)/);
const initialHandling=newSharedHandling(),collected=commitHandling(initialHandling,'block','store'),placed=commitHandling(collected,'block','bench');
assert.equal(collected.held,'block');assert.equal(placed.items.block,'bench');assert.equal(placed.revision,2);
assert.equal(commitHandling(collected,'spool','store'),collected);assert.equal(commitHandling(initialHandling,'block','bench'),initialHandling);
assert.deepEqual(handlingReplay(initialHandling,collected,true),{item:'block',target:'store'});assert.equal(handlingReplay(initialHandling,placed,true),null);assert.equal(handlingReplay(collected,placed,false),null);assert.equal(handlingReplay(placed,initialHandling,true),null);
assert.equal(parseTrainingAction('medical','handle:block:store'),null);assert.equal(parseTrainingAction('engineering','handle:unknown:store'),null);
for(const scenario of ['engineering','tvet']){const state=newTrainingRoom(scenario);assert.equal(encodeTrainingAction(scenario,{id:'handle',item:'block',target:'store'}),'handle:block:store');trainingAction(state,{id:'handle',item:'block',target:'store'});assert.equal(state.handling.held,'block');assert.equal(trainingReport(state).score,0);assert.equal(state.records.length,0);}
let transfer=newBlockTransfer();
assert.equal(advanceBlockTransfer(transfer,'select','bench'),transfer);
assert.equal(advanceBlockTransfer(transfer,'contact'),transfer);
transfer=advanceBlockTransfer(transfer,'select','store');
assert.equal(advanceBlockTransfer(transfer,'select','bench'),transfer);
transfer=advanceBlockTransfer(transfer,'arrive');
assert.equal(advanceBlockTransfer(transfer,'cancel').location,'store');
transfer=advanceBlockTransfer(transfer,'contact');assert.equal(transfer.location,'hand');
transfer=advanceBlockTransfer(transfer,'select','bench');
transfer=advanceBlockTransfer(transfer,'arrive');
transfer=advanceBlockTransfer(transfer,'contact');assert.equal(transfer.location,'bench');
const rig=createDemonstrator(T,new T.Scene()),target=new T.Vector3(-3.05,1.20,.08);
let inventory=newHandlingInventory();assert.deepEqual(inventory.items,{block:'store',spool:'store'});
assert.equal(advanceHandling(inventory,'select','unknown','store'),inventory);
assert.equal(advanceHandling(inventory,'select','block','bench'),inventory);
function transferItem(state,item,target){return advanceHandling(advanceHandling(advanceHandling(state,'select',item,target),'arrive'),'contact');}
for(const item of HANDLING_ITEMS){
 inventory=transferItem(inventory,item,'store');assert.equal(inventory.held,item);assert.equal(inventory.items[item],'hand');
 const other=HANDLING_ITEMS.find(k=>k!==item);assert.equal(advanceHandling(inventory,'select',other,'store'),inventory);
 assert.equal(advanceHandling(inventory,'contact'),inventory);
 inventory=transferItem(inventory,item,'bench');assert.equal(inventory.held,null);assert.equal(inventory.items[item],'bench');
}
for(const item of HANDLING_ITEMS){inventory=transferItem(inventory,item,'bench');inventory=transferItem(inventory,item,'store');}
assert.deepEqual(inventory,newHandlingInventory());
const obstacles=[...ROOM_OBSTACLES,{minX:-4.12,maxX:-2.58,minZ:-.59,maxZ:.38}];
for(const x of [-3.65,-3.05,-1.66,1.66]){const goal=[x+.273,.54],path=planRoomRoute([-2.2,.75],goal,obstacles);assert.ok(path.length);let last=[-2.2,.75];for(const p of path){assert.ok(clearSegment(last,p,obstacles));last=p;}assert.deepEqual(last,goal);rig.root.position.set(goal[0],0,goal[1]);rig.root.rotation.y=Math.PI;rig.pose(.5,{contact:new T.Vector3(x,1.20,.08)});assert.ok(rig.hand.getWorldPosition(new T.Vector3()).distanceTo(new T.Vector3(x,1.20,.08))<.001);}
rig.root.position.set(-3.05+.273,0,.54);rig.root.rotation.y=Math.PI;rig.pose(1,{contact:target});
assert.ok(rig.hand.getWorldPosition(new T.Vector3()).distanceTo(target)<.001);
const carried=new T.Group();rig.hand.add(carried);rig.pose(1.08,{walking:true,holding:true});
assert.ok(carried.getWorldPosition(new T.Vector3()).distanceTo(rig.hand.getWorldPosition(new T.Vector3()))<.001);
rig.pose(1.16,{contact:new T.Vector3(99,99,99)});assert.ok(rig.hand.getWorldPosition(new T.Vector3()).distanceTo(rig.root.position)<2.1);
rig.root.position.set(-1.66+.273,0,.54);rig.pose(1.24,{holding:true,contact:new T.Vector3(-1.66,1.20,.08)});
assert.ok(rig.hand.getWorldPosition(new T.Vector3()).distanceTo(new T.Vector3(-1.66,1.20,.08))<.001);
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
