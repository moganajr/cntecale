import fs from 'node:fs';
import {Pool} from 'pg';
import * as oidc from 'openid-client';
import {openSyntheticEvidenceStore} from './candidate/live-server/syntheticEvidenceStore.js';
import {connectSyntheticOidc,createSyntheticBrowserApp} from './candidate/live-server/syntheticBrowserApp.js';
import {createInstitutionalAdapter} from './institutional/r3c7/adapter.mjs';
const issuer='http://127.0.0.1:15556/dex',origin='https://127.0.0.1:18083',clientId='vsl-r3c7b-test';
const {client,mappings}=JSON.parse(fs.readFileSync('/secrets/creds.json'));
const key=fs.readFileSync('/secrets/evidence-key');
const pool=new Pool({host:'127.0.0.1',port:5432,database:'vsl_r3c8',user:'vsl8_app',password:fs.readFileSync('/secrets/app-password','utf8'),max:6,connectionTimeoutMillis:3000,statement_timeout:5000});
const config=await connectSyntheticOidc(oidc,{issuer,clientId,clientSecret:client});
const persistence=openSyntheticEvidenceStore({directory:'/evidence',key,initialize:!fs.existsSync('/evidence/vsl-synthetic-evidence.json')});
const app=await createSyntheticBrowserApp({persistence,oidc,config,issuer,clientId,origin,tls:{key:fs.readFileSync('/secrets/tls-key.pem'),cert:fs.readFileSync('/secrets/tls-cert.pem')},subjectMappings:mappings,institutional:createInstitutionalAdapter(pool)});
await new Promise(r=>app.server.listen(18083,'127.0.0.1',r));
console.log('R3C8 synthetic pilot ready on loopback');
let stopping=false;
async function stop(){if(stopping)return;stopping=true;await new Promise(r=>app.server.close(r));await new Promise(r=>setImmediate(r));await app.gateway.drain();await pool.end();key.fill(0);console.log('R3C8 graceful stop complete');}
process.on('SIGTERM',stop);process.on('SIGINT',stop);
