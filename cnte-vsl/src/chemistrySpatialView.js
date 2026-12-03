import {clearSegment} from './roomNavigation.js';

// Dimensions mirror the chemistry scene in world units. Collision boxes include
// body clearance; navigation is visual and never modifies experimental state.
export const CHEMISTRY_WALK_BOUNDS=Object.freeze({minX:-4.65,maxX:4.65,minZ:-3.15,maxZ:3.15});
export const CHEMISTRY_WALK_OBSTACLES=Object.freeze([
 Object.freeze({minX:-3.8,maxX:3.8,minZ:-1.7,maxZ:1.7}),
 Object.freeze({minX:-4.8,maxX:-3.8,minZ:-3.15,maxZ:-2.15})
]);
export const newChemistryWalker=()=>({x:0,z:2.65,yaw:0,pitch:0,walking:false});
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const axis=v=>Number.isFinite(v)?clamp(v,-1,1):0;
export function stepChemistryWalker(s,input={},seconds=0){
 const dt=Number.isFinite(seconds)?clamp(seconds,0,.05):0;
 const yaw=s.yaw+axis(input.turn)*dt*1.8,pitch=clamp(s.pitch+axis(input.look)*dt*1.2,-.8,.65);
 let f=axis(input.forward),r=axis(input.strafe);const magnitude=Math.hypot(f,r);if(magnitude>1){f/=magnitude;r/=magnitude}
 const dx=(Math.sin(yaw)*f+Math.cos(yaw)*r)*dt*1.75,dz=(-Math.cos(yaw)*f+Math.sin(yaw)*r)*dt*1.75;
 const b=CHEMISTRY_WALK_BOUNDS,ox=s.x,oz=s.z;
 let x=ox,z=oz;
 const nextX=clamp(ox+dx,b.minX,b.maxX),nextZ=clamp(oz+dz,b.minZ,b.maxZ);
 if(clearSegment([ox,oz],[nextX,nextZ],CHEMISTRY_WALK_OBSTACLES)){x=nextX;z=nextZ}
 else{
  if(clearSegment([x,z],[nextX,z],CHEMISTRY_WALK_OBSTACLES))x=nextX;
  if(clearSegment([x,z],[x,nextZ],CHEMISTRY_WALK_OBSTACLES))z=nextZ;
 }
 return {x,z,yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw)),pitch,walking:Math.hypot(x-ox,z-oz)>1e-6};
}

// Illustrative flask shape, not a numerical measurement instrument. The
// calibrated teaching model remains in generalChemistryVolume.js.
export const FLASK_PROFILE=Object.freeze([[0,0],[.42,.04],[.53,.24],[.5,.48],[.26,.76],[.12,.96],[.12,1.5]].map(Object.freeze));
export const CALIBRATION_HEIGHT=1.2;
const inner=r=>r*.92;
function sectionVolume(a,b,h){
 const t=clamp((h-a[1])/(b[1]-a[1]),0,1),r0=inner(a[0]),r1=inner(a[0]+(b[0]-a[0])*t),height=(b[1]-a[1])*t;
 return Math.PI*height*(r0*r0+r0*r1+r1*r1)/3;
}
function volumeAt(height){
 let value=0;
 for(let i=1;i<FLASK_PROFILE.length;i++){value+=sectionVolume(FLASK_PROFILE[i-1],FLASK_PROFILE[i],height);if(height<=FLASK_PROFILE[i][1])break}
 return value;
}
const calibrated=volumeAt(CALIBRATION_HEIGHT),maximum=FLASK_PROFILE.at(-1)[1];
export function visualMeniscusHeight(ml){
 const target=calibrated*clamp(Number.isFinite(ml)?ml:0,0,250)/100;
 if(target>=volumeAt(maximum))return maximum;
 let lo=0,hi=maximum;
 for(let i=0;i<28;i++){const mid=(lo+hi)/2;if(volumeAt(mid)<target)lo=mid;else hi=mid}
 return (lo+hi)/2;
}
export function visualLiquidProfile(ml){
 const height=visualMeniscusHeight(ml),rise=Math.min(.015,height*.05,maximum-height),edge=height+rise,points=[[0,0]];
 for(let i=1;i<FLASK_PROFILE.length;i++){
  const a=FLASK_PROFILE[i-1],b=FLASK_PROFILE[i];
  if(edge>=b[1]){points.push([inner(b[0]),b[1]]);continue}
  const t=(edge-a[1])/(b[1]-a[1]);points.push([inner(a[0]+(b[0]-a[0])*t),edge]);break;
 }
 // Small illustrative concave meniscus; the eye-level reference is its center.
 const radius=points.at(-1)[0];points.push([radius*.75,height+rise*.55],[radius*.4,height+rise*.15],[0,height]);return points;
}
