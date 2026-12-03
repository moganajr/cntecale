import assert from 'node:assert/strict';
import {chemistryGuide} from '../src/generalChemistryGuide.js';
import {newChemistry,chemistryAction} from '../src/generalChemistry.js';
import {newVolumeStation} from '../src/generalChemistryVolume.js';
const s=newChemistry(),v=newVolumeStation();assert.equal(chemistryGuide(s,v).station,'safety');chemistryAction(s,{kind:'ppe',value:true});assert.equal(chemistryGuide(s,v).station,'balance');const before=JSON.stringify(s);chemistryGuide(s,v);assert.equal(JSON.stringify(s),before);Object.assign(s,{calibrated:true,container:true,tared:true,massG:.584,dissolved:true,transferred:true});assert.equal(chemistryGuide(s,v).station,'flask');v.ml=101;assert.match(chemistryGuide(s,v).text,/overfilled/);console.log('Contextual chemistry demonstrator guidance tests passed.');
