# Apply only on a freshly cloned R3C8 CODE directory, not on its live workspace.
from pathlib import Path
import sys,json
root=Path(sys.argv[1]).resolve()
assert root.name=='code' and root.parent.name.startswith('r3c11.')
def patch(file,pairs):
 p=root/file;s=p.read_text()
 for a,b in pairs:
  if s.count(a)!=1: raise ValueError(f'Unexpected base: {file} {a[:70]}')
  s=s.replace(a,b)
 p.write_text(s)
chem=['synthetic-student-chem-'+x for x in 'abcdefghijklmno'];phys=['synthetic-student-phys-'+x for x in 'abcdefghijklmno'];students=chem+phys
js=lambda x:json.dumps(x,separators=(',',':'))
patch('candidate/live-server/syntheticLabGateway.js',[
 ("student:'synthetic-student-a'",'students:'+js(chem)),
 ("student:'synthetic-student-b'",'students:'+js(phys)),
 ("learners:new Map([[c.student,{name:c.student,token:secret()}]])","learners:new Map(c.students.map(id=>[id,{name:id,token:secret()}]))"),
 ("function call(c,operation,method,body,teacher)","function call(c,operation,method,body,teacher,subject)"),
 ("c.room.learners.get(c.student).token","c.room.learners.get(subject).token"),
 ("isStudent=subject===c.student","isStudent=c.students.includes(subject)"),
 ("trustedResource(c,c.student)","trustedResource(c,isTeacher?(c.students[0]):subject)"),
 ("body.studentId!==c.student","!c.students.includes(body.studentId)"),
 ("call(c,operation,req.method,body,isTeacher)","call(c,operation,req.method,body,isTeacher,subject)")])
patch('candidate/live-server/syntheticPilotAuthority.js',[("const fields=['aud'","for(const id of "+js(chem)+")grants[id]=[{role:'student',departmentIds:[],courseIds:['synthetic-chemistry']}];\nfor(const id of "+js(phys)+")grants[id]=[{role:'student',departmentIds:[],courseIds:['synthetic-physics']}];\nconst fields=['aud'")])
for f,needle in [('candidate/live-server/syntheticOidcBinding.js','const hash=s=>'),('institutional/r3c7/adapter.mjs','const routes=')]:
 patch(f,[(needle,("for(const id of "+js(students)+")"+('subjects' if 'Binding' in f else 'roles')+".add(id);\n"+needle))])
patch('project.mjs',[
 ("student:'synthetic-student-a'",'students:'+js(chem)),
 ("student:'synthetic-student-b'",'students:'+js(phys)),
 ("session.room.learners.length!==1||session.room.learners[0].id!==room.student","session.room.learners.length!==room.students.length||new Set(session.room.learners.map(l=>l.id)).size!==room.students.length||session.room.learners.some(l=>!room.students.includes(l.id))"),
 ("student!==room.student","!room.students.includes(student)"),
 ("source:'synthetic-r3c8-pilot'","source:'synthetic-r3c11-pilot'")])
patch('pilot.mjs',[("15556/dex","15558/dex"),("18083',clientId='vsl-r3c7b-test'","18085',clientId='vsl-r3c11-test'"),("listen(18083","listen(18085"),("database:'vsl_r3c8',user:'vsl8_app'","database:'vsl_r3c11',user:'vsl11_app'"),("R3C8 synthetic pilot","R3C11 synthetic pilot"),("R3C8 graceful","R3C11 graceful")])
patch('sync-worker.mjs',[("database:'vsl_r3c8',user:'vsl8_sync'","database:'vsl_r3c11',user:'vsl11_sync'")])
sql="BEGIN;\nDELETE FROM vsl7.enrollment WHERE student IN ('synthetic-student-a','synthetic-student-b');\nDELETE FROM vsl7.subject WHERE id IN ('synthetic-student-a','synthetic-student-b');\nINSERT INTO vsl7.subject VALUES "+','.join("('"+s+"')" for s in students)+";\nINSERT INTO vsl7.enrollment VALUES "+','.join("('synthetic-chem-a','"+s+"')" for s in chem)+','+','.join("('synthetic-phys-a','"+s+"')" for s in phys)+";\nCOMMIT;\n"
(root/'roster.sql').write_text(sql)
print('R3C11 patch prepared: 30 distinct synthetic learners')

