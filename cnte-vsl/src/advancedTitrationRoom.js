import {newAdvancedTitration,advancedTitrationAction,advancedTitrationAssessment,advancedTitrationAnalysis,advancedTitrationGuide} from './advancedTitration.js';
import {roomPH} from './titrationRoomState.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
import {createChemistryNavigation} from './chemistryNavigationClient.js';
import {createDemonstrator} from './roomAvatar.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
import {attachProfCepres} from './profCepres.js';
const $=id=>document.getElementById(id),examMode=new URLSearchParams(location.search).get('exam')==='1';
let state=newAdvancedTitration(),exam=null,view={model:null,canAct:false,guidance:false},sceneUpdate=()=>{},lastChart='';
const allowed=()=>examMode?view.guidance:$('localMode').value==='guided'||$('localGuide').checked;
const canAct=()=>!examMode||view.canAct;
const instructorPanel=attachProfCepres({laboratory:'advanced-titration',guide:$('guide'),isAllowed:allowed});
const ph=()=>examMode?state.trial.pH:roomPH(state.trial);
function renderChart(){
 const points=state.points.length?state.points:state.records.at(-1)?.points||[],signature=JSON.stringify(points);if(signature===lastChart)return;lastChart=signature;
 const svg=$('curve'),ns='http://www.w3.org/2000/svg';svg.replaceChildren();
 function add(tag,attributes,text){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attributes))n.setAttribute(k,v);if(text)n.textContent=text;svg.append(n)}
 for(const y of [0,7,14]){const py=145-y/14*125;add('line',{x1:36,y1:py,x2:304,y2:py,stroke:'#b0c4cd'});add('text',{x:8,y:py+4,fill:'#304b59','font-size':11},String(y))}
 for(const x of [0,10,20,30,40,50])add('text',{x:36+x/50*268,y:161,fill:'#304b59','font-size':10,'text-anchor':'middle'},String(x));
 add('text',{x:170,y:176,fill:'#304b59','font-size':10,'text-anchor':'middle'},'Delivered volume (mL)');
 if(points.length)add('polyline',{points:points.map(p=>(36+p.volumeMl/50*268)+','+(145-p.pH/14*125)).join(' '),fill:'none',stroke:'#0a8584','stroke-width':2.5});
}
function render(updateScene=true){
 const a=view.model?.attempt,approved=a?.review?.decision==='approved',t=state.trial;
 $('assignment').textContent=examMode?(a?.assignment.prompt||'Waiting for titration assignment.'):'Determine the concentration of '+state.sampleLabel+' using a '+state.acidVolumeMl+' mL virtual sample.';
 $('guide').textContent=allowed()?advancedTitrationGuide(state):'';
 $('held').textContent=t.held?'Holding: '+t.held:'Hands empty';
 $('reading').textContent='Burette reading: '+(t.filled?t.delivered.toFixed(1)+' mL':'not filled');
 $('ph').textContent=Number.isFinite(ph())?'Observed pH: '+ph().toFixed(2):'Observed pH: —';
 const assessment=examMode?a?.assessment:advancedTitrationAssessment(state);instructorPanel.update(assessment);$('score').textContent=assessment?'Score: '+assessment.score+'/100':'Examination assessment pending';
 const notes=$('notebook');notes.replaceChildren();if(!state.records.length)notes.textContent='No trials recorded.';
 for(const [i,r] of state.records.entries()){const p=document.createElement('p');p.textContent='Trial '+(i+1)+': '+r.initialMl.toFixed(1)+' → '+r.finalMl.toFixed(1)+' mL; titre '+r.titre.toFixed(2)+' mL'+(typeof r.accepted==='boolean'?(r.accepted?' · accepted':' · repeat required'):'');notes.append(p)}
 const analysis=allowed()||approved?advancedTitrationAnalysis(state):null;
 $('analysis').hidden=!analysis;$('analysis').textContent=analysis?(analysis.summary.concordant?'Concordant mean '+analysis.summary.mean.toFixed(2)+' mL; concentration '+analysis.concentration.toFixed(5)+' mol/L; illustrative standard uncertainty ±'+analysis.standardUncertainty.toFixed(5)+' mol/L.':'At least two concordant accepted titres are required.'):'';
 $('export').hidden=examMode;$('export').disabled=!state.records.length||examMode;
 document.querySelectorAll('[data-act]').forEach(b=>b.disabled=!canAct());renderChart();if(updateScene)sceneUpdate(state);
}
function action(kind){
 if(!canAct())return;
 let id=kind;if(kind==='observe')id+=':'+$('initial').valueAsNumber+':'+$('final').valueAsNumber+':'+$('eyeLevel').checked;
 if(kind==='calculate')id+=':'+$('calculation').valueAsNumber;if(kind==='notes')id+=':'+$('notes').value.trim();
 if(examMode){exam?.send(id);return}
 try{$('feedback').textContent=advancedTitrationAction(state,id);render()}catch(e){$('feedback').textContent=e.message}
}
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>action(b.dataset.act);
$('reset').onclick=()=>{if(examMode)return;state=newAdvancedTitration($('sample').value);for(const id of ['initial','final','calculation','notes'])$(id).value='';$('eyeLevel').checked=false;render()};
$('localMode').onchange=()=>{$('localGuideLabel').hidden=$('localMode').value!=='independent';render(false)};$('localGuide').onchange=()=>render(false);
$('export').onclick=()=>{if(examMode||!state.records.length)return;const url=URL.createObjectURL(new Blob([JSON.stringify({schema:1,simulationOnly:true,records:state.records,analysis:advancedTitrationAnalysis(state),assessment:advancedTitrationAssessment(state)},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='cnte-vsl-titration-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
if(examMode){$('localConfig').hidden=true;exam=attachImmersiveExam({laboratory:'advanced-titration',onState:next=>{state=next;render()},onView:next=>{view=next;render(false)},onMessage:message=>{$('feedback').textContent=message}})}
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
 bind(box(scene,.65,.45,.55,mat(0x49a58c),-2.85,.47,1.05),'safety','PPE station');
 const bench=bind(box(scene,.75,.08,.55,mat(0xc5d7dc),.2,.29,.75),'bench','Apparatus placement station');
 bind(box(scene,.65,.08,.55,mat(0x617b8c),-2.5,.29,.1),'store','Return to storage');
 const flask=group('flask','Virtual flask'),burette=group('burette','Virtual burette');
 const pts=[[0,.02],[.36,.02],[.37,.09],[.13,.57],[.13,.8],[.15,.82]].map(([r,y])=>new T.Vector2(r,y));
 mesh(flask,new T.LatheGeometry(pts,48),glass,0,0,0);
 const solution=mat(0x9ddce8,{transparent:true,opacity:.7}),liquid=mesh(flask,new T.CylinderGeometry(.31,.34,.18,32),solution,0,.12,0);
 mesh(burette,new T.CylinderGeometry(.09,.09,1.9,32,1,true),glass,0,1.05,0);
 const fluid=mesh(burette,new T.CylinderGeometry(.072,.072,1.8,32),mat(0x68b8d5,{transparent:true,opacity:.7}),0,1.05,0);
 const valve=bind(box(burette,.42,.10,.17,mat(0x0b8784),0,.18,.1),'deliver:.1','Burette stopcock (0.1 mL)');
 const marker=mesh(burette,new T.TorusGeometry(.075,.008,8,32),mat(0xe4a950),0,1.95,0);marker.rotation.x=Math.PI/2;
 for(let i=0;i<=10;i++)box(burette,i%2===0?.18:.10,.01,.012,mat(0xdceef5),.1,1.95-i*.18,.1);
 const objects={flask,burette};
 for(const [id,color,label] of [['sample',0x8cc5d6,'Virtual sample'],['reference',0x86a8df,'Reference solution'],['indicator',0xd6b388,'Virtual indicator']]){
 const o=group(id,label);mesh(o,new T.CylinderGeometry(.21,.21,.5,24),mat(color),0,.25,0);mesh(o,new T.CylinderGeometry(.11,.11,.12,24),mat(0x718da0),0,.56,0);objects[id]=o}
 bind(box(scene,.6,.08,.6,mat(0xd2ba8a),2.65,.29,.75),'record','Trial notebook');
 bind(box(scene,.55,.12,.5,mat(0x608b77),1.9,.33,.75),'inspect','Inspect scale station');
 box(scene,.15,2.4,.15,mat(0x718da0),.7,1.42,-.25);
 const homes={flask:[-1.85,.25,-.6],burette:[-1.05,.25,-.7],sample:[-.65,.25,.65],reference:[-.1,.25,.65],indicator:[.45,.25,-.65]},dock={flask:[1,.25,0],burette:[1,1.00,0]};
 const ray=new T.Raycaster(),pointer=new T.Vector2();
 function hit(e){const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);for(const h of ray.intersectObjects(clickable,true)){let o=h.object;while(o&&!o.userData.id)o=o.parent;if(o)return o}return null}
 const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;padding:7px;border-radius:5px';hint.textContent='Select an instrument or use accessible controls.';host.append(hint);
 renderer.domElement.addEventListener('pointermove',e=>{const o=hit(e);hint.textContent=o?o.userData.label:'Select an instrument or use accessible controls.'});
 renderer.domElement.addEventListener('click',e=>{const o=hit(e);if(o)action(o.userData.id)});
 const repaint=()=>renderer.render(scene,camera);box(scene,10,.10,7,mat(0x526a78),0,-.95,0);box(scene,10,3.5,.1,mat(0x29465a),0,.8,-3.45);for(const x of [-3,3])box(scene,.22,.9,2.3,mat(0x6d8594),x,-.4,0);
 const shelf=mat(0x617b8c);for(const y of [-.8,-.15,.5])box(scene,.9,.08,.85,shelf,-4.25,y,-2.65);for(const x of [-4.66,-3.84])box(scene,.06,1.55,.85,shelf,x,-.15,-2.65);
 const nav=createChemistryNavigation(T,scene,camera,host,renderer.domElement,{meniscusY:()=>1+1.95-state.trial.delivered/50*1.8,meniscusX:1,eyeLabel:'Eye-level burette'});
 const instructor=createDemonstrator(T,scene);instructor.root.position.set(0,-.9,-2);let frame=0,previous=0;
 function tick(ms){const dt=Math.min(.05,Math.max(0,(ms-previous)/1000));previous=ms;instructor.root.visible=allowed();if(instructor.root.visible)instructor.pose(ms/1000);nav.tick(ms,dt);if(renderPolicy.allowFrame(ms))repaint();frame=requestAnimationFrame(tick)}
 frame=requestAnimationFrame(tick);window.addEventListener('pagehide',()=>cancelAnimationFrame(frame),{once:true});
 function resize(){const w=host.clientWidth,h=host.clientHeight;renderPolicy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();repaint()}new ResizeObserver(resize).observe(host);
 sceneUpdate=s=>{const t=s.trial;for(const [id,o] of Object.entries(objects)){const pos=t[id]==='held'?[0,.4,1.0]:t[id]==='bench'?dock[id]:homes[id];o.position.set(...pos)}liquid.visible=!!t.sampleMl;solution.color.set(t.indicatorAdded&&ph()>8.2?0xe885b1:0x9ddce8);const remaining=t.filled?Math.max(0,1-t.delivered/50):0;fluid.visible=remaining>0;fluid.scale.y=Math.max(.001,remaining);fluid.position.y=.15+.9*remaining;marker.visible=remaining>0;marker.position.y=.15+1.8*remaining;valve.visible=t.burette==='bench';nav.setHolding(!!t.held);repaint()};
 resize();sceneUpdate(state);
}
buildScene().catch(()=>{$('scene').textContent='3D preview unavailable; accessible titration controls remain available.'});
