import fs from 'node:fs';
import {Pool} from 'pg';
import {readProjection} from './project.mjs';
const key=fs.readFileSync('/secrets/evidence-key');
const pool=new Pool({host:'127.0.0.1',port:5432,database:'vsl_r3c8',user:'vsl8_sync',password:fs.readFileSync('/secrets/sync-password','utf8'),max:1,connectionTimeoutMillis:3000,statement_timeout:7000});
let stopping=false;process.on('SIGTERM',()=>stopping=true);process.on('SIGINT',()=>stopping=true);
let last=-1;
try{while(!stopping){
 try{const p=readProjection('/evidence/vsl-synthetic-evidence.json',key);const r=(await pool.query('SELECT vsl7.sync_approved($1::jsonb) AS result',[JSON.stringify(p)])).rows[0].result;if(r.generation!==last){console.log(JSON.stringify({status:'ok',...r}));last=r.generation;}}
 catch(e){console.error('SYNC_FAIL_CLOSED',e.code||'source-or-connection');}
 await new Promise(r=>setTimeout(r,2000));
}}finally{key.fill(0);await pool.end();}
