import {newPendulumRoom,pendulumAction,pendulumAnalysis,pendulumAssessment,pendulumGuide} from './pendulumPractical.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
import {attachProfCepres} from './profCepres.js';
import {bindRoomDrag,createApparatusPreview} from './directManipulation.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
const $=id=>document.getElementById(id),examMode=new URLSearchParams(location.search).get('exam')==='1';
let state=newPendulumRoom(),exam=null,view={model:null,canAct:false,guidance:false},sceneUpdate=()=>{};
function drawGraph(s){const plot=$('graph'),ns='http://www.w3.org/2000/svg';plot.replaceChildren();const add=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;plot.append(e);return e};const X=v=>45+250*v,Y=v=>170-v*35;add('path',{d:'M45 12V170H315',stroke:'#53687a',fill:'none'});for(const v of [0,.25,.5,.75,1])add('text',{x:X(v),y:185,'text-anchor':'middle','font-size':10},v);for(const v of [0,1,2,3,4])add('text',{x:38,y:Y(v)+4,'text-anchor':'end','font-size':10},v);add('text',{x:48,y:12,'font-size':11},'Period squared (s²)');add('text',{x:155,y:201,'font-size':11},'Length (m)');for(const r of s.readings)add('circle',{cx:X(r.length),cy:Y(r.periodSquared),r:5,fill:'#168066'});if(s.readings.length===3){const m=s.readings.reduce((n,r)=>n+r.length*r.periodSquared,0)/s.readings.reduce((n,r)=>n+r.length**2,0);add('line',{x1:X(0),y1:Y(0),x2:X(1),y2:Y(m),stroke:'#168066','stroke-width':2})}}
const allowed=()=>examMode?view.guidance:$('localMode').value==='guided'||$('localGuide').checked;
const canAct=()=>!examMode||view.canAct;
const instructor=attachProfCepres({laboratory:'pendulum',guide:$('guide'),isAllowed:allowed});
function render(update=true){
 const a=view.model?.attempt,approved=a?.review?.decision==='approved',r=state.records[0],result=examMode?a?.assessment:pendulumAssessment(state);
 $('assignment').textContent=examMode?a?.assignment?.prompt||'Waiting for virtual assignment.':'Compare the virtual pendulum at '+state.lengths.join(', ')+' m.';
 $('guide').textContent=allowed()?pendulumGuide(state):'';
 $('calibration').textContent='Length: '+(state.length??'pending')+' m | Assigned lengths: '+state.lengths.join(', ')+' m';$('comparison').textContent=state.run?'Virtual timer: '+state.run.time.toFixed(2)+' s for ten oscillations':'Timer ready';$('selectedWave').textContent=state.mounted?'Pendulum mounted':'Pendulum not mounted';drawGraph(state);
 $('readings').textContent=state.readings.length?state.readings.map((v,i)=>'Trial '+(i+1)+': '+v.length+' m, '+v.time.toFixed(2)+' s; T²='+v.periodSquared.toFixed(4)+' s²').join(' | '):'No observations.';
 $('notebook').textContent=r?JSON.stringify(r,null,2):'No observations.';
 $('score').textContent=result?'Score: '+result.score+'/100':'Examination assessment pending';instructor.update(result);
 const analysis=(allowed()||approved)&&r?pendulumAnalysis(state):null;
 $('analysis').hidden=!analysis;$('analysis').textContent=analysis?'Fitted slope '+analysis.slope.toFixed(4)+' s²/m; estimated gravity '+analysis.gravity.toFixed(3)+' m/s²; half-range of individual estimates '+analysis.halfRange.toFixed(3)+' m/s² (not a full uncertainty budget).':'';
 $('export').hidden=examMode;$('export').disabled=examMode||!r;
 document.querySelectorAll('[data-act],#concentration').forEach(b=>b.disabled=!canAct()||!!r);
 if(update)sceneUpdate(state);
}
function act(kind){if(!canAct()||state.records.length)return;const id=kind==='calculate'?'calculate:'+$('concentration').valueAsNumber:kind;if(examMode){exam?.send(id);return}try{$('feedback').textContent=pendulumAction(state,id);render()}catch(err){$('feedback').textContent=err.message}}
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>act(b.dataset.act);
$('reset').onclick=()=>{if(examMode)return;state=newPendulumRoom($('sample').value);$('concentration').value='';render()};
$('localMode').onchange=()=>{$('localGuideLabel').hidden=$('localMode').value!=='independent';render(false)};$('localGuide').onchange=()=>render(false);
$('export').onclick=()=>{if(examMode||!state.records.length)return;const u=URL.createObjectURL(new Blob([JSON.stringify({schema:1,simulationOnly:true,records:state.records,analysis:pendulumAnalysis(state),assessment:pendulumAssessment(state)},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='cnte-vsl-pendulum-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
if(examMode){$('localConfig').hidden=true;exam=attachImmersiveExam({laboratory:'pendulum',classroomLab:'physics',onState:next=>{state=next;render()},onView:next=>{view=next;render(false)},onMessage:m=>$('feedback').textContent=m})}render();
async function scene(){
 const T=await import('../node_modules/three/build/three.module.js'),host=$('scene'),world=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,100);world.background=new T.Color('#102c40');camera.position.set(4.7,3.9,6.5);camera.lookAt(0,.65,0);
 const renderer=new T.WebGLRenderer({antialias:true}),policy=createRoomRenderPolicy(host);host.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','3D virtual pendulum stand');
 world.add(new T.HemisphereLight(0xffffff,0x586778,2.4));const light=new T.DirectionalLight(0xffffff,2.4);light.position.set(3,6,4);world.add(light);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.45,...extra}),steel=mat('#798e9f',{metalness:.4}),dark=mat('#263b45'),blue=mat('#377ea6'),glass=mat('#a8dfed',{transparent:true,opacity:.5});
 const mesh=(g,m,x,y,z,p=world)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o},box=(w,h,d,m,x,y,z,p=world)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p),cyl=(r,h,m,x,y,z,p=world)=>mesh(new T.CylinderGeometry(r,r,h,32),m,x,y,z,p);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas),screen=new T.MeshBasicMaterial({map:texture});
 function label(t,x,y,z,w=.8,h=.22){const c=document.createElement('canvas');c.width=512;c.height=128;const c2=c.getContext('2d');c2.fillStyle='#143446';c2.fillRect(0,0,512,128);c2.fillStyle='#fff';c2.font='bold 36px system-ui';c2.textAlign='center';c2.fillText(t,256,80);return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}),x,y,z)}
 box(6.8,.22,3.4,steel,0,.1,0);box(10,.1,7,mat('#526a78'),0,-.85,0);box(10,3.5,.1,mat('#29465a'),0,.8,-3.45);for(const x of [-3,3])box(.25,.85,2.5,steel,x,-.38,0);
 const clickable=[],bind=(o,id,name)=>{o.userData.action=id;o.userData.label=name;clickable.push(o);return o};
 const prep=bind(box(.6,.25,.56,mat('#4ba789'),-2.75,.34,1.05),'ppe','Preparation station');label('PREP',-2.75,.58,1.38,.65,.2);
 const bottle=(x,color,id,name,z=-.65)=>{const body=bind(box(.38,.65,.38,mat(color,{transparent:true,opacity:.77}),x,.55,z),id,name);box(.4,.08,.4,dark,x,.92,z);label(name,x,.6,z+.21,.62,.20);return body};
 const source=bind(cyl(.20,.28,mat('#dfb16a'),-2.2,.50,-.65),'mount','VIRTUAL BOB');label('BOB',-2.2,.82,-.39,.6,.18);
 const chamber=box(.70,.10,.74,blue,0,.42,0),cover=box(.75,.06,.76,glass,0,.51,0);
 box(.20,2.6,.20,steel,-.75,1.55,0);box(1.1,.18,.22,steel,-.34,2.82,0);box(1.7,.14,1.2,dark,-.35,.36,0);
 const pendulum=new T.Group();world.add(pendulum);pendulum.position.set(.1,2.68,0);const cord=cyl(.02,1,steel,0,-.5,0,pendulum),bob=mesh(new T.SphereGeometry(.18,24,16),mat('#dfb16a'),0,-1,0,pendulum);
 const ruler=box(.14,2.0,.06,mat('#e9d6a6'),.8,1.5,-.22);for(let i=0;i<=10;i++)box(.12,.018,.065,dark,.8,2.5-i*.18,-.18);
 const release=bind(box(.56,.22,.5,mat('#4ba789'),1.9,.36,.48),'release','Release virtual pendulum');label('RELEASE',1.9,.59,.75,.8,.19);
 const capture=bind(box(.56,.22,.5,mat('#76c6a7'),1.05,.36,.48),'measure','Capture virtual timing');label('TIME',1.05,.59,.75,.8,.19);
 const notebook=bind(box(.65,.09,.8,mat('#c6a66c'),2.65,.27,.55),'record','Notebook');label('NOTEBOOK',2.65,.48,.97,.75,.2);
 const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-.8),point=new T.Vector3(),preview=createApparatusPreview(T,world);
 function aim(e){const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(pointer,camera)}
 function hit(e,list){aim(e);return ray.intersectObjects([...list].filter(o=>o.visible),false)[0]?.object}
 const sources=new Map([[source,'mount']]),repaint=()=>renderer.render(world,camera);
 renderer.domElement.style.touchAction='none';renderer.domElement.tabIndex=0;
 const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;color:white;padding:7px;border-radius:5px';hint.textContent='Drag a virtual reference to the chamber or select a control.';host.append(hint);
 const drag=bindRoomDrag(renderer.domElement,{sourceAt:e=>canAct()?hit(e,sources.keys()):null,targetAt:e=>hit(e,[chamber,cover])?'chamber':null,onStart:o=>preview.begin(o),onMove:(o,e)=>{const valid=!!hit(e,[chamber,cover]);aim(e);preview.move(ray.ray.intersectPlane(plane,point)?point:null,allowed()?valid:null);hint.textContent=allowed()?'Move the virtual bottle to the pendulum stand.':'Move virtual apparatus';repaint()},onDrop:(o,to)=>{preview.clear();if(to==='chamber')act(sources.get(o));repaint()},onCancel:()=>{preview.clear();repaint()}});
 renderer.domElement.addEventListener('mousemove',e=>{if(!drag.dragging)hint.textContent=hit(e,clickable)?.userData.label||'Select a virtual instrument.'});
 renderer.domElement.addEventListener('click',e=>{const o=hit(e,clickable);if(o)act(o.userData.action)});
 let frame=0,lastRun=null;sceneUpdate=s=>{pendulum.visible=s.mounted;cover.visible=!s.mounted;const length=s.length??s.readings.at(-1)?.length??.5,visualLength=length*1.8;cord.scale.y=visualLength;cord.position.y=-visualLength/2;bob.position.y=-visualLength;const run=s.run;if(run&&run.length!==lastRun){lastRun=run.length;cancelAnimationFrame(frame);const start=performance.now(),duration=4500;const move=now=>{const f=Math.min(1,(now-start)/duration);pendulum.rotation.z=.14*Math.cos(20*Math.PI*f);repaint();if(f<1)frame=requestAnimationFrame(move)};frame=requestAnimationFrame(move)}else if(!run){lastRun=null;cancelAnimationFrame(frame);pendulum.rotation.z=0}repaint()};
 function resize(){const w=host.clientWidth,h=host.clientHeight;policy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();repaint()}new ResizeObserver(resize).observe(host);resize();sceneUpdate(state);
}
scene().catch(()=>{$('scene').textContent='3D preview unavailable. Accessible controls remain available.'});