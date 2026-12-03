import assert from 'node:assert/strict';
import {newChemistry,chemistryAction,assessSolution} from '../src/generalChemistry.js';
import {observedOperation,presentationFrame,OPERATION_DURATION,adjustMassDraft,concentrationUncertainty} from '../src/chemistryPresentation.js';
const before=newChemistry(),after={...before,dissolved:true};
assert.equal(observedOperation(null,after),null);assert.equal(observedOperation(before,before),null);assert.equal(observedOperation(before,after),'dissolve');
assert.equal(observedOperation(after,{...after,transferred:true}),'transfer');
assert.equal(observedOperation({...after,transferred:true},{...after,transferred:true,mixed:true}),'mix');
for(const [kind,duration] of Object.entries(OPERATION_DURATION)){
 const start=presentationFrame(kind,0),middle=presentationFrame(kind,duration/2),end=presentationFrame(kind,duration);
 assert.equal(start.progress,0);assert.equal(middle.progress,.5);assert.equal(end.progress,1);assert.equal(end.done,true);assert.ok(Math.abs(middle.lift-1)<1e-10);assert.equal(middle.stream,kind==='transfer');assert.equal(end.stream,false);
}
assert.equal(adjustMassDraft(.583,.001),.584);assert.equal(adjustMassDraft(.584,-.01),.574);assert.equal(adjustMassDraft(NaN,.001),.001);
assert.equal(adjustMassDraft(.001,-.01),.001);assert.equal(adjustMassDraft(49.999,.01),50);
const record={reagent:'NaCl',massG:.584,volumeMl:100};
const u=concentrationUncertainty(record),expected=.584/58.44/.1;
assert.ok(Math.abs(u.concentration-expected)<1e-12);assert.ok(Math.abs(u.standardUncertainty-expected*Math.hypot(.002/.584,.5/100))<1e-12);
assert.equal(concentrationUncertainty(record,{massU:0,volumeU:0}).standardUncertainty,0);
assert.equal(concentrationUncertainty({...record,massG:0}),null);
assert.equal(concentrationUncertainty(record,{massU:-1,volumeU:.5}),null);
const s=newChemistry();for(const action of [{kind:'ppe',value:true},{kind:'calibrate',value:50},{kind:'container'},{kind:'tare'},{kind:'weigh',value:.584,reagent:'NaCl'},{kind:'dissolve'},{kind:'transfer'},{kind:'fill',value:100},{kind:'mix'},{kind:'record'}])chemistryAction(s,action);
const target={reagent:'NaCl',molarity:.1,volumeMl:100},snapshot=structuredClone(s);concentrationUncertainty(s.records[0]);assert.deepEqual(s,snapshot);assert.equal(assessSolution(s,target).score,100);
console.log('Chemistry presentation passed: transition frames, bounded instrument adjustment, uncertainty propagation and unchanged scientific assessment.');

const T=await import('three'),{createDemonstrator}=await import('../src/roomAvatar.js');
const learner=createDemonstrator(T,new T.Scene());learner.pose(1,{holding:true});learner.root.updateMatrixWorld(true);
const hand=learner.hand.getWorldPosition(new T.Vector3()),contact=hand.clone().add(new T.Vector3(.06,.04,.03));
learner.pose(1.1,{holding:true,contact,contactWeight:.75});learner.root.updateMatrixWorld(true);
const reached=learner.hand.getWorldPosition(new T.Vector3());assert.ok(reached.distanceTo(contact)<hand.distanceTo(contact));
learner.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
console.log('Articulated learner hand contact passed.');
