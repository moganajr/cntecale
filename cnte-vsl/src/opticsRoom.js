import {newOpticsRoom,opticsAction,opticsAnalysis,opticsAssessment,opticsGuide} from './opticsPractical.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
import {attachProfCepres} from './profCepres.js';
import {bindRoomDrag,createApparatusPreview} from './directManipulation.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
const $=id=>document.getElementById(id),examMode=new URLSearchParams(location.search).get('exam')==='1';
let state=newOpticsRoom(),exam=null,view={model:null,canAct:false,guidance:false},sceneUpdate=()=>{};
function drawGraph(s){const plot=$('graph'),ns='http://www.w3.org/2000/svg';plot.replaceChildren();const add=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;plot.append(e);return e};const x=160,y=100,ox=x-(s.object??30)*2.5,sx=x+s.screen*2.5,H=Math.min(28,70/Math.max(1,...(s.rayEnds??[]).map(Math.abs)));add('line',{x1:10,y1:y,x2:320,y2:y,stroke:'#657a89','stroke-dasharray':'4 4'});add('line',{x1:x,y1:25,x2:x,y2:180,stroke:'#277ba4','stroke-width':4});add('text',{x:x,y:18,'text-anchor':'middle','font-size':11},s.kind==='mirror'?'Mirror (unfolded path)':'Lens');add('line',{x1:ox,y1:y,x2:ox,y2:y-H,stroke:'#bc7b28','stroke-width':5});add('text',{x:ox,y:195,'text-anchor':'middle','font-size':11},'Object');add('line',{x1:sx,y1:25,x2:sx,y2:180,stroke:'#53687a','stroke-width':3});add('text',{x:sx,y:195,'text-anchor':'middle','font-size':11},'Screen');if(s.rayEnds?.length===2){for(const [i,ey] of s.rayEnds.entries()){const h=i?0:1,end=y-ey*H;add('path',{d:'M'+ox+' '+(y-H)+' L'+x+' '+(y-h*H)+' L'+sx+' '+end,stroke:i?'#d79535':'#239d79',fill:'none','stroke-width':2});add('circle',{cx:sx,cy:end,r:3,fill:i?'#d79535':'#239d79'})}}}
const allowed=()=>examMode?view.guidance:$('localMode').value==='guided'||$('localGuide').checked;
const canAct=()=>!examMode||view.canAct;
const instructor=attachProfCepres({laboratory:'optics',guide:$('guide'),isAllowed:allowed});
function render(update=true){
 const a=view.model?.attempt,approved=a?.review?.decision==='approved',r=state.records[0],result=examMode?a?.assessment:opticsAssessment(state);
 $('assignment').textContent=examMode?a?.assignment?.prompt||'Waiting for virtual sample assignment.':'Measure focal length of the virtual '+state.kind+'.';
 $('guide').textContent=allowed()?opticsGuide(state):'';
 $('calibration').textContent='Object distance: '+(state.object??'pending')+' cm | Screen distance: '+state.screen.toFixed(1)+' cm';$('comparison').textContent='Relative blur distance: '+(state.blur?.toFixed(2)??'--')+' cm; '+(state.blur!==null&&state.blur<=.2?'sharp virtual image':'adjust screen');$('selectedWave').textContent=(state.kind==='mirror'?'Concave mirror (unfolded path)':'Converging lens')+(state.mounted?' mounted':' ready');drawGraph(state);
 $('readings').textContent=state.readings.length?state.readings.map((v,i)=>'Trial '+(i+1)+': u='+v.u+' cm, v='+v.v+' cm').join(' | '):'No observations.';
 $('notebook').textContent=r?JSON.stringify(r,null,2):'No observations.';
 $('score').textContent=result?'Score: '+result.score+'/100':'Examination assessment pending';instructor.update(result);
 const analysis=(allowed()||approved)&&r?opticsAnalysis(state):null;
 $('analysis').hidden=!analysis;$('analysis').textContent=analysis?'Mean focal length '+analysis.focalLength.toFixed(2)+' cm; first magnification magnitude '+analysis.magnification.toFixed(3)+'; focal-length half-range '+analysis.halfRange+' cm (not a complete uncertainty budget).':'';
 $('export').hidden=examMode;$('export').disabled=examMode||!r;
 document.querySelectorAll('[data-act],#concentration,#magnification,#screenDistance').forEach(b=>b.disabled=!canAct()||!!r);
 if(update)sceneUpdate(state);
}
function act(kind){if(!canAct()||state.records.length)return;const id=kind==='calculate'?'calculate:'+$('concentration').valueAsNumber+':'+$('magnification').valueAsNumber:kind==='screen'?'screen:'+$('screenDistance').valueAsNumber:kind==='fine-up'?'screen:'+Math.min(60,Math.round((state.screen+.1)*10)/10):kind==='fine-down'?'screen:'+Math.max(5,Math.round((state.screen-.1)*10)/10):kind;if(examMode){exam?.send(id);return}try{$('feedback').textContent=opticsAction(state,id);render()}catch(err){$('feedback').textContent=err.message}}
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>act(b.dataset.act);
$('reset').onclick=()=>{if(examMode)return;state=newOpticsRoom($('sample').value);$('concentration').value='';$('magnification').value='';$('screenDistance').value=20;render()};
$('localMode').onchange=()=>{$('localGuideLabel').hidden=$('localMode').value!=='independent';render(false)};$('localGuide').onchange=()=>render(false);
$('export').onclick=()=>{if(examMode||!state.records.length)return;const u=URL.createObjectURL(new Blob([JSON.stringify({schema:1,simulationOnly:true,records:state.records,analysis:opticsAnalysis(state),assessment:opticsAssessment(state)},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='cnte-vsl-optics-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
if(examMode){$('localConfig').hidden=true;exam=attachImmersiveExam({laboratory:'optics',classroomLab:'physics',onState:next=>{state=next;render()},onView:next=>{view=next;render(false)},onMessage:m=>$('feedback').textContent=m})}render();
async function scene(){
 const T=await import('../node_modules/three/build/three.module.js'),host=$('scene'),world=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,100);world.background=new T.Color('#102c40');camera.position.set(4.7,3.9,6.5);camera.lookAt(0,.65,0);
 const renderer=new T.WebGLRenderer({antialias:true}),policy=createRoomRenderPolicy(host);host.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','3D virtual optical bench');
 world.add(new T.HemisphereLight(0xffffff,0x586778,2.4));const light=new T.DirectionalLight(0xffffff,2.4);light.position.set(3,6,4);world.add(light);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.45,...extra}),steel=mat('#798e9f',{metalness:.4}),dark=mat('#263b45'),blue=mat('#377ea6'),glass=mat('#a8dfed',{transparent:true,opacity:.5});
 const mesh=(g,m,x,y,z,p=world)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o},box=(w,h,d,m,x,y,z,p=world)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p),cyl=(r,h,m,x,y,z,p=world)=>mesh(new T.CylinderGeometry(r,r,h,32),m,x,y,z,p);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas),screen=new T.MeshBasicMaterial({map:texture});
 function label(t,x,y,z,w=.8,h=.22){const c=document.createElement('canvas');c.width=512;c.height=128;const c2=c.getContext('2d');c2.fillStyle='#143446';c2.fillRect(0,0,512,128);c2.fillStyle='#fff';c2.font='bold 36px system-ui';c2.textAlign='center';c2.fillText(t,256,80);return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}),x,y,z)}
 box(6.8,.22,3.4,steel,0,.1,0);box(10,.1,7,mat('#526a78'),0,-.85,0);box(10,3.5,.1,mat('#29465a'),0,.8,-3.45);for(const x of [-3,3])box(.25,.85,2.5,steel,x,-.38,0);
 const clickable=[],bind=(o,id,name)=>{o.userData.action=id;o.userData.label=name;clickable.push(o);return o};
 const prep=bind(box(.6,.25,.56,mat('#4ba789'),-2.75,.34,1.05),'ppe','Preparation station');label('PREP',-2.75,.58,1.38,.65,.2);
 const bottle=(x,color,id,name,z=-.65)=>{const body=bind(box(.38,.65,.38,mat(color,{transparent:true,opacity:.77}),x,.55,z),id,name);box(.4,.08,.4,dark,x,.92,z);label(name,x,.6,z+.21,.62,.20);return body};
 const element=bind(cyl(.42,.12,glass,-2.2,.72,-.65),'mount','OPTICAL ELEMENT');element.rotation.z=Math.PI/2;label('ELEMENT',-2.2,1.25,-.39,.75,.20);
 box(5.4,.16,.8,steel,.0,.34,0);for(let i=0;i<11;i++)box(.025,.02,.65,dark,-2.5+i*.5,.44,0);
 const chamber=box(.6,.08,.72,blue,0,.49,0),cover=box(.60,.08,.72,glass,0,.58,0);const optical=cyl(.52,.12,glass,0,1.13,0);optical.rotation.z=Math.PI/2;
 const object=box(.11,.62,.25,mat('#e7ad55'),-1.5,1.13,0);const screenPanel=bind(box(.10,1.35,.9,mat('#faf6dc'),1.2,1.13,0),'fine-up','Move image screen +0.1 cm');
 const dot=mesh(new T.SphereGeometry(.10,16,16),new T.MeshBasicMaterial({color:'#d5a02b'}),1.12,1.13,.05);
 const ray1=box(1,.025,.025,new T.MeshBasicMaterial({color:'#279d79'}),0,1.13,0),ray2=box(1,.025,.025,new T.MeshBasicMaterial({color:'#e7b254'}),0,1.13,0);
 const notebook=bind(box(.65,.09,.8,mat('#c6a66c'),2.65,.27,.55),'record','Notebook');label('NOTEBOOK',2.65,.48,.97,.75,.2);
 const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-.8),point=new T.Vector3(),preview=createApparatusPreview(T,world);
 function aim(e){const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(pointer,camera)}
 function hit(e,list){aim(e);return ray.intersectObjects([...list].filter(o=>o.visible),false)[0]?.object}
 const sources=new Map([[element,'mount']]),repaint=()=>renderer.render(world,camera);
 renderer.domElement.style.touchAction='none';renderer.domElement.tabIndex=0;
 const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;color:white;padding:7px;border-radius:5px';hint.textContent='Drag a virtual reference to the chamber or select a control.';host.append(hint);
 const drag=bindRoomDrag(renderer.domElement,{sourceAt:e=>canAct()?hit(e,sources.keys()):null,targetAt:e=>hit(e,[chamber,cover])?'chamber':null,onStart:o=>preview.begin(o),onMove:(o,e)=>{const valid=!!hit(e,[chamber,cover]);aim(e);preview.move(ray.ray.intersectPlane(plane,point)?point:null,allowed()?valid:null);hint.textContent=allowed()?'Move the virtual bottle to the optical bench.':'Move virtual apparatus';repaint()},onDrop:(o,to)=>{preview.clear();if(to==='chamber')act(sources.get(o));repaint()},onCancel:()=>{preview.clear();repaint()}});
 renderer.domElement.addEventListener('mousemove',e=>{if(!drag.dragging)hint.textContent=hit(e,clickable)?.userData.label||'Select a virtual instrument.'});
 renderer.domElement.addEventListener('click',e=>{const o=hit(e,clickable);if(o)act(o.userData.action)});
 sceneUpdate=s=>{optical.visible=s.mounted;cover.visible=!s.mounted;optical.material=s.kind==='mirror'?steel:glass;object.position.x=-(s.object??30)*.055;screenPanel.position.x=s.screen*.055;dot.position.x=screenPanel.position.x-.07;dot.scale.setScalar(.5+Math.min(3,(s.blur??2)*.2));dot.visible=s.object!==null;for(const [i,r] of [ray1,ray2].entries()){r.visible=s.object!==null;const start=new T.Vector3(0,1.13+(i?0:.25),0),end=new T.Vector3(screenPanel.position.x,1.13+(s.rayEnds?.[i]??0)*.25,0);r.position.copy(start).add(end).multiplyScalar(.5);r.scale.x=start.distanceTo(end);r.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),end.sub(start).normalize())}repaint()};
 function resize(){const w=host.clientWidth,h=host.clientHeight;policy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();repaint()}new ResizeObserver(resize).observe(host);resize();sceneUpdate(state);
}
scene().catch(()=>{$('scene').textContent='3D preview unavailable. Accessible controls remain available.'});