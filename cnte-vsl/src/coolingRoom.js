import {newCoolingRoom,coolingAction,coolingAnalysis,coolingAssessment,coolingGuide} from './coolingPractical.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
import {attachProfCepres} from './profCepres.js';
import {bindRoomDrag,createApparatusPreview} from './directManipulation.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
const $=id=>document.getElementById(id),examMode=new URLSearchParams(location.search).get('exam')==='1';
let state=newCoolingRoom(),exam=null,view={model:null,canAct:false,guidance:false},sceneUpdate=()=>{};
function drawGraph(s){for(const id of ['graph','rodGraph']){const plot=$(id),ns='http://www.w3.org/2000/svg';plot.replaceChildren();const add=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;plot.append(e);return e};const rod=id==='rodGraph',X=v=>45+250*(rod?(v-20)/20:v/10),Y=v=>170-135*(rod?v/.6:(v-20)/35);add('path',{d:'M45 20V170H315',stroke:'#53687a',fill:'none'});for(const v of (rod?[20,25,30,35,40]:[0,2,4,6,8,10]))add('text',{x:X(v),y:185,'text-anchor':'middle','font-size':10},v);for(const v of (rod?[0,.2,.4,.6]:[20,30,40,50]))add('text',{x:38,y:Y(v)+4,'text-anchor':'end','font-size':10},v);add('text',{x:48,y:12,'font-size':11},rod?'Extension (mm)':'Temperature (°C)');add('text',{x:145,y:201,'font-size':11},rod?'Rod temperature (°C)':'Time (min)');if(rod){const pts=s.expansion.map(r=>[X(r.temperature),Y((r.length-1)*1000)]);if(pts.length>1)add('polyline',{points:pts.map(p=>p.join(',')).join(' '),stroke:'#168066','stroke-width':2,fill:'none'});for(const [x,y] of pts)add('circle',{cx:x,cy:y,r:5,fill:'#168066'})}else{for(const r of [...s.readings,...(s.run?[s.run]:[])]){const color=r.mode==='bare'?'#277ba4':'#b56d35';add('polyline',{points:r.points.map(p=>X(p.time)+','+Y(p.temperature)).join(' '),stroke:color,'stroke-width':2,fill:'none'});for(const p of r.points)add('circle',{cx:X(p.time),cy:Y(p.temperature),r:3,fill:color})}}}}
const allowed=()=>examMode?view.guidance:$('localMode').value==='guided'||$('localGuide').checked;
const canAct=()=>!examMode||view.canAct;
const instructor=attachProfCepres({laboratory:'cooling',guide:$('guide'),isAllowed:allowed});
function render(update=true){
 const a=view.model?.attempt,approved=a?.review?.decision==='approved',r=state.records[0],result=examMode?a?.assessment:coolingAssessment(state);
 $('assignment').textContent=examMode?a?.assignment?.prompt||'Waiting for virtual assignment.':'Compare two cooling curves and three synthetic rod temperatures.';
 $('guide').textContent=allowed()?coolingGuide(state):'';
 $('calibration').textContent='Starting temperature '+state.start+' °C | Room '+state.ambient+' °C';$('comparison').textContent=state.run?'Final temperature '+state.run.points.at(-1).temperature.toFixed(2)+' °C':'Select next vessel or rod temperature';$('selectedWave').textContent=state.mode??(state.mounted?'Sensor mounted':'Sensor not mounted');drawGraph(state);
 $('readings').textContent='Cooling: '+(state.readings.map(v=>v.mode+': '+v.points.at(-1).temperature.toFixed(2)+' °C').join(' | ')||'pending')+'; Rod: '+(state.expansion.map(v=>v.temperature+' °C: '+v.length.toFixed(6)+' m').join(' | ')||'pending');$('rodStatus').textContent='Rod temperature: '+(state.temperature??'pending')+' °C';
 $('notebook').textContent=r?JSON.stringify(r,null,2):'No observations.';
 $('score').textContent=result?'Score: '+result.score+'/100':'Examination assessment pending';instructor.update(result);
 const analysis=(allowed()||approved)&&r?coolingAnalysis(state):null;
 $('analysis').hidden=!analysis;$('analysis').textContent=analysis?'Final cooling difference '+analysis.difference.toFixed(3)+' °C; linear expansion coefficient '+analysis.coefficient.toFixed(3)+' × 10⁻⁶ /°C. Synthetic observations only.':'';
 $('export').hidden=examMode;$('export').disabled=examMode||!r;
 document.querySelectorAll('[data-act],#concentration,#magnification').forEach(b=>b.disabled=!canAct()||!!r);
 if(update)sceneUpdate(state);
}
function act(kind){if(!canAct()||state.records.length)return;const id=kind==='calculate'?'calculate:'+$('concentration').valueAsNumber+':'+$('magnification').valueAsNumber:kind;if(examMode){exam?.send(id);return}try{$('feedback').textContent=coolingAction(state,id);render()}catch(err){$('feedback').textContent=err.message}}
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>act(b.dataset.act);
$('reset').onclick=()=>{if(examMode)return;state=newCoolingRoom($('sample').value);$('concentration').value='';$('magnification').value='';render()};
$('localMode').onchange=()=>{$('localGuideLabel').hidden=$('localMode').value!=='independent';render(false)};$('localGuide').onchange=()=>render(false);
$('export').onclick=()=>{if(examMode||!state.records.length)return;const u=URL.createObjectURL(new Blob([JSON.stringify({schema:1,simulationOnly:true,records:state.records,analysis:coolingAnalysis(state),assessment:coolingAssessment(state)},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='cnte-vsl-cooling-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
if(examMode){$('localConfig').hidden=true;exam=attachImmersiveExam({laboratory:'cooling',classroomLab:'physics',onState:next=>{state=next;render()},onView:next=>{view=next;render(false)},onMessage:m=>$('feedback').textContent=m})}render();
async function scene(){
 const T=await import('../node_modules/three/build/three.module.js'),host=$('scene'),world=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,100);world.background=new T.Color('#102c40');camera.position.set(4.7,3.9,6.5);camera.lookAt(0,.65,0);
 const renderer=new T.WebGLRenderer({antialias:true}),policy=createRoomRenderPolicy(host);host.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','3D virtual cooling vessels and rod');
 world.add(new T.HemisphereLight(0xffffff,0x586778,2.4));const light=new T.DirectionalLight(0xffffff,2.4);light.position.set(3,6,4);world.add(light);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.45,...extra}),steel=mat('#798e9f',{metalness:.4}),dark=mat('#263b45'),blue=mat('#377ea6'),glass=mat('#a8dfed',{transparent:true,opacity:.5});
 const mesh=(g,m,x,y,z,p=world)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o},box=(w,h,d,m,x,y,z,p=world)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p),cyl=(r,h,m,x,y,z,p=world)=>mesh(new T.CylinderGeometry(r,r,h,32),m,x,y,z,p);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas),screen=new T.MeshBasicMaterial({map:texture});
 function label(t,x,y,z,w=.8,h=.22){const c=document.createElement('canvas');c.width=512;c.height=128;const c2=c.getContext('2d');c2.fillStyle='#143446';c2.fillRect(0,0,512,128);c2.fillStyle='#fff';c2.font='bold 36px system-ui';c2.textAlign='center';c2.fillText(t,256,80);return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}),x,y,z)}
 box(6.8,.22,3.4,steel,0,.1,0);box(10,.1,7,mat('#526a78'),0,-.85,0);box(10,3.5,.1,mat('#29465a'),0,.8,-3.45);for(const x of [-3,3])box(.25,.85,2.5,steel,x,-.38,0);
 const clickable=[],bind=(o,id,name)=>{o.userData.action=id;o.userData.label=name;clickable.push(o);return o};
 const prep=bind(box(.6,.25,.56,mat('#4ba789'),-2.75,.34,1.05),'ppe','Preparation station');label('PREP',-2.75,.58,1.38,.65,.2);
 const bottle=(x,color,id,name,z=-.65)=>{const body=bind(box(.38,.65,.38,mat(color,{transparent:true,opacity:.77}),x,.55,z),id,name);box(.4,.08,.4,dark,x,.92,z);label(name,x,.6,z+.21,.62,.20);return body};
 const source=bind(cyl(.07,.7,mat('#d2a66a'),-2.2,.50,-.65),'mount','VIRTUAL SENSOR');label('SENSOR',-2.2,.96,-.39,.8,.18);
 const chamber=box(.70,.10,.74,blue,-1.35,.48,0),cover=box(.75,.06,.76,glass,-1.35,.57,0);
 const bare=cyl(.43,.95,steel,-.65,.9,0),insulated=cyl(.50,.95,mat('#ddb779'),.65,.9,0);const waterA=cyl(.37,.05,mat('#68c5dc'),-.65,1.4,0),waterB=cyl(.37,.05,mat('#68c5dc'),.65,1.4,0);
 const sensor=cyl(.04,.70,mat('#c2d6df'),-.65,1.65,0),tip=cyl(.09,.10,mat('#d99862'),-.65,1.28,0);const rod=box(1.3,.13,.13,mat('#c5936b'),1.1,.47,-.65),fixed=box(.22,.32,.46,steel,.35,.52,-.65);
 const release=bind(box(.55,.22,.5,mat('#4ba789'),1.9,.36,.48),'release','Observe virtual cooling');label('COOL',1.9,.59,.75,.7,.19);const capture=bind(box(.56,.22,.5,mat('#76c6a7'),1.05,.36,.48),'measure','Capture cooling curve');label('READ',1.05,.59,.75,.7,.19);
 const notebook=bind(box(.65,.09,.8,mat('#c6a66c'),2.65,.27,.55),'record','Notebook');label('NOTEBOOK',2.65,.48,.97,.75,.2);
 const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-.8),point=new T.Vector3(),preview=createApparatusPreview(T,world);
 function aim(e){const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(pointer,camera)}
 function hit(e,list){aim(e);return ray.intersectObjects([...list].filter(o=>o.visible),false)[0]?.object}
 const sources=new Map([[source,'mount']]),repaint=()=>renderer.render(world,camera);
 renderer.domElement.style.touchAction='none';renderer.domElement.tabIndex=0;
 const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;color:white;padding:7px;border-radius:5px';hint.textContent='Drag a virtual reference to the chamber or select a control.';host.append(hint);
 const drag=bindRoomDrag(renderer.domElement,{sourceAt:e=>canAct()?hit(e,sources.keys()):null,targetAt:e=>hit(e,[chamber,cover])?'chamber':null,onStart:o=>preview.begin(o),onMove:(o,e)=>{const valid=!!hit(e,[chamber,cover]);aim(e);preview.move(ray.ray.intersectPlane(plane,point)?point:null,allowed()?valid:null);hint.textContent=allowed()?'Move the virtual bottle to the cooling track.':'Move virtual apparatus';repaint()},onDrop:(o,to)=>{preview.clear();if(to==='chamber')act(sources.get(o));repaint()},onCancel:()=>{preview.clear();repaint()}});
 renderer.domElement.addEventListener('mousemove',e=>{if(!drag.dragging)hint.textContent=hit(e,clickable)?.userData.label||'Select a virtual instrument.'});
 renderer.domElement.addEventListener('click',e=>{const o=hit(e,clickable);if(o)act(o.userData.action)});
 sceneUpdate=s=>{cover.visible=!s.mounted;sensor.visible=s.mounted;tip.visible=s.mounted;sensor.position.x=s.mode==='insulated'?.65:-.65;tip.position.x=sensor.position.x;const value=s.run?.points.at(-1)?.temperature??s.start;tip.material.color.setHSL(.07+(s.start-value)*.008,.65,.52);const temp=s.temperature??s.expansion.at(-1)?.temperature??20;rod.scale.x=1+(temp-20)*.006;rod.position.x=.45+.65*rod.scale.x;repaint()};
 function resize(){const w=host.clientWidth,h=host.clientHeight;policy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();repaint()}new ResizeObserver(resize).observe(host);resize();sceneUpdate(state);
}
scene().catch(()=>{$('scene').textContent='3D preview unavailable. Accessible controls remain available.'});