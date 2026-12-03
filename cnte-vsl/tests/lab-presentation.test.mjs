import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {eyeCameraPose,guideStep,decorateLaboratory,detailStation,labSurfaceTexture,labReflectionMap,detailGlassVessel,detailPhysicsInstrument,detailChemistryExterior,detailGearExterior,detailCrankExterior,detailWaterTrainerExterior} from '../src/labPresentation.js';
import {createDemonstrator} from '../src/roomAvatar.js';
const avatar=new T.Group();avatar.position.set(0,0,3.7);avatar.rotation.y=Math.PI;let p=eyeCameraPose(T,avatar);assert.equal(p.position.y,1.66);assert.ok(p.look.z<p.position.z);assert.ok(p.look.y<p.position.y);p=eyeCameraPose(T,avatar,Math.PI/2);assert.ok(p.look.x<p.position.x);assert.ok(Math.abs(p.look.z-p.position.z)<1e-9);
assert.deepEqual(guideStep({targetMl:50},[true,true,false,false,false],false),{completed:2,total:6,current:3,finished:false,target:50});assert.equal(guideStep({targetMl:50},[true,true,true,true,true],true).finished,true);
const mat=new T.MeshStandardMaterial(),palette=Object.fromEntries(['wall','counter','cabinet','door','steel','dark','glass','trim'].map(k=>[k,mat])),scene=new T.Scene();decorateLaboratory(T,scene,palette);assert.ok(scene.children.length>10);const station=new T.Group();detailStation(T,station,palette,3,1.4);assert.ok(station.children.length>6);
const workshop=new T.Scene();decorateLaboratory(T,workshop,palette,{rearWindow:true});assert.ok(workshop.children.length>scene.children.length);const compactStation=new T.Group();detailStation(T,compactStation,palette,3,1.4,{compact:true});assert.equal(compactStation.children.length,station.children.length);assert.ok(compactStation.children[0].position.y<station.children[0].position.y);
console.log('Flagship presentation: eye-level camera, guide progress and original laboratory fixtures passed.');
const rig=createDemonstrator(T,new T.Scene());const start=rig.hand.position.clone();
let meshes=0;rig.root.traverse(o=>{if(o.isMesh)meshes++;});assert.ok(meshes>70);
const attached=new T.Group();rig.hand.add(attached);attached.position.set(0,.04,0);
for(let i=1;i<=90;i++){rig.pose(i/60,{walking:i<40,holding:i>40,gesture:i>60?'reach':'idle',progress:(i-60)/30});rig.root.updateMatrixWorld(true);rig.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));assert.equal(attached.parent,rig.hand);}
rig.pose(2,{holding:true});assert.ok(rig.hand.position.distanceTo(start)>.1);
const held=rig.hand.position.clone();rig.pose(2,{holding:true,gesture:'reach',progress:0});assert.ok(rig.hand.position.distanceTo(held)<1e-8);rig.pose(2,{holding:true,gesture:'reach',progress:1});assert.ok(rig.hand.position.distanceTo(held)<1e-8);
rig.pose(2.1,{gesture:'pour'});assert.ok(rig.hand.position.y>1);
rig.setEyeView(true);assert.ok(rig.root.children.some(o=>!o.visible));rig.setEyeView(false);assert.ok(rig.root.children.every(o=>o.visible));
console.log('Articulated demonstrator: visual geometry, gait transitions, gesture anchor and eye-view checks passed.');
const brushed=labSurfaceTexture(T,'steel'),counterSurface=labSurfaceTexture(T,'counter');assert.equal(brushed.image.width,128);assert.equal(brushed.image.data.length,128*128*4);assert.deepEqual(brushed.image.data,labSurfaceTexture(T,'steel').image.data);assert.notDeepEqual(brushed.image.data,counterSurface.image.data);assert.equal(brushed.colorSpace,T.SRGBColorSpace);assert.ok(brushed.generateMipmaps);
const reflections=labReflectionMap(T);assert.equal(reflections.mapping,T.EquirectangularReflectionMapping);assert.equal(reflections.image.data.length,256*128*4);assert.ok(scene.environment);assert.equal(scene.environmentIntensity,.48);assert.equal(scene.background,null);
console.log('Laboratory materials: deterministic textures, reflection environment and unchanged background passed.');
for(const kind of ['beaker','cylinder','supply','ammeter','voltmeter','r1','r2','switch']){const instrument=new T.Group();instrument.userData.action=kind;const active=new T.Mesh(new T.BoxGeometry(.1,.1,.1),mat);active.userData.action='original-target';instrument.add(active);if(['beaker','cylinder'].includes(kind))detailGlassVessel(T,instrument,palette,{kind});else detailPhysicsInstrument(T,instrument,palette,kind);assert.ok(instrument.children.length>1);assert.equal(active.parent,instrument);assert.equal(active.userData.action,'original-target');const ray=new T.Raycaster(new T.Vector3(0,2,0),new T.Vector3(0,-1,0));instrument.updateMatrixWorld(true);assert.deepEqual(ray.intersectObjects(instrument.children.slice(1),true),[]);for(const visual of instrument.children.slice(1)){assert.equal(visual.userData.action,undefined);assert.ok(visual.matrixWorld.elements.every(Number.isFinite));}}
console.log('Equipment detailing: glass and instrument casing geometry does not interfere with pointer picking.');
const exteriorCases=[...['flask','burette','container'].map(kind=>[kind,g=>detailChemistryExterior(T,g,palette,kind)]),['gear',g=>detailGearExterior(T,g,palette,.64)],['crank',g=>detailCrankExterior(T,g,palette)],...['line','valve','insert','spare','cup'].map(kind=>[kind,g=>detailWaterTrainerExterior(T,g,palette,kind)])];
for(const [kind,build] of exteriorCases){const g=new T.Group(),active=new T.Mesh(new T.BoxGeometry(.1,.1,.1),mat);active.userData.action=kind;g.add(active);build(g);g.rotation.y=.5;g.updateMatrixWorld(true);assert.ok(g.children.length>1);assert.equal(active.userData.action,kind);assert.deepEqual(new T.Raycaster(new T.Vector3(0,2,0),new T.Vector3(0,-1,0)).intersectObjects(g.children.slice(1),true),[]);assert.ok(g.children.every(o=>o.matrixWorld.elements.every(Number.isFinite)));}
console.log('Chemistry, gear and clean-water exterior detailing preserves original interaction targets.');
for(const page of ['room','titration-room','physics-room','plant-room','gear-room','irrigation-room'])assert.match(readFileSync(new URL('../'+page+'.html',import.meta.url),'utf8'),/VISUAL PREVIEW R2/);
const worker=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
assert.match(worker,/cnte-vsl-practical-exam-r10/);
for(const asset of ['practical-exam.html','src/practicalExam.js','general-chemistry-room.html','src/generalChemistryRoom.js','src/generalChemistryVolume.js','src/generalChemistryClassroom.js'])assert.ok(worker.includes("'./"+asset+"'"));
console.log('Visible preview release label and cache revision verified for all six rooms.');
