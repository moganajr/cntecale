import {newDilutionRoom,dilutionAction,dilutionAssessment,dilutionAnalysis,dilutionGuide} from './dilutionPractical.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
import {bindRoomDrag,createApparatusPreview} from './directManipulation.js';
import {createChemistryNavigation} from './chemistryNavigationClient.js';
import {createDemonstrator} from './roomAvatar.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
import {attachProfCepres} from './profCepres.js';
import {FLASK_PROFILE,visualLiquidProfile,visualMeniscusHeight} from './chemistrySpatialView.js';
const $=id=>document.getElementById(id),examMode=new URLSearchParams(location.search).get('exam')==='1';
let state=newDilutionRoom(),exam=null,view={model:null,canAct:false,guidance:false},sceneUpdate=()=>{};
const allowed=()=>examMode?view.guidance:$('localMode').value==='guided'||$('localGuide').checked;
const canAct=()=>!examMode||view.canAct;
const instructorPanel=attachProfCepres({laboratory:'dilution',guide:$('guide'),isAllowed:allowed});
function render(updateScene=true){
 const a=view.model?.attempt,approved=a?.review?.decision==='approved',r=state.records[0];
 $('assignment').textContent=examMode?(a?.assignment.prompt||'Waiting for dilution assignment.'):'Dilute virtual '+state.sampleLabel+' ('+state.stockM.toFixed(3)+' mol/L) to '+state.targetM.toFixed(3)+' mol/L in '+state.finalMl+' mL.';
 $('guide').textContent=allowed()?dilutionGuide(state):'';
 $('aliquotReading').textContent='Measured aliquot: '+(state.aspiratedMl?state.aspiratedMl.toFixed(1)+' mL':'not measured');
 $('volumeReading').textContent='Flask: '+state.volumeMl.toFixed(1)+' mL';
 const assessment=examMode?a?.assessment:dilutionAssessment(state);
 instructorPanel.update(assessment);$('score').textContent=assessment?'Score: '+assessment.score+'/100':'Examination assessment pending';
 $('notebook').textContent=r?JSON.stringify(r,null,2):'No observations.';
 const analysis=(allowed()||approved)&&r?dilutionAnalysis(r):null;
 $('analysis').hidden=!analysis;$('analysis').textContent=analysis?'Calculated concentration '+analysis.concentration.toFixed(5)+' mol/L; illustrative standard uncertainty ±'+analysis.standardUncertainty.toFixed(5)+' mol/L (assuming independent pipette 0.1 mL and flask 0.5 mL uncertainties).':'';
 $('export').hidden=examMode;$('export').disabled=!r||examMode;
 document.querySelectorAll('[data-act]').forEach(b=>b.disabled=!canAct());
 if(updateScene)sceneUpdate(state);
}
function action(kind){
 if(!canAct())return;
 let id=kind;if(kind==='plan')id+=':'+$('plan').valueAsNumber;if(kind==='aspirate')id+=':'+$('aliquot').valueAsNumber;if(kind==='meniscus')id+=':'+$('volume').valueAsNumber+':'+$('eyeLevel').checked;if(kind==='calculate')id+=':'+$('calculation').valueAsNumber;
 if(examMode){exam?.send(id);return}
 try{$('feedback').textContent=dilutionAction(state,id);render()}catch(e){$('feedback').textContent=e.message}
}
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>action(b.dataset.act);
$('reset').onclick=()=>{if(examMode)return;state=newDilutionRoom($('sample').value);for(const id of ['plan','aliquot','volume','calculation'])$(id).value='';$('eyeLevel').checked=false;$('feedback').textContent='New practice started.';render()};
$('localMode').onchange=()=>{$('localGuideLabel').hidden=$('localMode').value!=='independent';render(false)};
$('localGuide').onchange=()=>render(false);
$('export').onclick=()=>{if(examMode||!state.records.length)return;const url=URL.createObjectURL(new Blob([JSON.stringify({schema:1,simulationOnly:true,records:state.records,analysis:dilutionAnalysis(state.records[0]),assessment:dilutionAssessment(state)},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='cnte-vsl-dilution-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
if(examMode){$('localConfig').hidden=true;exam=attachImmersiveExam({laboratory:'dilution',onState:next=>{state=next;render()},onView:next=>{view=next;render(false)},onMessage:message=>{$('feedback').textContent=message}})}
render();
async function buildScene(){
 const T=await import('../node_modules/three/build/three.module.js'),host=$('scene'),scene=new T.Scene();scene.background=new T.Color(0x102c40);
 const camera=new T.PerspectiveCamera(40,1,.1,100);camera.position.set(5,4.5,8);camera.lookAt(0,.8,0);
 const renderer=new T.WebGLRenderer({antialias:true});const renderPolicy=createRoomRenderPolicy(host);host.append(renderer.domElement);
 scene.add(new T.HemisphereLight(0xffffff,0x536678,2.4));const light=new T.DirectionalLight(0xffffff,2);light.position.set(3,6,4);scene.add(light);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,...extra}),glass=mat(0xb9e8f1,{transparent:true,opacity:.35,side:T.DoubleSide,depthWrite:false});
 const mesh=(g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o},box=(w,h,d,m,x,y,z)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z);
 box(7,.25,2.8,mat(0x879aa6),0,.1,0);
 const clickable=[],bind=(o,id,label)=>{o.userData={id,label};clickable.push(o);return o};
 const safety=bind(box(.65,.45,.55,mat(0x49a58c),-2.85,.47,1.05),'ppe','PPE station');
 const pipette=bind(mesh(new T.CylinderGeometry(.065,.065,1.25,24,1,true),glass,-1.65,.48,.75),'pipette','Virtual pipette');pipette.rotation.z=Math.PI/2;
 const pipetteFill=mesh(new T.CylinderGeometry(.048,.048,1,20),mat(0x67c8dc,{transparent:true,opacity:.7}),-1.65,.48,.75);pipetteFill.rotation.z=Math.PI/2;
 bind(box(.6,.17,.5,mat(0x426c88),-1.3,.36,-.7),'rinse','Pipette preparation station');
 const stock=bind(mesh(new T.CylinderGeometry(.25,.25,.75,32),mat(0x5eabb7),-.15,.67,.65),'aspirate','Virtual stock solution');
 const flask=bind(mesh(new T.LatheGeometry(FLASK_PROFILE.map(([r,y])=>new T.Vector2(r,y)),48),glass,1.4,.25,0),'transfer','Volumetric flask');
 const geometry=ml=>new T.LatheGeometry(visualLiquidProfile(ml).map(([r,y])=>new T.Vector2(r,y)),32);
 const fill=mesh(geometry(0),mat(0x67c8dc,{transparent:true,opacity:.65}),1.4,.25,0);let shown=0;
 mesh(new T.TorusGeometry(.12,.012,8,32),mat(0xe4a950),1.4,1.45,0).rotation.x=Math.PI/2;
 bind(mesh(new T.CylinderGeometry(.24,.24,.7,32),mat(0x82b7c7),2.7,.6,-.75),'deliver:1','Virtual solvent bottle');
 bind(box(.55,.12,.5,mat(0x608b77),2.25,.33,.75),'mix','Mixing station');
 bind(box(.5,.07,.65,mat(0xd2ba8a),2.9,.29,.15),'record','Notebook');
 const ray=new T.Raycaster(),pointer=new T.Vector2();
 function aim(e){const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera)}
 function hit(e,list){aim(e);return ray.intersectObjects([...list].filter(o=>o.visible),false)[0]?.object}
 const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;padding:7px;border-radius:5px';hint.textContent='Select an instrument or use accessible controls.';host.append(hint);
 renderer.domElement.addEventListener('pointermove',e=>{const o=hit(e,clickable);hint.textContent=o?o.userData.label:'Select an instrument or use accessible controls.'});
 renderer.domElement.addEventListener('click',e=>{const o=hit(e,clickable);if(o)action(o.userData.id)});
 const targets=new Map([[stock,'aspirate'],[flask,'transfer']]),preview=createApparatusPreview(T,scene),plane=new T.Plane(new T.Vector3(0,1,0),-.5),point=new T.Vector3();
 let navigation=null;
 const repaint=()=>renderer.render(scene,camera),clear=()=>{preview.clear();navigation?.setHolding(false);repaint()};
 renderer.domElement.style.touchAction='none';
 bindRoomDrag(renderer.domElement,{sourceAt:e=>hit(e,[pipette]),targetAt:e=>targets.get(hit(e,targets.keys())),onStart:o=>{preview.begin(o);navigation?.setHolding(true)},onMove:(o,e)=>{const target=targets.get(hit(e,targets.keys()));aim(e);const contact=ray.ray.intersectPlane(plane,point)?point:null;preview.move(contact,allowed()?!!target:null);navigation?.setHolding(true,contact);repaint()},onDrop:(o,to)=>{clear();if(to)action(to)},onCancel:clear});
 box(10,.10,7,mat(0x526a78),0,-.95,0);box(10,3.5,.1,mat(0x29465a),0,.8,-3.45);for(const x of [-3,3])box(.22,.9,2.3,mat(0x6d8594),x,-.4,0);
 const shelf=mat(0x617b8c);for(const y of [-.8,-.15,.5])box(.9,.08,.85,shelf,-4.25,y,-2.65);for(const x of [-4.66,-3.84])box(.06,1.55,.85,shelf,x,-.15,-2.65);
 navigation=createChemistryNavigation(T,scene,camera,host,renderer.domElement,{meniscusY:()=>.25+visualMeniscusHeight(state.volumeMl),meniscusX:1.4});
 const instructor=createDemonstrator(T,scene);instructor.root.position.set(0,-.9,-2);let frame=0,previous=0;
 function tick(ms){const dt=Math.min(.05,Math.max(0,(ms-previous)/1000));previous=ms;instructor.root.visible=allowed();if(instructor.root.visible)instructor.pose(ms/1000);navigation.tick(ms,dt);if(renderPolicy.allowFrame(ms))repaint();frame=requestAnimationFrame(tick)}
 frame=requestAnimationFrame(tick);window.addEventListener('pagehide',()=>cancelAnimationFrame(frame),{once:true});
 function resize(){const w=host.clientWidth,h=host.clientHeight;renderPolicy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();repaint()}
 new ResizeObserver(resize).observe(host);
 sceneUpdate=s=>{pipetteFill.visible=s.aspiratedMl>0&&!s.transferred;pipetteFill.scale.y=Math.max(.02,s.aspiratedMl/50);fill.visible=s.transferred;if(shown!==s.volumeMl){shown=s.volumeMl;fill.geometry.dispose();fill.geometry=geometry(shown)}repaint()};
 resize();sceneUpdate(state);
}
buildScene().catch(()=>{$('scene').textContent='3D preview unavailable; accessible dilution controls remain available.'});
