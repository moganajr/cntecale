import fs from 'node:fs';import {randomBytes} from 'node:crypto';import bcrypt from 'bcryptjs';
const base=JSON.parse(fs.readFileSync('/test/dex-template.json'));
base.issuer='http://127.0.0.1:15558/dex';base.web.http='127.0.0.1:15558';base.storage={type:'sqlite3',config:{file:'/var/dex/dex.db'}};
const roster=Object.fromEntries([...['chem','phys'].flatMap(l=>[...'abcdefghijklmno'].map(i=>[l+'-'+i,'synthetic-student-'+l+'-'+i])),['lecturer-a','synthetic-lecturer-a'],['lecturer-b','synthetic-lecturer-b']]);
const passwords={},mappings=[],accounts=[];
for(const [role,subject] of Object.entries(roster)){const pass=randomBytes(24).toString('hex'),uid='vsl-r11-'+role,bytes=Buffer.from(uid);passwords[role]=pass;accounts.push({email:role+'@vsl.invalid',username:role,userID:uid,hash:await bcrypt.hash(pass,12)});mappings.push([Buffer.concat([Buffer.from([10,bytes.length]),bytes,Buffer.from([18,5]),Buffer.from('local')]).toString('base64url'),subject]);}
const client=randomBytes(32).toString('hex');base.staticClients=[{id:'vsl-r3c11-test',name:'CNTE-VSL restricted multi-lab test',secret:client,redirectURIs:['https://127.0.0.1:18085/callback']}];base.staticPasswords=accounts;
fs.writeFileSync('/test/dex-new.json',JSON.stringify(base),{mode:0o600,flag:'wx'});fs.writeFileSync('/test/creds-new.json',JSON.stringify({passwords,client,mappings}),{mode:0o600,flag:'wx'});fs.writeFileSync('/test/secrets/creds.json',JSON.stringify({client,mappings}),{mode:0o600,flag:'wx'});
console.log('32 synthetic OIDC accounts prepared');

