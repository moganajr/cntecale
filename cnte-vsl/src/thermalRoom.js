import {newThermalRoom,thermalAction,thermalAssessment,thermalAnalysis,thermalGuide} from './thermalPractical.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
import {bindRoomDrag,createApparatusPreview} from './directManipulation.js';
import {createChemistryNavigation} from './chemistryNavigationClient.js';
import {createDemonstrator} from './roomAvatar.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
import {attachProfCepres} from './profCepres.js';
const $=id=>document.getElementById(id),examMode=new URLSearchParams(location.search).get('exam')==='1';
let state=newThermalRoom(),exam=null,view={model:null,canAct:false,guidance:false},sceneUpdate=()=>{},lastChart='';
const allowed=()=>examMode?view.guidance:$('localMode').value==='guided'||$('localGuide').checked;
const canAct=()=>!examMode||view.canAct;
const instructorPanel=attachProfCepres({laboratory:'thermal',guide:$('guide'),isAllowed:allowed});
function renderChart(){
 const points=state.points,signature=JSON.stringify(points);if(signature===lastChart)return;lastChart=signature;
 const svg=$('curve'),ns='http://www.w3.org/2000/svg';svg.replaceChildren();
 function add(tag,attributes,text){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attributes))n.setAttribute(k,v);if(text)n.textContent=text;svg.append(n)}
 for(const y of [0,10,20,30,40]){const py=145-y/40*125;add('line',{x1:36,y1:py,x2:304,y2:py,stroke:'#b0c4cd'});add('text',{x:8,y:py+4,fill:'#304b59','font-size':11},String(y))}
 for(const x of [0,15,30,45,60])add('text',{x:36+x/60*268,y:161,fill:'#304b59','font-size':10,'text-anchor':'middle'},String(x));
 add('text',{x:170,y:176,fill:'#304b59','font-size':10,'text-anchor':'middle'},'Virtual time (s)');
 if(points.length){add('polyline',{points:points.map(p=>(36+p.timeS/60*268)+','+(145-p.temperatureC/40*125)).join(' '),fill:'none',stroke:'#b65135','stroke-width':2.5});for(const p of points)add('circle',{cx:36+p.timeS/60*268,cy:145-p.temperatureC/40*125,r:3,fill:'#b65135'})}
}
function render(updateScene=true){
 const a=view.model?.attempt,approved=a?.review?.decision==='approved',r=state.records[0];
 $('assignment').textContent=examMode?(a?.assignment.prompt||'Waiting for calorimetry assignment.'):'Determine specific heat using '+state.assignedMassG+' g of '+state.sampleLabel+' and '+state.energyTargetJ+' J of virtual energy.';
 $('guide').textContent=allowed()?thermalGuide(state):'';
 $('massReading').textContent=state.loaded?'Water mass: '+state.massG.toFixed(1)+' g':'Water mass: —';
 $('temperatureReading').textContent=state.thermometer?'Thermometer: '+state.temperatureC.toFixed(1)+' °C':'Thermometer: —';
 $('energyReading').textContent='Virtual energy: '+state.energyJ.toFixed(0)+' J / '+state.energyTargetJ+' J · '+state.timeS+' s';
 const assessment=examMode?a?.assessment:thermalAssessment(state);instructorPanel.update(assessment);$('score').textContent=assessment?'Score: '+assessment.score+'/100':'Examination assessment pending';
 $('notebook').textContent=r?JSON.stringify({sample:r.sample,massG:r.massG,energyJ:r.energyJ,initialC:r.initialC,finalC:r.finalC,reportedC:r.reportedC},null,2):'No observations.';
 const analysis=(allowed()||approved)&&r?thermalAnalysis(r):null;
 $('analysis').hidden=!analysis;$('analysis').textContent=analysis?'Calculated specific heat '+analysis.specificHeat.toFixed(4)+' J/g·°C; illustrative standard uncertainty ±'+analysis.standardUncertainty.toFixed(4)+' J/g·°C; energy balance residual '+analysis.energyBalanceJ.toFixed(1)+' J. Assumed independent measurement uncertainties.':'';
 $('export').hidden=examMode;$('export').disabled=!r||examMode;
 document.querySelectorAll('[data-act]').forEach(b=>b.disabled=!canAct());renderChart();if(updateScene)sceneUpdate(state);
}
function action(kind){
 if(!canAct())return;
 let id=kind;if(kind==='initial')id+=':'+$('initial').valueAsNumber;if(kind==='final')id+=':'+$('final').valueAsNumber;if(kind==='calculate')id+=':'+$('calculation').valueAsNumber;
 if(examMode){exam?.send(id);return}
 try{$('feedback').textContent=thermalAction(state,id);render()}catch(e){$('feedback').textContent=e.message}
}
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>action(b.dataset.act);
$('reset').onclick=()=>{if(examMode)return;state=newThermalRoom($('sample').value);for(const id of ['initial','final','calculation'])$(id).value='';render()};
$('localMode').onchange=()=>{$('localGuideLabel').hidden=$('localMode').value!=='independent';render(false)};$('localGuide').onchange=()=>render(false);
$('export').onclick=()=>{if(examMode||!state.records.length)return;const url=URL.createObjectURL(new Blob([JSON.stringify({schema:1,simulationOnly:true,records:state.records,analysis:thermalAnalysis(state.records[0]),assessment:thermalAssessment(state)},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='cnte-vsl-calorimetry-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
if(examMode){$('localConfig').hidden=true;exam=attachImmersiveExam({laboratory:'thermal',onState:next=>{state=next;render()},onView:next=>{view=next;render(false)},onMessage:message=>{$('feedback').textContent=message}})}
render();
async function buildScene(){
 const T=await import('../node_modules/three/build/three.module.js'),host=$('scene'),scene=new T.Scene();scene.background=new T.Color(0x102c40);
 const camera=new T.PerspectiveCamera(40,1,.1,100);camera.position.set(5,4.5,8);camera.lookAt(0,.8,0);
 const renderer=new T.WebGLRenderer({antialias:true});const renderPolicy=createRoomRenderPolicy(host);host.append(renderer.domElement);
 scene.add(new T.HemisphereLight(0xffffff,0x536678,2.4));const light=new T.DirectionalLight(0xffffff,2);light.position.set(3,6,4);scene.add(light);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,...extra}),glass=mat(0xb9e8f1,{transparent:true,opacity:.35,side:T.DoubleSide,depthWrite:false});
 const mesh=(p,g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o},box=(p,w,h,d,m,x,y,z)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);
 box(scene,7,.25,2.8,mat(0x879aa6),0,.1,0);
 const clickable=[],bind=(o,id,label)=>{o.userData={id,label};clickable.push(o);return o},group=(id,label)=>{const g=new T.Group();scene.add(g);return bind(g,id,label)};
 bind(box(scene,.65,.45,.55,mat(0x49a58c),-2.85,.47,1.05),'ppe','PPE station');
 const calorimeter=group('calorimeter','Insulated virtual calorimeter');
 mesh(calorimeter,new T.CylinderGeometry(.48,.42,.74,40,1,true),mat(0x91b6c4,{side:T.DoubleSide,transparent:true,opacity:.58,depthWrite:false}),0,.37,0);
 mesh(calorimeter,new T.CylinderGeometry(.55,.55,.08,40),mat(0x607c91),0,.02,0);
 mesh(calorimeter,new T.CylinderGeometry(.52,.52,.08,40),mat(0xa8c4d0),0,.78,0);
 const liquid=mesh(calorimeter,new T.CylinderGeometry(.39,.39,.45,32),mat(0x65bcda,{transparent:true,opacity:.65}),0,.25,0);
 const sample=group('load','Virtual water sample');mesh(sample,new T.CylinderGeometry(.27,.27,.6,32),glass,0,.30,0);mesh(sample,new T.CylinderGeometry(.24,.24,.45,32),mat(0x71cbe2,{transparent:true,opacity:.7}),0,.23,0);sample.position.set(-.25,.25,.65);
 const thermo=group('thermometer','Virtual thermometer');
 mesh(thermo,new T.CylinderGeometry(.065,.065,1.35,20),glass,0,.68,0);
 const mercury=mesh(thermo,new T.CylinderGeometry(.032,.032,1,16),mat(0xc74c41),0,.2,0);
 mesh(thermo,new T.SphereGeometry(.085,20,12),mat(0xc74c41),0,.05,0);
 for(let i=0;i<=10;i++)box(thermo,.10,.008,.015,mat(0xdceef5),.08,.15+i*.115,.065);
 const energy=bind(box(scene,.85,.20,.65,mat(0x547e8d),2.25,.36,.7),'heat','Virtual energy step control');
 const pulse=mesh(scene,new T.TorusGeometry(.52,.028,8,48),mat(0xe0ab53,{emissive:0x4b260b,emissiveIntensity:.7}),1,.30,0);pulse.rotation.x=Math.PI/2;pulse.visible=false;
 bind(box(scene,.55,.07,.60,mat(0xd2ba8a),2.9,.29,-.1),'record','Observation notebook');
 const ray=new T.Raycaster(),pointer=new T.Vector2();
 function aim(e){const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera)}
 function hit(e,items){aim(e);for(const h of ray.intersectObjects(items,true)){let o=h.object;while(o&&!o.userData.id)o=o.parent;if(o)return o}return null}
 const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;padding:7px;border-radius:5px';hint.textContent='Select an instrument or use accessible controls.';host.append(hint);
 renderer.domElement.addEventListener('pointermove',e=>{const o=hit(e,clickable);hint.textContent=o?o.userData.label:'Select an instrument or use accessible controls.'});
 renderer.domElement.addEventListener('click',e=>{const o=hit(e,clickable);if(o)action(o.userData.id)});
 const preview=createApparatusPreview(T,scene),plane=new T.Plane(new T.Vector3(0,1,0),-.5),point=new T.Vector3();let nav=null;
 const repaint=()=>renderer.render(scene,camera),clear=()=>{preview.clear();nav?.setHolding(false);repaint()};
 bindRoomDrag(renderer.domElement,{sourceAt:e=>hit(e,[thermo,sample]),targetAt:e=>hit(e,[calorimeter]),onStart:o=>{preview.begin(o);nav?.setHolding(true)},onMove:(o,e)=>{const target=hit(e,[calorimeter]);aim(e);const position=ray.ray.intersectPlane(plane,point)?point:null;preview.move(position,allowed()?!!target:null);nav?.setHolding(true,position);hint.textContent=allowed()?(target?'Release to calorimeter':'Move toward the calorimeter'):'Move apparatus';repaint()},onDrop:(o,to)=>{clear();if(to)action(o.userData.id);else $('feedback').textContent='No apparatus change.'},onCancel:clear});
 renderer.domElement.style.touchAction='none';
 box(scene,10,.10,7,mat(0x526a78),0,-.95,0);box(scene,10,3.5,.1,mat(0x29465a),0,.8,-3.45);for(const x of [-3,3])box(scene,.22,.9,2.3,mat(0x6d8594),x,-.4,0);
 const shelf=mat(0x617b8c);for(const y of [-.8,-.15,.5])box(scene,.9,.08,.85,shelf,-4.25,y,-2.65);for(const x of [-4.66,-3.84])box(scene,.06,1.55,.85,shelf,x,-.15,-2.65);
 nav=createChemistryNavigation(T,scene,camera,host,renderer.domElement,{meniscusY:()=>1.01+1.15*(state.temperatureC??0)/50,meniscusX:1,eyeLabel:'Thermometer close-up'});
 const instructor=createDemonstrator(T,scene);instructor.root.position.set(0,-.9,-2);let frame=0,previous=0,pulseUntil=0,oldSteps=null;
 function tick(ms){const dt=Math.min(.05,Math.max(0,(ms-previous)/1000));previous=ms;instructor.root.visible=allowed();if(instructor.root.visible)instructor.pose(ms/1000);pulse.visible=ms<pulseUntil;if(pulse.visible)pulse.scale.setScalar(1+.03*Math.sin(ms/60));nav.tick(ms,dt);if(renderPolicy.allowFrame(ms))repaint();frame=requestAnimationFrame(tick)}
 frame=requestAnimationFrame(tick);window.addEventListener('pagehide',()=>cancelAnimationFrame(frame),{once:true});
 function resize(){const w=host.clientWidth,h=host.clientHeight;renderPolicy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();repaint()}new ResizeObserver(resize).observe(host);
 sceneUpdate=s=>{calorimeter.position.set(...(s.calorimeter?[1,.25,0]:[-1.7,.25,-.5]));thermo.position.set(...(s.thermometer?[1,.86,0]:[-1.3,.25,.8]));liquid.visible=s.loaded;mercury.visible=s.thermometer;const h=Math.max(.01,(s.temperatureC??0)/50*1.15);mercury.scale.y=h;mercury.position.y=.15+h/2;if(oldSteps!==null&&s.steps>oldSteps)pulseUntil=performance.now()+700;if(s.steps===0)pulseUntil=0;oldSteps=s.steps;repaint()};
 resize();sceneUpdate(state);
}
buildScene().catch(()=>{$('scene').textContent='3D preview unavailable; accessible calorimetry controls remain available.'});
