/** Development-only live collaboration server. Requires an authenticated gateway for production. */
import http from 'node:http';
import {createReadStream,statSync,existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {WebSocketServer,WebSocket} from 'ws';
import {freshBench,applyBenchAction,practiceStatus} from '../src/liveEngine.js';
import {EQUIPMENT} from '../src/equipmentEngine.js';
import {freshServiceBench,serviceAction,serviceAssessment} from '../src/serviceMechanics.js';
import {MEDICAL_SCENARIOS,medicalPracticalAssessment} from '../src/medicalProcedure.js';
import {makeClassroomState,enrollLearner,applyClassroomCommand,classroomSnapshot} from '../src/classroomCore.js';
import {advanceSpatialFlow,stopSpatialFlow} from '../src/spatialClassroomCore.js';
import {createLiveExamService} from './liveExamService.js';
import {createExamStore} from './examStore.js';
import {accessMode} from './institutionalAccess.js';
const access=accessMode();
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const port=Number(process.env.PORT||8080),host=process.env.HOST||'127.0.0.1';
const previewKey=process.env.LIVE_PREVIEW_KEY||'';
if(!['127.0.0.1','localhost'].includes(host)&&previewKey.length<16)throw Error('Network hosting requires LIVE_PREVIEW_KEY of at least 16 characters (pilot safeguard).');
function previewAllowed(req){if(!previewKey)return true;const candidate=String(req.headers['x-cnte-preview-key']||'');const a=Buffer.from(candidate),b=Buffer.from(previewKey);return a.length===b.length&&timingSafeEqual(a,b)}
const rooms=new Map(),roomTtl=4*60*60*1000,MAX_ROOMS=50,MAX_LEARNERS=40;
const examService=createLiveExamService({getRoom:id=>rooms.get(id),roomLifetimeMs:roomTtl,store:createExamStore(process.env.VSL_EXAM_STORE,root)});
const secret=()=>randomBytes(24).toString('base64url');
const code=()=>randomBytes(4).toString('hex').toUpperCase();
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webmanifest':'application/manifest+json'};
const safeName=s=>typeof s==='string'?s.trim().slice(0,60):'';
function reply(res,status,payload){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(payload))}
function decodeBody(req){return new Promise((resolve,reject)=>{let data='';req.on('data',b=>{data+=b;if(data.length>8192){reject(Error('Request too large'));req.destroy()}});req.on('end',()=>{try{resolve(JSON.parse(data||'{}'))}catch{reject(Error('Invalid JSON'))}});req.on('error',reject)})}
function snapshot(room){if(room.mode==='spatial'){const d=classroomSnapshot(room);return {type:'snapshot',room:room.code,mode:room.mode,spatialLab:room.spatialLab,spatialDemo:d.spatialDemo,spatialParticipants:d.spatialParticipants.map(p=>({...p,online:room.learners.get(p.id).sockets.size>0})),assignment:room.assignment,revision:room.revision,events:room.events.slice(-50)};}return {type:'snapshot',room:room.code,assignment:room.assignment,revision:room.revision,demo:room.demo,mode:room.mode,equipmentId:room.equipmentId,serviceDemo:room.serviceDemo,medicalDemo:room.medicalDemo,medicalParticipants:[...room.learners.entries()].map(([id,u])=>({id,name:u.name,online:u.sockets.size>0,procedure:u.medical,assessment:u.medical?medicalPracticalAssessment(u.medical):null})),serviceParticipants:[...room.learners.entries()].map(([id,u])=>({id,name:u.name,online:u.sockets.size>0,service:u.service,assessment:serviceAssessment(u.service)})),participants:[...room.learners.entries()].map(([id,u])=>({id,name:u.name,online:u.sockets.size>0,bench:u.bench,practice:practiceStatus(u.bench)})),events:room.events.slice(-50),updated:Date.now()}}
function tell(ws,data){if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(data))}
function announce(room){const data=snapshot(room);if(room.mode==='spatial'){for(const c of room.clients)tell(c.ws,c.role==='lecturer'?data:{type:'snapshot',room:room.code,mode:room.mode,spatialLab:room.spatialLab,spatialDemo:data.spatialDemo,spatialParticipants:data.spatialParticipants.filter(p=>p.id===c.id),assignment:room.assignment,revision:room.revision});return;}for(const c of room.clients)tell(c.ws,c.role==='lecturer'?data:{type:'snapshot',room:room.code,assignment:room.assignment,revision:room.revision,demo:room.demo,mode:room.mode,equipmentId:room.equipmentId,serviceDemo:room.serviceDemo,medicalDemo:room.medicalDemo,medicalParticipants:data.medicalParticipants.filter(p=>p.id===c.id),serviceParticipants:data.serviceParticipants.filter(p=>p.id===c.id),participants:data.participants.filter(p=>p.id===c.id),onlineCount:room.clients.size,updated:data.updated})}
const server=http.createServer(async(req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname;
 if(req.method==='GET'&&pathname==='/api/health')return reply(res,200,{status:'ok',prototype:true,rooms:rooms.size,accessMode:access.mode,institutionalIdentity:access.institutionalIdentity,officialRecords:access.officialRecords});
 if(req.method==='POST'&&pathname.startsWith('/api/rooms')&&!previewAllowed(req))return reply(res,403,{error:'Invalid classroom preview access key'});
 if(await examService.handle(req,res,pathname,decodeBody,reply))return;
 if(req.method==='POST'&&pathname==='/api/rooms'){try{if(rooms.size>=MAX_ROOMS)return reply(res,429,{error:'Server room limit reached'});const b=await decodeBody(req),name=safeName(b.name);if(name.length<2)return reply(res,400,{error:'Lecturer display name is required'});let id;do{id=code()}while(rooms.has(id)||examService.hasSession(id));const token=secret(),mode=b.mode==='spatial'?'spatial':b.mode==='equipment'?'equipment':'titration',equipmentId=EQUIPMENT[b.equipmentId]?b.equipmentId:'electrical-panel';rooms.set(id,{...makeClassroomState({mode,equipmentId,teacherName:name,spatialLab:b.spatialLab}),code:id,teacherToken:token,teacherName:name,clients:new Set(),created:Date.now()});return reply(res,201,{room:id,token,role:'lecturer',name,mode,spatialLab:rooms.get(id).spatialLab})}catch(e){return reply(res,400,{error:e.message})}}
 const join=pathname.match(/^\/api\/rooms\/([A-F0-9]{8})\/join$/);
 if(req.method==='POST'&&join){try{const room=rooms.get(join[1]);if(!room)return reply(res,404,{error:'Classroom not found or expired'});const b=await decodeBody(req),name=safeName(b.name);if(b.mode&&b.mode!==room.mode)return reply(res,400,{error:'Classroom type does not match'});if(name.length<2)return reply(res,400,{error:'Student display name is required'});if(room.learners.size>=MAX_LEARNERS)return reply(res,429,{error:'Class is full'});const id=secret().slice(0,12),token=secret();const learner=enrollLearner(room,id,name);learner.token=token;learner.sockets=new Set();examService.syncRoom(room);return reply(res,201,{room:room.code,token,role:'student',id,name,mode:room.mode,spatialLab:room.spatialLab})}catch(e){return reply(res,400,{error:e.message})}}
 if(req.method!=='GET'&&req.method!=='HEAD')return reply(res,405,{error:'Unsupported request'});
 const route=pathname==='/'?'/index.html':pathname;
 const full=path.resolve(root,'.'+route);
 const viewerModule=route==='/node_modules/three/build/three.module.js'||route==='/node_modules/three/build/three.core.js';
 if(!full.startsWith(root+path.sep)||(!viewerModule&&/^\/(?:live-server|tests|node_modules|\.github)(?:\/|$)/.test(route)))return reply(res,403,{error:'Forbidden'});
 try{if(!existsSync(full)||!statSync(full).isFile())return reply(res,404,{error:'Not found'});res.writeHead(200,{'Content-Type':mime[path.extname(full)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});createReadStream(full).pipe(res)}catch{return reply(res,404,{error:'Not found'})}
});
const wss=new WebSocketServer({server,maxPayload:8192,path:'/live'});
wss.on('connection',(ws,req)=>{const query=new URL(req.url,'http://localhost').searchParams,room=rooms.get(query.get('room')),token=query.get('token');if(!room){ws.close(1008,'Room unavailable');return}
 let person,role,id=null;
 if(token===room.teacherToken){role='lecturer';person={name:room.teacherName}}
 else{const found=[...room.learners.entries()].find(([,v])=>v.token===token);if(!found){ws.close(1008,'Unauthorized');return}[id,person]=found;role='student';person.sockets.add(ws)}
 const client={ws,role,id};room.clients.add(client);tell(ws,{type:'welcome',role,id,room:room.code});announce(room);
 ws.on('message',buffer=>{try{if(!rooms.has(room.code))return;const m=JSON.parse(buffer.toString());if(!m||typeof m!=='object')throw Error('Invalid message');
 if(m.type==='end_spatial_room'){
  if(role!=='lecturer'||room.mode!=='spatial')throw Error('Only the spatial classroom lecturer may end this room');
  if(examService.hasActive(room.code))throw Error('Cannot end a classroom while practical attempts are active');
  rooms.delete(room.code);for(const c of room.clients){tell(c.ws,{type:'room_ended',message:'The lecturer ended the classroom.'});c.ws.close(1000,'Classroom ended');}return;
 }
 const result=applyClassroomCommand(room,{role,id},m);
 if(result.feedback){const target=room.learners.get(result.feedback.studentId);for(const socket of target.sockets)tell(socket,{type:'feedback',text:result.feedback.text,lecturer:room.teacherName})}

 announce(room);
 }catch(e){if(e.safetyStop){const target=role==='student'?person.bench:room.demo;target.safetyStops++;target.updatedAt=Date.now();target.events.push({kind:'safety-stop',at:target.updatedAt});announce(room)}tell(ws,{type:'error',message:String(e.message||'Invalid action').slice(0,180)})}});
 ws.on('close',()=>{room.clients.delete(client);if(person.sockets)person.sockets.delete(ws);if(room.mode==='spatial'){const state=role==='lecturer'?room.spatialDemo:person.spatial;if(![...room.clients].some(c=>c.role===role&&c.id===id)&&stopSpatialFlow(state))room.revision++;}announce(room)});
});
const flowTimer=setInterval(()=>{for(const room of rooms.values()){if(room.mode!=='spatial')continue;let changed=advanceSpatialFlow(room.spatialLab,room.spatialDemo);for(const u of room.learners.values())if(!u.locked)changed=advanceSpatialFlow(room.spatialLab,u.spatial)||changed;if(changed){room.revision++;announce(room)}}},250);flowTimer.unref();
const examTimer=setInterval(()=>examService.tick(),250);examTimer.unref();
const cleaner=setInterval(()=>{for(const [id,room] of rooms)if(Date.now()-room.created>roomTtl){for(const x of room.clients)x.ws.close(1001,'Classroom expired');rooms.delete(id)}},60000);cleaner.unref();
server.listen(port,host,()=>console.log('CNTE VSL live prototype running on http://'+host+':'+port));
