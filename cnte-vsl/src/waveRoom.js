import {newWaveRoom,waveAction,waveAnalysis,waveAssessment,waveGuide} from './wavePractical.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
import {attachProfCepres} from './profCepres.js';
import {bindRoomDrag,createApparatusPreview} from './directManipulation.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
const $=id=>document.getElementById(id),examMode=new URLSearchParams(location.search).get('exam')==='1';
let state=newWaveRoom(),exam=null,view={model:null,canAct:false,guidance:false},sceneUpdate=()=>{};
function drawGraph(s){const plot=$('graph'),ns='http://www.w3.org/2000/svg';plot.replaceChildren();const add=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;plot.append(e);return e};const r=s.run??s.readings.at(-1),X=v=>30+v/1.2*280,Y=v=>100-v*900;add('path',{d:'M30 15V170 M30 100H310',stroke:'#53687a',fill:'none'});for(const v of [0,.3,.6,.9,1.2])add('text',{x:X(v),y:185,'text-anchor':'middle','font-size':10},v);add('text',{x:145,y:201,'font-size':11},'Position (m)');add('text',{x:32,y:12,'font-size':11},'Displacement (visual scale)');if(r){const mode=$('graphMode').value,phase=mode==='components'?Math.PI/4:0,functions=mode==='components'?[['#b56d35',x=>r.amplitude/2*Math.sin(x-phase)],['#277ba4',x=>r.amplitude/2*Math.sin(x+phase)],['#168066',x=>r.amplitude*Math.sin(x)*Math.cos(phase)]]:[['#168066',x=>r.amplitude*Math.sin(x)]];for(const [color,fn] of functions)add('polyline',{points:Array.from({length:121},(_,i)=>X(1.2*i/120)+','+Y(fn(i/120*r.harmonic*Math.PI))).join(' '),stroke:color,'stroke-width':2,fill:'none'});for(const x of r.nodes)add('circle',{cx:X(x),cy:100,r:4,fill:'#202f3b'})} $('graphLabel').textContent=r?'Harmonic '+r.harmonic+(modeLabel()):'Awaiting observation'}function modeLabel(){return $('graphMode').value==='components'?' | orange/blue component waves, green sum':' | green standing-wave profile'}
const allowed=()=>examMode?view.guidance:$('localMode').value==='guided'||$('localGuide').checked;
const canAct=()=>!examMode||view.canAct;
const instructor=attachProfCepres({laboratory:'wave',guide:$('guide'),isAllowed:allowed});
function render(update=true){
 const a=view.model?.attempt,approved=a?.review?.decision==='approved',r=state.records[0],result=examMode?a?.assessment:waveAssessment(state);
 $('assignment').textContent=examMode?a?.assignment?.prompt||'Waiting for virtual assignment.':'Tune the 1.2 m virtual medium at harmonics 1, 2 and 3.';
 $('guide').textContent=allowed()?waveGuide(state):'';
 $('calibration').textContent='Harmonic '+(state.harmonic??'pending')+' | Frequency '+(state.frequency??'pending')+' Hz | Amplitude '+state.amplitude+' m';$('comparison').textContent=state.run?'Adjacent node spacing '+state.run.nodeSpacing.toFixed(4)+' m':state.response===null?'Select harmonic and frequency':'Relative response '+(100*state.response).toFixed(1)+'%';$('selectedWave').textContent=state.mounted?'Generator mounted':'Generator not mounted';drawGraph(state);
 $('readings').textContent=state.readings.length?state.readings.map(v=>'H'+v.harmonic+': '+v.frequency+' Hz, nodes '+v.nodeSpacing+' m').join(' | '):'No observations.';
 $('notebook').textContent=r?JSON.stringify(r,null,2):'No observations.';
 $('score').textContent=result?'Score: '+result.score+'/100':'Examination assessment pending';instructor.update(result);
 const analysis=(allowed()||approved)&&r?waveAnalysis(state):null;
 $('analysis').hidden=!analysis;$('analysis').textContent=analysis?'Mean wave speed '+analysis.speed.toFixed(4)+' m/s; half-range '+analysis.halfRange.toFixed(4)+' m/s. Ideal virtual medium, not a real sound-speed measurement.':'';
 $('export').hidden=examMode;$('export').disabled=examMode||!r;
 document.querySelectorAll('[data-act],#concentration').forEach(b=>b.disabled=!canAct()||!!r);
 if(update)sceneUpdate(state);
}
function act(kind){if(!canAct()||state.records.length)return;const id=kind==='calculate'?'calculate:'+$('concentration').valueAsNumber:kind;if(examMode){exam?.send(id);return}try{$('feedback').textContent=waveAction(state,id);render()}catch(err){$('feedback').textContent=err.message}}
$('graphMode').onchange=()=>drawGraph(state);for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>act(b.dataset.act);
$('reset').onclick=()=>{if(examMode)return;state=newWaveRoom($('sample').value);$('concentration').value='';$('graphMode').value='profile';render()};
$('localMode').onchange=()=>{$('localGuideLabel').hidden=$('localMode').value!=='independent';render(false)};$('localGuide').onchange=()=>render(false);
$('export').onclick=()=>{if(examMode||!state.records.length)return;const u=URL.createObjectURL(new Blob([JSON.stringify({schema:1,simulationOnly:true,records:state.records,analysis:waveAnalysis(state),assessment:waveAssessment(state)},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='cnte-vsl-wave-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
if(examMode){$('localConfig').hidden=true;exam=attachImmersiveExam({laboratory:'wave',classroomLab:'physics',onState:next=>{state=next;render()},onView:next=>{view=next;render(false)},onMessage:m=>$('feedback').textContent=m})}render();
async function scene(){
 const T=await import('../node_modules/three/build/three.module.js'),host=$('scene'),world=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,100);world.background=new T.Color('#102c40');camera.position.set(4.7,3.9,6.5);camera.lookAt(0,.65,0);
 const renderer=new T.WebGLRenderer({antialias:true}),policy=createRoomRenderPolicy(host);host.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','3D virtual wave generator');
 world.add(new T.HemisphereLight(0xffffff,0x586778,2.4));const light=new T.DirectionalLight(0xffffff,2.4);light.position.set(3,6,4);world.add(light);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.45,...extra}),steel=mat('#798e9f',{metalness:.4}),dark=mat('#263b45'),blue=mat('#377ea6'),glass=mat('#a8dfed',{transparent:true,opacity:.5});
 const mesh=(g,m,x,y,z,p=world)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o},box=(w,h,d,m,x,y,z,p=world)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p),cyl=(r,h,m,x,y,z,p=world)=>mesh(new T.CylinderGeometry(r,r,h,32),m,x,y,z,p);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas),screen=new T.MeshBasicMaterial({map:texture});
 function label(t,x,y,z,w=.8,h=.22){const c=document.createElement('canvas');c.width=512;c.height=128;const c2=c.getContext('2d');c2.fillStyle='#143446';c2.fillRect(0,0,512,128);c2.fillStyle='#fff';c2.font='bold 36px system-ui';c2.textAlign='center';c2.fillText(t,256,80);return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}),x,y,z)}
 box(6.8,.22,3.4,steel,0,.1,0);box(10,.1,7,mat('#526a78'),0,-.85,0);box(10,3.5,.1,mat('#29465a'),0,.8,-3.45);for(const x of [-3,3])box(.25,.85,2.5,steel,x,-.38,0);
 const clickable=[],bind=(o,id,name)=>{o.userData.action=id;o.userData.label=name;clickable.push(o);return o};
 const prep=bind(box(.6,.25,.56,mat('#4ba789'),-2.75,.34,1.05),'ppe','Preparation station');label('PREP',-2.75,.58,1.38,.65,.2);
 const bottle=(x,color,id,name,z=-.65)=>{const body=bind(box(.38,.65,.38,mat(color,{transparent:true,opacity:.77}),x,.55,z),id,name);box(.4,.08,.4,dark,x,.92,z);label(name,x,.6,z+.21,.62,.20);return body};
 const source=bind(box(.58,.28,.40,mat('#dfb16a'),-2.2,.50,-.65),'mount','VIRTUAL GENERATOR');label('GENERATOR',-2.2,.82,-.39,.8,.18);
 const chamber=box(.70,.10,.74,blue,-1.35,.48,0),cover=box(.75,.06,.76,glass,-1.35,.57,0);
 box(.40,1.35,.45,steel,-1.35,.88,0);box(.40,1.35,.45,steel,1.35,.88,0);box(3.2,.14,.8,steel,0,.38,0);for(let i=0;i<=8;i++)box(.025,.03,.70,dark,-1.5+i*.375,.47,0);
 const positions=new Float32Array(121*3),geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3));const trace=new T.Line(geometry,new T.LineBasicMaterial({color:'#e8c76d'}));trace.frustumCulled=false;world.add(trace);
 const particles=Array.from({length:25},(_,i)=>mesh(new T.SphereGeometry(.035,10,8),mat('#80c7d5'),-1.35+2.7*i/24,1.45,0));
 const release=bind(box(.55,.22,.5,mat('#4ba789'),1.9,.36,.48),'release','Capture standing wave');label('PATTERN',1.9,.59,.75,.8,.19);const capture=bind(box(.55,.22,.5,mat('#76c6a7'),1.05,.36,.48),'measure','Record node spacing');label('READ',1.05,.59,.75,.65,.18);
 const notebook=bind(box(.65,.09,.8,mat('#c6a66c'),2.65,.27,.55),'record','Notebook');label('NOTEBOOK',2.65,.48,.97,.75,.2);
 const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-.8),point=new T.Vector3(),preview=createApparatusPreview(T,world);
 function aim(e){const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(pointer,camera)}
 function hit(e,list){aim(e);return ray.intersectObjects([...list].filter(o=>o.visible),false)[0]?.object}
 const sources=new Map([[source,'mount']]),repaint=()=>renderer.render(world,camera);
 renderer.domElement.style.touchAction='none';renderer.domElement.tabIndex=0;
 const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;color:white;padding:7px;border-radius:5px';hint.textContent='Drag a virtual reference to the chamber or select a control.';host.append(hint);
 const drag=bindRoomDrag(renderer.domElement,{sourceAt:e=>canAct()?hit(e,sources.keys()):null,targetAt:e=>hit(e,[chamber,cover])?'chamber':null,onStart:o=>preview.begin(o),onMove:(o,e)=>{const valid=!!hit(e,[chamber,cover]);aim(e);preview.move(ray.ray.intersectPlane(plane,point)?point:null,allowed()?valid:null);hint.textContent=allowed()?'Move the virtual bottle to the wave track.':'Move virtual apparatus';repaint()},onDrop:(o,to)=>{preview.clear();if(to==='chamber')act(sources.get(o));repaint()},onCancel:()=>{preview.clear();repaint()}});
 renderer.domElement.addEventListener('mousemove',e=>{if(!drag.dragging)hint.textContent=hit(e,clickable)?.userData.label||'Select a virtual instrument.'});
 renderer.domElement.addEventListener('click',e=>{const o=hit(e,clickable);if(o)act(o.userData.action)});
 let frame=0;sceneUpdate=s=>{cancelAnimationFrame(frame);cover.visible=!s.mounted;trace.visible=s.mounted;const n=s.harmonic??s.readings.at(-1)?.harmonic??1,amp=s.amplitude*7*(s.response??1),active=!!s.run||s.frequency!==null;const start=performance.now(),animate=now=>{const phase=active?(now-start)/1000*Math.PI*2*(s.frequency??1):0,longitudinal=$('visualMode').value==='longitudinal';trace.visible=s.mounted&&!longitudinal;for(let i=0;i<=120;i++){const f=i/120;positions[i*3]=-1.35+2.7*f;positions[i*3+1]=1.45+amp*Math.sin(n*Math.PI*f)*Math.cos(phase);positions[i*3+2]=0}geometry.attributes.position.needsUpdate=true;particles.forEach((o,i)=>{o.visible=s.mounted&&longitudinal;const f=i/24;o.position.x=-1.35+2.7*f+.12*Math.sin(n*Math.PI*f)*Math.cos(phase)});repaint();if(active&&now-start<4000)frame=requestAnimationFrame(animate)};frame=requestAnimationFrame(animate)};$('visualMode').onchange=()=>sceneUpdate(state);
 function resize(){const w=host.clientWidth,h=host.clientHeight;policy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();repaint()}new ResizeObserver(resize).observe(host);resize();sceneUpdate(state);
}
scene().catch(()=>{$('scene').textContent='3D preview unavailable. Accessible controls remain available.'});