/** Separate loopback-only, read-only acceptance server. Never start in the live app. */
import http from 'node:http';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createSyntheticPilotResolver,createSyntheticPilotReadModel} from './syntheticPilotAuthority.js';
export function createSyntheticPilotServer({publicKey,clock=Date.now}={}){
 const resolve=createSyntheticPilotResolver({publicKey,clock}),read=createSyntheticPilotReadModel({clock});
 return http.createServer(async(req,res)=>{
  const reply=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));};
  try{
   if(req.socket.remoteAddress!=='127.0.0.1')return reply(403,{error:'Loopback only'});
   if(req.method!=='GET')return reply(405,{error:'Read-only synthetic pilot'});
   const url=new URL(req.url,'http://127.0.0.1');
   if(url.search)return reply(400,{error:'Query parameters not accepted'});
   const auth=req.headers.authorization;
   const token=typeof auth==='string'&&auth.startsWith('Bearer ')?auth.slice(7):null;
   const principal=await resolve(token);
   const result=read(principal,url.pathname);
   reply(result.status,result.body);
  }catch{reply(500,{error:'Synthetic pilot request failed'});}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.env.VSL_SYNTHETIC_PILOT!=='R3C3_LOCAL_ONLY'||!process.env.VSL_SYNTHETIC_PUBLIC_KEY_FILE)throw Error('Explicit synthetic pilot mode and public key file required');
 if(process.env.VSL_ACCESS_MODE&&process.env.VSL_ACCESS_MODE!=='pilot')throw Error('Institutional mode remains disabled');
 const port=Number(process.env.VSL_SYNTHETIC_PORT||18081);
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid synthetic port');
 createSyntheticPilotServer({publicKey:readFileSync(process.env.VSL_SYNTHETIC_PUBLIC_KEY_FILE)}).listen(port,'127.0.0.1',()=>console.log('Synthetic read-only pilot listening on loopback'));
}
