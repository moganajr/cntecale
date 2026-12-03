import {existsSync,lstatSync,realpathSync,readFileSync,openSync,writeFileSync,fsyncSync,closeSync,renameSync,unlinkSync} from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';

export function createExamStore(filename,webRoot){
 if(!filename)return null;
 if(!path.isAbsolute(filename))throw Error('VSL_EXAM_STORE must be an absolute file path');
 const parent=realpathSync(path.dirname(filename)),file=path.join(parent,path.basename(filename));
 const normalize=p=>process.platform==='win32'?p.toLowerCase():p;
 const relative=path.relative(normalize(realpathSync(webRoot)),normalize(file));
 if(!relative||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative)))throw Error('Exam store must be outside the served project');
 function load(){
  if(!existsSync(file))return null;
  if(!lstatSync(file).isFile()||lstatSync(file).isSymbolicLink())throw Error('Exam store must be a regular file');
  const data=JSON.parse(readFileSync(file,'utf8'));
  if(data.schema!==1||!Array.isArray(data.sessions)||!data.engine)throw Error('Invalid exam store schema');
  return data;
 }
 function save(snapshot){
  const temporary=file+'.'+randomUUID()+'.tmp';let fd;
  try{
   fd=openSync(temporary,'wx',0o600);writeFileSync(fd,JSON.stringify(snapshot),'utf8');fsyncSync(fd);closeSync(fd);fd=undefined;
   renameSync(temporary,file);
  }catch(e){if(fd!==undefined)closeSync(fd);if(existsSync(temporary))unlinkSync(temporary);throw e}
 }
 return Object.freeze({load,save});
}
