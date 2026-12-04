import {attachSpatialClassroom} from './spatialClassroomClient.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
const examMode=new URLSearchParams(location.search).get('exam')==='1';
let examView={model:null,canAct:false,guidance:false};
const guidanceAllowed=()=>!examMode||examView.guidance;
const guideText=()=>guidanceAllowed()?chemistryGuide(state,volumetric).text:'';
import {createDemonstrator} from './roomAvatar.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
import {attachProfCepres} from './profCepres.js';
import {FLASK_PROFILE,visualLiquidProfile,visualMeniscusHeight} from './chemistrySpatialView.js';
import {createChemistryNavigation} from './chemistryNavigationClient.js';
import {observedOperation,presentationFrame,adjustMassDraft,concentrationUncertainty} from './chemistryPresentation.js';
import {createChemistrySound} from './chemistrySound.js';
import {chemistryGuide} from './generalChemistryGuide.js';
import {newVolumeStation,addVolume,readVolume,finalizeVolume} from './generalChemistryVolume.js';
let live=null,volumetric=newVolumeStation(),animateDelivery=()=>{},cancelDelivery=()=>{};
function volumeRender(){$('guide').textContent=guideText();const active=state.transferred&&!state.volumeMl&&(!examMode||examView.canAct);$('volumeStatus').textContent=examMode&&!guidanceAllowed()?(state.volumeMl||volumetric.ml).toFixed(1)+' mL':!state.transferred?'Transfer the dissolved reagent first.':state.volumeMl?'Final volume accepted: '+state.volumeMl.toFixed(1)+' mL':volumetric.ml.toFixed(1)+' mL delivered'+(volumetric.ml>100.5?' — overfilled; restart required':'');document.querySelectorAll('[data-deliver]').forEach(b=>b.disabled=!active||volumetric.ml>100.5);$('readMeniscus').disabled=!active;$('confirmVolume').disabled=!active;sceneUpdate(state);}
function deliver(amount){if(examMode&&!live)return;if(live){live.send('deliver:'+amount);return;}if(!state.transferred||state.volumeMl||volumetric.ml>100.5)return;const before=volumetric.ml;if(addVolume(volumetric,amount)){animateDelivery(before,volumetric.ml);$('feedback').textContent=volumetric.ml>100.5?'Overfill detected. Restart this preparation; removing solution would change the solute amount.':'Solvent delivered. Recheck the meniscus.';volumeRender();}}

import {bindRoomDrag,createApparatusPreview} from './directManipulation.js';
import {chemistryDropAction} from './generalChemistryDrag.js';
import {newChemistry,chemistryAction,assessSolution,reagents} from './generalChemistry.js';
const $=id=>document.getElementById(id),target=Object.freeze({reagent:'NaCl',molarity:.1,volumeMl:100});let state=newChemistry(),sceneUpdate=()=>{};
const instructorPanel=attachProfCepres({laboratory:'quantitative-chemistry',guide:$('guide'),isAllowed:guidanceAllowed});
$('assignment').textContent='Assigned task: prepare 100 mL of 0.100 mol/L sodium chloride solution.';
const sounds=createChemistrySound($('operationSound'));
for(const b of document.querySelectorAll('[data-mass-adjust]'))b.onclick=()=>{if(examMode&&!examView.canAct)return;$('mass').value=adjustMassDraft($('mass').valueAsNumber,Number(b.dataset.massAdjust)).toFixed(3)};
function renderUncertainty(){const node=$('measurementUncertainty'),approved=examView.model?.attempt?.review?.decision==='approved',allowed=guidanceAllowed()||approved,u=allowed?concentrationUncertainty(state.records[0]):null;node.hidden=!u;node.textContent=u?'Illustrative concentration standard uncertainty: ±'+u.standardUncertainty.toFixed(5)+' mol/L ('+u.relativePercent.toFixed(2)+'%). Assumed independent mass uncertainty '+u.massU.toFixed(3)+' g and volume uncertainty '+u.volumeU.toFixed(1)+' mL; not used for grading.':'';}
function render(){renderUncertainty();$('guide').textContent=guideText();const a=examMode?examView.model?.attempt?.assessment:assessSolution(state,target);instructorPanel.update(a);$('progress').textContent=examMode?(a?'Reviewed score: '+a.score+'/100':'Examination assessment pending'):'Score: '+a.score+'/100 · '+(a.passed?'Practice passed':'In progress');$('notebook').textContent=state.records.length?JSON.stringify(state.records[0],null,2):'No observations recorded.';$('download').disabled=!state.records.length||!!live&&!live.isPersonal?.();const history=$('history');history.replaceChildren(...state.events.slice(-30).map(e=>{const li=document.createElement('li');li.textContent=(e.accepted?'Accepted: ':'Rejected: ')+e.message;return li}));sceneUpdate(state);}
function act(kind){if(examMode&&!live)return;if(live){const id=kind==='calibrate'?'calibrate:'+$('reference').valueAsNumber:kind==='weigh'?'weigh:'+$('reagent').value+':'+$('mass').valueAsNumber:kind;live.send(id);return;}if(kind==="fill"){const v=finalizeVolume(volumetric);if(v===null){$("feedback").textContent="Adjust the meniscus to the target, observe at eye level and record the reading first.";return;}}const value=kind==='ppe'?true:kind==='calibrate'?$('reference').valueAsNumber:kind==='weigh'?$('mass').valueAsNumber:kind==='fill'?finalizeVolume({...volumetric,locked:false}):undefined;const r=chemistryAction(state,{kind,value,reagent:$('reagent').value});if(kind==="fill"&&r.ok)volumetric.locked=true;$('feedback').textContent=r.message;render();volumeRender();}
document.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>act(b.dataset.action)));
$('restart').addEventListener('click',()=>{if(live){$('feedback').textContent='Ask the lecturer to reset your live practical.';return;}state=newChemistry();volumetric=newVolumeStation();cancelDelivery();$('volume').value="";$('eyeLevel').checked=false;$('feedback').textContent='New practical started.';render();volumeRender()});
$('download').addEventListener('click',()=>{if(!state.records.length||live&&!live.isPersonal?.())return;const url=URL.createObjectURL(new Blob([JSON.stringify({schema:1,target,records:state.records,events:state.events,assessment:assessSolution(state,target)},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='cnte-vsl-chemistry-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
document.querySelectorAll('[data-deliver]').forEach(b=>b.addEventListener('click',()=>deliver(Number(b.dataset.deliver))));
$('readMeniscus').addEventListener('click',()=>{if(examMode&&!live)return;if(live){live.send('meniscus:'+$('volume').valueAsNumber+':'+$('eyeLevel').checked);return;}$('feedback').textContent=readVolume(volumetric,$('volume').valueAsNumber,$('eyeLevel').checked)?'Meniscus observation accepted.':'Observe the bottom of the meniscus at eye level and enter an accurate reading.';volumeRender()});
$('confirmVolume').addEventListener('click',()=>act('fill'));
render();volumeRender();
if(examMode){
 $('restart').hidden=$('download').hidden=true;$('history').hidden=true;$('history').previousElementSibling.hidden=true;document.querySelector('aside details').hidden=true;
 live=attachImmersiveExam({onState:next=>{const prior=volumetric.ml;state=structuredClone(next);volumetric=state.volumetric;if(state.transferred&&volumetric.ml>prior)animateDelivery(prior,volumetric.ml);else if(!state.transferred)cancelDelivery();render();volumeRender();},onView:view=>{examView=view;renderUncertainty();const a=view.model?.attempt;instructorPanel.update(a?.assessment);$('assignment').textContent=a?.assignment.prompt||'Waiting for examination assignment.';const guidance=guideText();if($('guide').textContent!==guidance)$('guide').textContent=guidance;$('progress').textContent=a?.assessment?'Reviewed score: '+a.assessment.score+'/100':'Examination assessment pending';document.querySelectorAll('[data-action],[data-mass-adjust]').forEach(b=>b.disabled=!view.canAct);document.querySelectorAll('[data-deliver]').forEach(b=>b.disabled=!view.canAct||!state.transferred||!!state.volumeMl||volumetric.ml>100.5);$('readMeniscus').disabled=$('confirmVolume').disabled=!view.canAct||!state.transferred||!!state.volumeMl;},onMessage:message=>{$('feedback').textContent=message;}});
}else live=attachSpatialClassroom({lab:'quantitative-chemistry',onState:(next,message)=>{const prior=volumetric.ml;state=structuredClone(next);volumetric=state.volumetric;if(state.transferred&&volumetric.ml>prior)animateDelivery(prior,volumetric.ml);else if(!state.transferred)cancelDelivery();$('feedback').textContent=state.events.at(-1)?.message||message;render();volumeRender();},onMessage:message=>{$('feedback').textContent=message;}});if(live)$('restart').hidden=true;
async function buildScene(){const THREE=await import('../node_modules/three/build/three.module.js');const host=$('scene'),scene=new THREE.Scene();scene.background=new THREE.Color(0x102c40);const camera=new THREE.PerspectiveCamera(40,1,.1,100);camera.position.set(5,4.5,8);camera.lookAt(0,.8,0);const renderer=new THREE.WebGLRenderer({antialias:true});const renderPolicy=createRoomRenderPolicy(host);host.append(renderer.domElement);scene.add(new THREE.HemisphereLight(0xffffff,0x536678,2.5));const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(3,6,4);scene.add(light);
const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,...extra});const mesh=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o};const box=(w,h,d,m,x,y,z)=>mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z);
box(7,.25,2.8,mat(0x879aa6),0,.1,0);box(1.7,.48,1.25,mat(0x788e9c),-2,.47,0);const balancePan=box(1.2,.08,.8,mat(0xc5d7dc,{metalness:.7}),-2,.75,0);const balanceFace=document.createElement('canvas');balanceFace.width=256;balanceFace.height=88;const balanceInk=balanceFace.getContext('2d'),balanceTexture=new THREE.CanvasTexture(balanceFace);balanceTexture.colorSpace=THREE.SRGBColorSpace;
mesh(new THREE.PlaneGeometry(.83,.28),new THREE.MeshBasicMaterial({map:balanceTexture}),-2,.48,.632);let lastDigits='';
function updateBalanceDigits(s){const digits=s.tared?s.massG.toFixed(3)+' g':'---- g';if(digits===lastDigits)return;lastDigits=digits;balanceInk.fillStyle='#0a292c';balanceInk.fillRect(0,0,256,88);balanceInk.fillStyle='#b7f8d5';balanceInk.font='bold 36px monospace';balanceInk.textAlign='center';balanceInk.fillText(digits,128,55);balanceTexture.needsUpdate=true}
const vessel=mesh(new THREE.CylinderGeometry(.37,.27,.3,40,1,true),mat(0xdceef5,{transparent:true,opacity:.65,side:THREE.DoubleSide}),-2,.94,0);const powder=mesh(new THREE.CylinderGeometry(.22,.25,.07,32),mat(0xf5f1dd),-2,.84,0);
const glass=mat(0xb9e8f1,{transparent:true,opacity:.35,side:THREE.DoubleSide,depthWrite:false});const beaker=mesh(new THREE.CylinderGeometry(.48,.48,1.1,48,1,true),glass,0,.86,0);const liquid=mesh(new THREE.CylinderGeometry(.44,.44,.55,40),mat(0x56bfd4,{transparent:true,opacity:.55}),0,.58,0);
const pts=FLASK_PROFILE.map(([x,y])=>new THREE.Vector2(x,y));const flask=mesh(new THREE.LatheGeometry(pts,48),glass,2,.25,0);const liquidGeometry=ml=>new THREE.LatheGeometry(visualLiquidProfile(ml).map(([r,y])=>new THREE.Vector2(r,y)),32);
const fill=mesh(liquidGeometry(20),mat(0x67c8dc,{transparent:true,opacity:.6}),2,.25,0);let shownMl=20;
function updateFill(ml){const rounded=Math.round(ml*10)/10;if(rounded===shownMl)return;shownMl=rounded;fill.geometry.dispose();fill.geometry=liquidGeometry(rounded)}mesh(new THREE.TorusGeometry(.12,.012,8,32),mat(0xe4a950),2,1.45,0).rotation.x=Math.PI/2;
const interactive=[];
function bind(o,kind,label){o.userData.operation=kind;o.userData.label=label;interactive.push(o);return o;}
const safety=bind(box(.65,.45,.55,mat(0x49a58c),-3,.47,-.85),'ppe','PPE station');
const reference=bind(mesh(new THREE.CylinderGeometry(.18,.18,.25,24),mat(0xadc0cb,{metalness:.7}),-2.85,.36,.75),'calibrate','50 g reference');
const spare=bind(mesh(new THREE.CylinderGeometry(.37,.27,.3,32,1,true),glass,-1.1,.4,.8),'container','Weighing vessel');
const tareButton=bind(box(.25,.1,.22,mat(0xe4a950),-2,.68,.65),'tare','Tare control');
const bottle=bind(mesh(new THREE.CylinderGeometry(.23,.23,.65,32),mat(0xe7e4cf),-.8,.58,-.85),'weigh','Reagent bottle');
bind(mesh(new THREE.CylinderGeometry(.12,.12,.12,24),mat(0x42948a),-.8,.96,-.85),'weigh','Reagent cap');
const stir=bind(box(.6,.15,.55,mat(0x426c88),0,.33,.75),'dissolve','Dissolution control');
const transferControl=bind(box(.55,.15,.55,mat(0x558c9a),1,.33,.75),'transfer','Transfer control');
const water=bind(mesh(new THREE.CylinderGeometry(.23,.28,.7,32),mat(0x70aabf),2.8,.6,-.8),'fill','Distilled water');
const mixControl=bind(box(.5,.15,.5,mat(0x608b77),2.6,.33,.75),'mix','Mix control');
const note=bind(box(.55,.07,.7,mat(0xd2ba8a),3,.29,.15),'record','Notebook');
const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
function pick(e){const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);return ray.intersectObjects(interactive.filter(o=>o.visible),false)[0]?.object;}
const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;padding:7px;border-radius:5px';hint.textContent='Select an instrument or use the accessible station controls.';host.append(hint);
renderer.domElement.addEventListener('pointermove',e=>{const o=pick(e);renderer.domElement.style.cursor=o?'pointer':'default';hint.textContent=o?o.userData.label+' — select to operate':'Select an instrument or use the accessible station controls.';});
renderer.domElement.addEventListener('click',e=>{const o=pick(e);if(o?.userData.operation==="fill")deliver(1);else if(o)act(o.userData.operation);});
const dragObjects=new Map([[reference,'reference'],[spare,'vessel'],[bottle,'reagent'],[beaker,'beaker'],[water,'water']]);
const targets=new Map([[balancePan,'balance'],[vessel,'vessel'],[flask,'flask']]);
// Storage rack includes representative duplicate apparatus; the model still owns each operation.
const shelfMaterial=mat(0x617b8c);for(const y of [-.8,-.15,.5])box(.9,.08,.85,shelfMaterial,-4.25,y,-2.65);for(const x of [-4.66,-3.84])box(.06,1.55,.85,shelfMaterial,x,-.15,-2.65);
const shelfReference=bind(mesh(new THREE.CylinderGeometry(.16,.16,.23,24),mat(0xadc0cb,{metalness:.7}),-4.43,.66,-2.65),'calibrate','Stored reference mass');
const shelfVessel=bind(mesh(new THREE.CylinderGeometry(.25,.20,.25,32,1,true),glass,-4.03,.68,-2.65),'container','Stored weighing vessel');
const shelfReagent=bind(mesh(new THREE.CylinderGeometry(.18,.18,.42,32),mat(0xe7e4cf),-4.25,.11,-2.65),'weigh','Stored reagent');
for(const [object,item] of [[shelfReference,'reference'],[shelfVessel,'vessel'],[shelfReagent,'reagent']])dragObjects.set(object,item);
let navigation=null;
const preview=createApparatusPreview(THREE,scene),plane=new THREE.Plane(new THREE.Vector3(0,1,0),-.5),point=new THREE.Vector3();
function aim(e){const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);}
function hit(e,objects){aim(e);return ray.intersectObjects([...objects].filter(o=>o.visible),false)[0]?.object;}
function destination(e){return targets.get(hit(e,targets.keys()));}
function repaint(){renderer.render(scene,camera);}
function clearDrag(){preview.clear();navigation?.setHolding(false);repaint();}
renderer.domElement.style.touchAction='none';
bindRoomDrag(renderer.domElement,{sourceAt:e=>hit(e,dragObjects.keys()),targetAt:destination,onStart:o=>{preview.begin(o);navigation?.setHolding(true)},onMove:(o,e)=>{const to=destination(e),kind=chemistryDropAction(state,dragObjects.get(o),to);aim(e);const contact=ray.ray.intersectPlane(plane,point)?point:null;preview.move(contact,guidanceAllowed()?!!kind:null);navigation?.setHolding(true,contact);if(guidanceAllowed())hint.textContent=kind?'Release to '+kind:'Move to a compatible station';else hint.textContent='Move apparatus';repaint();},onDrop:(o,to)=>{clearDrag();const kind=chemistryDropAction(state,dragObjects.get(o),to);if(kind==="fill")deliver(1);else if(kind)act(kind);else{$('feedback').textContent=guidanceAllowed()?'Drop rejected: incompatible destination or incomplete preparation.':'No apparatus change.';}},onCancel:clearDrag});

navigation=createChemistryNavigation(THREE,scene,camera,host,renderer.domElement,{meniscusY:()=>.25+visualMeniscusHeight(shownMl)});

const floor=box(10,.10,7,mat(0x526a78),0,-.95,0);box(10,3.5,.1,mat(0x29465a),0,.8,-3.45);for(const x of [-3.1,3.1])box(.22,.9,2.3,mat(0x6d8594),x,-.4,0);
const rig=createDemonstrator(THREE,scene);rig.root.position.set(0,-.90,-2);rig.root.scale.setScalar(1.25);rig.root.rotation.y=0;
const positions={safety:-3,balance:-2,dissolution:0,flask:2,notebook:3};
let currentX=0,frame=0,animation=null,visualMl=20,previous=0;
const stream=mesh(new THREE.CylinderGeometry(.026,.026,1,12),mat(0x83d7ee,{transparent:true,opacity:.8}),2,1.9,0);stream.visible=false;
const waterHome=water.position.clone();
// Non-interactive presentation props, isolated from instrument picking and state.
const rod=mesh(new THREE.CylinderGeometry(.018,.018,.8,12),mat(0xd6e9ee,{metalness:.2}),0,1.15,0);rod.visible=false;
const transferGhost=beaker.clone();scene.add(transferGhost);transferGhost.visible=false;
const transferStream=mesh(new THREE.CylinderGeometry(.025,.025,.65,12),mat(0x83d7ee,{transparent:true,opacity:.7}),1.65,1.7,0);transferStream.visible=false;
const swirl=new THREE.Group();scene.add(swirl);swirl.position.set(2,.62,0);swirl.visible=false;
for(let i=0;i<8;i++){const bead=new THREE.Mesh(new THREE.SphereGeometry(.028,10,8),mat(0xd1faff,{transparent:true,opacity:.65}));const a=i*Math.PI/4;bead.position.set(Math.cos(a)*.24,Math.sin(a*2)*.12,Math.sin(a)*.24);swirl.add(bead)}
let operationAnimation=null,previousVisualState=null;
const operationLabel={dissolve:'Illustrative stirring motion',transfer:'Illustrative quantitative transfer',mix:'Illustrative solution mixing'};
function resetOperation(){rod.visible=transferGhost.visible=transferStream.visible=swirl.visible=false;operationAnimation=null;$('operationVisual').textContent='Illustrative instrument motion only.'}
function announceOperation(kind){resetOperation();operationAnimation={kind,start:performance.now()};$('operationVisual').textContent=operationLabel[kind];sounds.play(kind)}
function animateOperation(ms){if(!operationAnimation)return;const {kind,start}=operationAnimation,f=presentationFrame(kind,ms-start);if(f.done){resetOperation();return}if(kind==='dissolve'){rod.visible=true;rod.position.set(Math.cos(f.angle)*.15,1.12,Math.sin(f.angle)*.15);rod.rotation.set(.12*Math.sin(f.angle),0,.12*Math.cos(f.angle))}else if(kind==='transfer'){transferGhost.visible=true;transferGhost.position.set(1.6*f.lift,.86+1.05*f.lift,0);transferGhost.rotation.z=-1.0*f.lift;transferStream.visible=f.stream}else{swirl.visible=true;swirl.rotation.y=f.angle;for(let i=0;i<swirl.children.length;i++)swirl.children[i].position.y=Math.sin(f.angle+i)*.12}}
animateDelivery=(from,to)=>{animation={start:performance.now(),from,to};visualMl=from;};
cancelDelivery=()=>{animation=null;visualMl=20;stream.visible=false;water.position.copy(waterHome);water.rotation.z=0;};
function tick(ms){const dt=Math.min(.05,Math.max(0,(ms-previous)/1000));previous=ms;rig.root.visible=guidanceAllowed();const goal=guidanceAllowed()?(positions[chemistryGuide(state,volumetric).station]??0):currentX;const delta=goal-currentX;const walking=Math.abs(delta)>.02;currentX+=Math.sign(delta)*Math.min(Math.abs(delta),dt*2);rig.root.position.x=currentX;rig.root.rotation.y=walking?Math.sign(delta)*Math.PI/2:0;rig.pose(ms/1000,{walking,gesture:animation?'pour':'idle'});if(animation){const p=Math.min(1,(ms-animation.start)/700);visualMl=animation.from+(animation.to-animation.from)*p;const lift=Math.sin(Math.PI*p);water.position.set(waterHome.x+(2.4-waterHome.x)*lift,waterHome.y+1.7*lift,waterHome.z*(1-lift));water.rotation.z=.95*lift;stream.visible=p>.20&&p<.80;if(p===1){animation=null;water.position.copy(waterHome);water.rotation.z=0;stream.visible=false;}}else visualMl=volumetric.ml;updateFill(state.volumeMl||visualMl);animateOperation(ms);navigation.tick(ms,dt);if(renderPolicy.allowFrame(ms))renderer.render(scene,camera);frame=requestAnimationFrame(tick);}
frame=requestAnimationFrame(tick);window.addEventListener('pagehide',()=>cancelAnimationFrame(frame),{once:true});

const display=document.createElement('div');display.style.cssText='position:absolute;left:12px;top:12px;background:#102334e8;padding:8px;border-radius:6px;font:14px monospace';host.append(display);
const resize=()=>{const w=host.clientWidth,h=host.clientHeight;renderPolicy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.render(scene,camera)};new ResizeObserver(resize).observe(host);
sceneUpdate=s=>{if(previousVisualState?.ppe&&!s.ppe)resetOperation();else if(previousVisualState?.ppe){const operation=observedOperation(previousVisualState,s);if(operation)announceOperation(operation)}previousVisualState={ppe:s.ppe,dissolved:s.dissolved,transferred:s.transferred,mixed:s.mixed};spare.visible=!s.container;vessel.visible=s.container;powder.visible=s.massG>0&&!s.dissolved;liquid.visible=s.dissolved&&!s.transferred;fill.visible=s.transferred;if(s.transferred)updateFill(s.volumeMl||(animation?visualMl:volumetric.ml));shelfVessel.visible=!s.container;updateBalanceDigits(s);display.textContent='BALANCE '+(s.tared?s.massG.toFixed(3)+' g':'not tared')+' | FLASK '+s.volumeMl.toFixed(1)+' mL';renderer.render(scene,camera)};resize();sceneUpdate(state);}
buildScene().catch(()=>{$('scene').textContent='3D preview unavailable. All accessible practical controls remain functional.'});
