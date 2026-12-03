import assert from 'node:assert/strict';
import {newVolumeStation,addVolume,readVolume,finalizeVolume} from '../src/generalChemistryVolume.js';
const s=newVolumeStation();assert.equal(s.ml,20);assert.equal(addVolume(s,-1),false);assert.equal(addVolume(s,NaN),false);assert.equal(finalizeVolume(s),null);
for(let i=0;i<4;i++)assert.equal(addVolume(s,20),true);
assert.equal(s.ml,100);assert.equal(readVolume(s,100,false),false);assert.equal(readVolume(s,99,true),false);assert.equal(readVolume(s,100,true),true);assert.equal(finalizeVolume(s),100);
assert.equal(addVolume(s,1),true);assert.equal(s.observed,null);assert.equal(readVolume(s,101,true),true);assert.equal(finalizeVolume(s),null);s.locked=true;assert.equal(addVolume(s,.1),false);assert.equal(readVolume(s,101,true),false);
console.log('Incremental volumetric delivery, meniscus and overfill tests passed.');
