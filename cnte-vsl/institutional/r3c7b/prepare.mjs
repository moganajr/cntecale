// Test-only provider generator. Never use real accounts or expose the issuer.
import fs from 'node:fs';
import {randomBytes} from 'node:crypto';
import bcrypt from 'bcryptjs';
const base=JSON.parse(fs.readFileSync(process.argv[2]));
const rolemap={'student':'synthetic-student-a','lecturer':'synthetic-lecturer-a','head':'synthetic-head','qa':'synthetic-qa','admin':'synthetic-admin'};
const passwords={},mappings=[],accounts=[];
for(const [role,subject] of Object.entries(rolemap)){
 const pass=randomBytes(24).toString('hex'),uid='vsl-r7b-'+role,bytes=Buffer.from(uid);
 passwords[role]=pass;
 accounts.push({email:role+'@vsl.invalid',username:role,userID:uid,hash:await bcrypt.hash(pass,12)});
 mappings.push([Buffer.concat([Buffer.from([10,bytes.length]),bytes,Buffer.from([18,5]),Buffer.from('local')]).toString('base64url'),subject]);
}
const client=randomBytes(32).toString('hex');
base.staticClients=[{id:'vsl-r3c7b-test',name:'CNTE-VSL isolated integration',secret:client,redirectURIs:['https://127.0.0.1:18083/callback']}];
base.staticPasswords=accounts;
fs.writeFileSync('/test/dex-new.json',JSON.stringify(base),{mode:0o600,flag:'wx'});
fs.writeFileSync('/test/creds-new.json',JSON.stringify({passwords,client,mappings}),{mode:0o600,flag:'wx'});
fs.writeFileSync('/test/app-db-secret',randomBytes(32).toString('hex'),{mode:0o600,flag:'wx'});
console.log('Prepared five synthetic identities and separate service credentials');
