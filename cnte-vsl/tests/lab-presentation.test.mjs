import assert from 'node:assert/strict';
import * as T from 'three';
import {eyeCameraPose,guideStep,decorateLaboratory,detailStation} from '../src/labPresentation.js';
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
