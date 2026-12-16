import assert from 'node:assert/strict';
import fs from 'node:fs';
import {project} from './project.mjs';
const raw=fs.readFileSync(process.argv[2],'utf8'),key=fs.readFileSync(process.argv[3]);
const p=project(raw,key);assert.equal(p.synthetic,true);assert.equal(p.officialRecords,false);assert.equal(p.records.length,1);assert.equal(p.records[0].score,100);
assert.throws(()=>project(raw,Buffer.alloc(32)));const w=JSON.parse(raw);w.payload=w.payload.replace('approved','returned');assert.throws(()=>project(JSON.stringify(w),key));console.log('R3C8 projection PASS 6 assertions');
