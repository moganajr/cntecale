import assert from 'node:assert/strict';
import {newChemistryWalker,stepChemistryWalker,CHEMISTRY_WALK_BOUNDS,CHEMISTRY_WALK_OBSTACLES,FLASK_PROFILE,CALIBRATION_HEIGHT,visualMeniscusHeight,visualLiquidProfile} from '../src/chemistrySpatialView.js';
import {clearSegment} from '../src/roomNavigation.js';
const walk=(s,input,n=100)=>{for(let i=0;i<n;i++){const next=stepChemistryWalker(s,input,.05);assert.ok(clearSegment([s.x,s.z],[next.x,next.z],CHEMISTRY_WALK_OBSTACLES));s=next}return s};
let s=newChemistryWalker();
s=walk(s,{forward:1});assert.ok(s.z>1.7&&s.z<1.8);assert.equal(s.x,0);
s=walk(s,{strafe:1});assert.equal(s.x,CHEMISTRY_WALK_BOUNDS.maxX);
s=walk(s,{forward:1});assert.equal(s.z,CHEMISTRY_WALK_BOUNDS.minZ);
s=walk(s,{strafe:-1});assert.ok(s.x>-3.8&&s.x<-3.7); // rack collision
const initial=newChemistryWalker(),straight=stepChemistryWalker(initial,{forward:1},.05),diagonal=stepChemistryWalker(initial,{forward:1,strafe:1},.05);
assert.ok(Math.abs(Math.hypot(diagonal.x-initial.x,diagonal.z-initial.z)-Math.abs(straight.z-initial.z))<1e-9);
const turned=walk(initial,{turn:1,look:1},50);assert.ok(turned.pitch<=.65);assert.ok(Math.abs(turned.yaw)<=Math.PI);
assert.deepEqual(stepChemistryWalker(initial,{forward:1},0),initial);
assert.ok(Math.abs(visualMeniscusHeight(100)-CALIBRATION_HEIGHT)<1e-6);
let last=0;for(let ml=0;ml<=140;ml+=.5){const h=visualMeniscusHeight(ml);assert.ok(h>=last&&h<=FLASK_PROFILE.at(-1)[1]);last=h;const profile=visualLiquidProfile(ml);assert.equal(profile[0][0],0);assert.equal(profile.at(-1)[0],0);assert.equal(profile.at(-1)[1],h)}
assert.ok(visualMeniscusHeight(99.8)<CALIBRATION_HEIGHT);assert.ok(visualMeniscusHeight(100.2)>CALIBRATION_HEIGHT);
console.log('Chemistry navigation and visual flask geometry passed: collision, bounds, lateral movement, turn, eye-height calibration and monotonic liquid profile.');
