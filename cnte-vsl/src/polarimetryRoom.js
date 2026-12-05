import {newPolarRoom,polarAction,polarAnalysis,polarAssessment,polarGuide} from './polarimetryPractical.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
import {attachProfCepres} from './profCepres.js';
import {bindRoomDrag,createApparatusPreview} from './directManipulation.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
const $=id=>document.getElementById(id),examMode=new URLSearchParams(location.search).get('exam')==='1';
let state=newPolarRoom(),exam=null,view={model:null,canAct:false,guidance:false},sceneUpdate=()=>{};
function drawGraph(s){const plot=$('graph'),ns='http://www.w3.org/2000/svg';plot.replaceChildren();const add=(tag,attrs,text)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(text)el.textContent=text;plot.append(el);return el};for(const [i,[label,v]] of [['Blank',s.blank],['Reference',s.reference],['Trial 1',s.readings[0]],['Trial 2',s.readings[1]]].entries()){const y=20+i*40;add('text',{x:8,y:y+15,'font-size':11},label);if(v!=null){add('rect',{x:78,y,width:v*10,height:20,fill:'#277ba4'});add('text',{x:82+v*10,y:y+15,'font-size':11},v+'°')}}}
const allowed=()=>examMode?view.guidance:$('localMode').value==='guided'||$('localGuide').checked;
const canAct=()=>!examMode||view.canAct;
const instructor=attachProfCepres({laboratory:'polarimetry',guide:$('guide'),isAllowed:allowed});
function render(update=true){
 const a=view.model?.attempt,approved=a?.review?.decision==='approved',r=state.records[0],result=examMode?a?.assessment:polarAssessment(state);
 $('assignment').textContent=examMode?a?.assignment?.prompt||'Waiting for virtual sample assignment.':'Estimate concentration of '+state.sampleLabel+'.';
 $('guide').textContent=allowed()?polarGuide(state):'';
 $('calibration').textContent='Blank: '+(state.blank??'pending')+'° | Reference: '+(state.reference??'pending')+'°';$('comparison').textContent='Analyzer '+state.angle.toFixed(1)+'° | Relative intensity '+(state.intensity?.toFixed(4)??'--');$('selectedWave').textContent='Tube: '+(state.tube??'none');drawGraph(state);
 $('readings').textContent=state.readings.length?state.readings.map((v,i)=>'Trial '+(i+1)+': '+v.toFixed(1)+'°').join(' | '):'No readings.';
 $('notebook').textContent=r?JSON.stringify(r,null,2):'No observations.';
 $('score').textContent=result?'Score: '+result.score+'/100':'Examination assessment pending';instructor.update(result);
 const analysis=(allowed()||approved)&&r?polarAnalysis(state):null;
 $('analysis').hidden=!analysis;$('analysis').textContent=analysis?'Mean angle '+analysis.mean+'°; concentration '+analysis.concentration.toFixed(2)+' teaching units; repeatability half-range '+analysis.halfRange+' units. Not a certified measurement.':'';
 $('export').hidden=examMode;$('export').disabled=examMode||!r;
 document.querySelectorAll('[data-act],#concentration,#angle').forEach(b=>b.disabled=!canAct()||!!r);
 if(update)sceneUpdate(state);
}
function act(kind){if(!canAct()||state.records.length)return;const id=kind==='calculate'?'calculate:'+$('concentration').valueAsNumber:kind==='angle'?'angle:'+$('angle').valueAsNumber:kind==='fine-up'?'angle:'+Math.min(30,Math.round((state.angle+.1)*10)/10):kind==='fine-down'?'angle:'+Math.max(0,Math.round((state.angle-.1)*10)/10):kind;if(examMode){exam?.send(id);return}try{$('feedback').textContent=polarAction(state,id);render()}catch(err){$('feedback').textContent=err.message}}
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>act(b.dataset.act);
$('reset').onclick=()=>{if(examMode)return;state=newPolarRoom($('sample').value);$('concentration').value='';$('angle').value=0;render()};
$('localMode').onchange=()=>{$('localGuideLabel').hidden=$('localMode').value!=='independent';render(false)};$('localGuide').onchange=()=>render(false);
$('export').onclick=()=>{if(examMode||!state.records.length)return;const u=URL.createObjectURL(new Blob([JSON.stringify({schema:1,simulationOnly:true,records:state.records,analysis:polarAnalysis(state),assessment:polarAssessment(state)},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='cnte-vsl-polarimetry-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
if(examMode){$('localConfig').hidden=true;exam=attachImmersiveExam({laboratory:'polarimetry',onState:next=>{state=next;render()},onView:next=>{view=next;render(false)},onMessage:m=>$('feedback').textContent=m})}render();
async function scene(){
 const T=await import('../node_modules/three/build/three.module.js'),host=$('scene'),world=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,100);world.background=new T.Color('#102c40');camera.position.set(4.7,3.9,6.5);camera.lookAt(0,.65,0);
 const renderer=new T.WebGLRenderer({antialias:true}),policy=createRoomRenderPolicy(host);host.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','3D virtual polarimeter and reference tubes');
 world.add(new T.HemisphereLight(0xffffff,0x586778,2.4));const light=new T.DirectionalLight(0xffffff,2.4);light.position.set(3,6,4);world.add(light);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.45,...extra}),steel=mat('#798e9f',{metalness:.4}),dark=mat('#263b45'),blue=mat('#377ea6'),glass=mat('#a8dfed',{transparent:true,opacity:.5});
 const mesh=(g,m,x,y,z,p=world)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o},box=(w,h,d,m,x,y,z,p=world)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p),cyl=(r,h,m,x,y,z,p=world)=>mesh(new T.CylinderGeometry(r,r,h,32),m,x,y,z,p);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas),screen=new T.MeshBasicMaterial({map:texture});
 function label(t,x,y,z,w=.8,h=.22){const c=document.createElement('canvas');c.width=512;c.height=128;const c2=c.getContext('2d');c2.fillStyle='#143446';c2.fillRect(0,0,512,128);c2.fillStyle='#fff';c2.font='bold 36px system-ui';c2.textAlign='center';c2.fillText(t,256,80);return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}),x,y,z)}
 box(6.8,.22,3.4,steel,0,.1,0);box(10,.1,7,mat('#526a78'),0,-.85,0);box(10,3.5,.1,mat('#29465a'),0,.8,-3.45);for(const x of [-3,3])box(.25,.85,2.5,steel,x,-.38,0);
 const clickable=[],bind=(o,id,name)=>{o.userData.action=id;o.userData.label=name;clickable.push(o);return o};
 const prep=bind(box(.6,.25,.56,mat('#4ba789'),-2.75,.34,1.05),'ppe','Preparation station');label('PREP',-2.75,.58,1.38,.65,.2);
 const bottle=(x,color,id,name,z=-.65)=>{const body=bind(box(.38,.65,.38,mat(color,{transparent:true,opacity:.77}),x,.55,z),id,name);box(.4,.08,.4,dark,x,.92,z);label(name,x,.6,z+.21,.62,.20);return body};
 const blank=bottle(-2.2,'#a0cce2','blank','BLANK'),reference=bottle(-1.55,'#dfbc66','reference','10 UNIT'),sample=bottle(-.9,'#66b6ac','load','SAMPLE');
 box(2.9,.32,1.2,steel,.80,.44,0);const chamber=box(1.2,.46,.52,glass,.30,.83,0);const cover=box(1.25,.08,.55,blue,.30,1.12,0);const tube=box(1.05,.22,.24,mat('#7de4de',{transparent:true,opacity:.7}),.30,.83,.05);
 const lamp=cyl(.34,.3,blue,-.55,.82,0);lamp.rotation.z=Math.PI/2;const analyzer=cyl(.39,.22,dark,1.18,.82,0);analyzer.rotation.z=Math.PI/2;const dial=bind(box(.06,.65,.07,mat('#e9bf68'),1.34,.82,0),'fine-up','Rotate analyzer +0.1 degree');
 const beam=box(1.65,.07,.07,new T.MeshBasicMaterial({color:'#f3d56a',transparent:true,opacity:.5}),.30,.83,.02);const display=mesh(new T.PlaneGeometry(1.35,.40),screen,1.12,.45,.61);bind(display,'measure','Capture rotation');const clean=bind(box(.45,.12,.4,mat('#e8c56d'),2.03,.67,.25),'clean','Clear virtual tube');label('CLEAR',2.03,.83,.48,.5,.16);
 const notebook=bind(box(.65,.09,.8,mat('#c6a66c'),2.65,.27,.55),'record','Notebook');label('NOTEBOOK',2.65,.48,.97,.75,.2);
 const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-.8),point=new T.Vector3(),preview=createApparatusPreview(T,world);
 function aim(e){const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(pointer,camera)}
 function hit(e,list){aim(e);return ray.intersectObjects([...list].filter(o=>o.visible),false)[0]?.object}
 const sources=new Map([[blank,'blank'],[reference,'reference'],[sample,'load']]),repaint=()=>renderer.render(world,camera);
 renderer.domElement.style.touchAction='none';renderer.domElement.tabIndex=0;
 const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;color:white;padding:7px;border-radius:5px';hint.textContent='Drag a virtual reference to the chamber or select a control.';host.append(hint);
 const drag=bindRoomDrag(renderer.domElement,{sourceAt:e=>canAct()?hit(e,sources.keys()):null,targetAt:e=>hit(e,[chamber,cover])?'chamber':null,onStart:o=>preview.begin(o),onMove:(o,e)=>{const valid=!!hit(e,[chamber,cover]);aim(e);preview.move(ray.ray.intersectPlane(plane,point)?point:null,allowed()?valid:null);hint.textContent=allowed()?'Move the virtual bottle to the optical station.':'Move virtual apparatus';repaint()},onDrop:(o,to)=>{preview.clear();if(to==='chamber')act(sources.get(o));repaint()},onCancel:()=>{preview.clear();repaint()}});
 renderer.domElement.addEventListener('mousemove',e=>{if(!drag.dragging)hint.textContent=hit(e,clickable)?.userData.label||'Select a virtual instrument.'});
 renderer.domElement.addEventListener('click',e=>{const o=hit(e,clickable);if(o)act(o.userData.action)});
 sceneUpdate=s=>{tube.visible=!!s.tube;cover.position.y=s.tube?1.24:1.12;dial.rotation.x=s.angle*Math.PI/180;beam.visible=!!s.tube;beam.material.opacity=s.intensity===null?0:Math.min(.95,.12+s.intensity/10);ctx.fillStyle='#122a31';ctx.fillRect(0,0,512,160);ctx.fillStyle='#aaffe1';ctx.font='bold 36px monospace';ctx.textAlign='center';ctx.fillText('ANGLE '+s.angle.toFixed(1),256,60);ctx.fillText('I '+(s.intensity?.toFixed(4)??'--'),256,121);texture.needsUpdate=true;repaint()};
 function resize(){const w=host.clientWidth,h=host.clientHeight;policy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();repaint()}new ResizeObserver(resize).observe(host);resize();sceneUpdate(state);
}
scene().catch(()=>{$('scene').textContent='3D preview unavailable. Accessible controls remain available.'});