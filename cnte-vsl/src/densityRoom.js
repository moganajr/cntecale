import {newDensityRoom,densityAction,densityAssessment,densityAnalysis,densityGuide} from './densityPractical.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
import {bindRoomDrag,createApparatusPreview} from './directManipulation.js';
import {createChemistryNavigation} from './chemistryNavigationClient.js';
import {createDemonstrator} from './roomAvatar.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
import {attachProfCepres} from './profCepres.js';
const $=id=>document.getElementById(id),examMode=new URLSearchParams(location.search).get('exam')==='1';
let state=newDensityRoom(),exam=null,view={model:null,canAct:false,guidance:false},sceneUpdate=()=>{};
const allowed=()=>examMode?view.guidance:$('localMode').value==='guided'||$('localGuide').checked;
const canAct=()=>!examMode||view.canAct;
const instructorPanel=attachProfCepres({laboratory:'density',guide:$('guide'),isAllowed:allowed});
function render(updateScene=true){
 const a=view.model?.attempt,approved=a?.review?.decision==='approved',r=state.records[0];
 $('assignment').textContent=examMode?(a?.assignment.prompt||'Waiting for density assignment.'):'Determine the density of '+state.sampleLabel+'.';
 $('guide').textContent=allowed()?densityGuide(state):'';
 $('massReading').textContent=state.weighed?'Net mass: '+state.massG.toFixed(3)+' g':'Net mass: —';
 $('volumeReading').textContent=state.collected?'Cylinder: '+state.volumeMl.toFixed(1)+' mL':'Cylinder: —';
 const assessment=examMode?a?.assessment:densityAssessment(state);
 instructorPanel.update(assessment);$('score').textContent=assessment?'Score: '+assessment.score+'/100':'Examination assessment pending';
 $('notebook').textContent=r?JSON.stringify(r,null,2):'No observations.';
 const analysis=(allowed()||approved)&&r?densityAnalysis(r):null;
 $('analysis').hidden=!analysis;$('analysis').textContent=analysis?'Calculated density '+analysis.density.toFixed(4)+' g/mL; illustrative standard uncertainty ±'+analysis.standardUncertainty.toFixed(4)+' g/mL (assuming 0.002 g and 0.5 mL independent uncertainties).':'';
 $('export').hidden=examMode;$('export').disabled=!r||examMode;
 document.querySelectorAll('[data-act]').forEach(b=>b.disabled=!canAct());
 if(updateScene)sceneUpdate(state);
}
function action(kind){
 if(!canAct())return;
 let id=kind;if(kind==='calibrate')id+=':'+$('reference').valueAsNumber;if(kind==='observe')id+=':'+$('volume').valueAsNumber+':'+$('eyeLevel').checked;if(kind==='calculate')id+=':'+$('calculation').valueAsNumber;
 if(examMode){exam?.send(id);return}
 try{$('feedback').textContent=densityAction(state,id);render()}catch(e){$('feedback').textContent=e.message}
}
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>action(b.dataset.act);
$('reset').onclick=()=>{if(examMode)return;state=newDensityRoom($('sample').value);$('volume').value=$('calculation').value='';$('eyeLevel').checked=false;$('feedback').textContent='New practice started.';render()};
$('localMode').onchange=()=>{$('localGuideLabel').hidden=$('localMode').value!=='independent';render(false)};
$('localGuide').onchange=()=>render(false);
$('export').onclick=()=>{if(examMode||!state.records.length)return;const url=URL.createObjectURL(new Blob([JSON.stringify({schema:1,simulationOnly:true,records:state.records,analysis:densityAnalysis(state.records[0]),assessment:densityAssessment(state)},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='cnte-vsl-density-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
if(examMode){$('localConfig').hidden=true;exam=attachImmersiveExam({laboratory:'density',onState:next=>{state=next;render()},onView:next=>{view=next;render(false)},onMessage:message=>{$('feedback').textContent=message}})}
render();

async function buildScene(){
 const T=await import('../node_modules/three/build/three.module.js'),host=$('scene'),scene=new T.Scene();scene.background=new T.Color(0x102c40);
 const camera=new T.PerspectiveCamera(40,1,.1,100);camera.position.set(4.7,3.8,7.5);camera.lookAt(0,.8,0);
 const renderer=new T.WebGLRenderer({antialias:true});const renderPolicy=createRoomRenderPolicy(host);host.append(renderer.domElement);
 scene.add(new T.HemisphereLight(0xffffff,0x536678,2.4));const light=new T.DirectionalLight(0xffffff,2);light.position.set(3,6,4);scene.add(light);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,...extra}),glass=mat(0xb9e8f1,{transparent:true,opacity:.35,side:T.DoubleSide,depthWrite:false});
 const mesh=(g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o},box=(w,h,d,m,x,y,z)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z);
 box(6.5,.25,2.8,mat(0x879aa6),0,.1,0);box(1.6,.48,1.2,mat(0x788e9c),-1.75,.47,0);
 const clickable=[],bind=(o,id,label)=>{o.userData={id,label};clickable.push(o);return o};
 const safety=bind(box(.65,.45,.55,mat(0x49a58c),-2.85,.47,1.05),'ppe','PPE station');
 const pan=bind(box(1.2,.08,.8,mat(0xc5d7dc,{metalness:.7}),-1.75,.75,0),'weigh','Balance pan');
 const reference=bind(mesh(new T.CylinderGeometry(.18,.18,.24,24),mat(0xadc0cb,{metalness:.7}),-2.4,.38,.75),'calibrate','Reference mass');
 const spare=bind(mesh(new T.CylinderGeometry(.29,.25,.30,32,1,true),glass,-.85,.4,.75),'container','Empty sample vessel');
 const vessel=mesh(new T.CylinderGeometry(.29,.25,.30,32,1,true),glass,-1.75,.93,0);
 const tare=bind(box(.25,.1,.22,mat(0xe4a950),-1.75,.68,.65),'tare','Tare button');
 const sample=bind(mesh(new T.CylinderGeometry(.24,.24,.65,32),mat(0x5eabb7),-.3,.6,-.65),'collect','Assigned sample bottle');
 const cylinder=bind(mesh(new T.CylinderGeometry(.24,.24,1.5,40,1,true),glass,1.35,1.02,0),'observe','Graduated cylinder');
 box(.65,.08,.65,mat(0x718da0),1.35,.25,0);
 const fill=mesh(new T.CylinderGeometry(.22,.22,1,32),mat(0x67c8dc,{transparent:true,opacity:.65}),1.35,.3,0);
 for(let i=0;i<=10;i++)box(i%2===0?.15:.08,.012,.012,mat(0xdceef5),1.45,.28+i*.14,.245);
 bind(box(.55,.12,.5,mat(0x608b77),2.3,.33,.65),'calculate','Calculation station');
 bind(box(.5,.07,.65,mat(0xd2ba8a),2.7,.29,-.1),'record','Notebook');
 const ray=new T.Raycaster(),pointer=new T.Vector2();
 function aim(e){const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera)}
 function hit(e,list){aim(e);return ray.intersectObjects([...list].filter(o=>o.visible),false)[0]?.object}
 const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;padding:7px;border-radius:5px';hint.textContent='Select an instrument or use accessible controls.';host.append(hint);
 renderer.domElement.addEventListener('pointermove',e=>{const o=hit(e,clickable);hint.textContent=o?o.userData.label:'Select an instrument or use accessible controls.'});
 renderer.domElement.addEventListener('click',e=>{const o=hit(e,clickable);if(o)action(o.userData.id)});
 const sources=new Map([[reference,'reference'],[spare,'vessel'],[sample,'sample']]),targets=new Map([[pan,'balance'],[cylinder,'cylinder']]),preview=createApparatusPreview(T,scene),plane=new T.Plane(new T.Vector3(0,1,0),-.5),point=new T.Vector3();
 const route=(source,destination)=>destination==='balance'?(source==='reference'?'calibrate':source==='vessel'?'container':null):destination==='cylinder'&&source==='sample'?'collect':null;
 let navigation=null;
 const repaint=()=>renderer.render(scene,camera),clear=()=>{preview.clear();navigation?.setHolding(false);repaint()};
 renderer.domElement.style.touchAction='none';renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','Interactive density measurement apparatus');renderer.domElement.addEventListener('pointerdown',()=>renderer.domElement.focus({preventScroll:true}));
 bindRoomDrag(renderer.domElement,{sourceAt:e=>hit(e,sources.keys()),targetAt:e=>targets.get(hit(e,targets.keys())),onStart:o=>{preview.begin(o);navigation?.setHolding(true)},onMove:(o,e)=>{const target=targets.get(hit(e,targets.keys())),id=route(sources.get(o),target);aim(e);const contact=ray.ray.intersectPlane(plane,point)?point:null;preview.move(contact,allowed()?!!id:null);navigation?.setHolding(true,contact);hint.textContent=allowed()?(id?'Release to apparatus':'Choose the matching station'):'Move apparatus';repaint()},onDrop:(o,to)=>{clear();const id=route(sources.get(o),to);if(id)action(id);else $('feedback').textContent='No apparatus change.'},onCancel:clear});
 box(10,.10,7,mat(0x526a78),0,-.95,0);box(10,3.5,.1,mat(0x29465a),0,.8,-3.45);for(const x of [-3,3])box(.22,.9,2.3,mat(0x6d8594),x,-.4,0);
 const shelf=mat(0x617b8c);for(const y of [-.8,-.15,.5])box(.9,.08,.85,shelf,-4.25,y,-2.65);for(const x of [-4.66,-3.84])box(.06,1.55,.85,shelf,x,-.15,-2.65);
 navigation=createChemistryNavigation(T,scene,camera,host,renderer.domElement,{meniscusY:()=>.28+state.volumeMl/100*1.4,meniscusX:1.35,eyeLabel:'Eye-level cylinder'});
 const instructor=createDemonstrator(T,scene);instructor.root.position.set(0,-.9,-2);let frame=0,previous=0;
 function tick(ms){const dt=Math.min(.05,Math.max(0,(ms-previous)/1000));previous=ms;instructor.root.visible=allowed();if(instructor.root.visible)instructor.pose(ms/1000);navigation.tick(ms,dt);if(renderPolicy.allowFrame(ms))repaint();frame=requestAnimationFrame(tick)}
 frame=requestAnimationFrame(tick);window.addEventListener('pagehide',()=>cancelAnimationFrame(frame),{once:true});
 function resize(){const w=host.clientWidth,h=host.clientHeight;renderPolicy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();repaint()}
 new ResizeObserver(resize).observe(host);
 sceneUpdate=s=>{spare.visible=!s.container;vessel.visible=s.container;fill.visible=s.collected;const height=Math.max(.01,s.volumeMl/100*1.4);fill.scale.y=height;fill.position.y=.28+height/2;repaint()};
 resize();sceneUpdate(state);
}
buildScene().catch(()=>{$('scene').textContent='3D preview unavailable; accessible measurement controls remain available.'});
