import assert from 'node:assert/strict';
import * as T from 'three';
import {eyeCameraPose,guideStep,decorateLaboratory,detailStation} from '../src/labPresentation.js';
const avatar=new T.Group();avatar.position.set(0,0,3.7);avatar.rotation.y=Math.PI;let p=eyeCameraPose(T,avatar);assert.equal(p.position.y,1.66);assert.ok(p.look.z<p.position.z);assert.ok(p.look.y<p.position.y);p=eyeCameraPose(T,avatar,Math.PI/2);assert.ok(p.look.x<p.position.x);assert.ok(Math.abs(p.look.z-p.position.z)<1e-9);
assert.deepEqual(guideStep({targetMl:50},[true,true,false,false,false],false),{completed:2,total:6,current:3,finished:false,target:50});assert.equal(guideStep({targetMl:50},[true,true,true,true,true],true).finished,true);
const mat=new T.MeshStandardMaterial(),palette=Object.fromEntries(['wall','counter','cabinet','door','steel','dark','glass','trim'].map(k=>[k,mat])),scene=new T.Scene();decorateLaboratory(T,scene,palette);assert.ok(scene.children.length>10);const station=new T.Group();detailStation(T,station,palette,3,1.4);assert.ok(station.children.length>6);
const workshop=new T.Scene();decorateLaboratory(T,workshop,palette,{rearWindow:true});assert.ok(workshop.children.length>scene.children.length);const compactStation=new T.Group();detailStation(T,compactStation,palette,3,1.4,{compact:true});assert.equal(compactStation.children.length,station.children.length);assert.ok(compactStation.children[0].position.y<station.children[0].position.y);
console.log('Flagship presentation: eye-level camera, guide progress and original laboratory fixtures passed.');
