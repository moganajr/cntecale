"""Run with R3C.5 retained fixture path, generated only from synthetic tests."""
from registry import Registry, digest, mac, canonical
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
import json, os, shutil, sqlite3, sys, time

root=Path(sys.argv[1]).resolve()
source=next(root.glob("backup-*"))
source_key=next(root.glob("operator-key-*/evidence-hmac.key")).read_bytes()
checks=0
def check(condition):
    global checks
    assert condition
    checks+=1
def rejected(fn):
    global checks
    try: fn()
    except (ValueError, PermissionError, sqlite3.IntegrityError): checks+=1
    else: raise AssertionError("Expected rejection")

with TemporaryDirectory(prefix="vsl-r3c6-") as tmp:
    p=Path(tmp); key=os.urandom(32); anchor_key=os.urandom(32)
    primary=p/"primary"; primary.mkdir(mode=0o700)
    db=Registry(primary,key,True)
    chem="synthetic-chem-a"; chem2="synthetic-chem-b"; phys="synthetic-phys-a"
    a="synthetic-student-a"; b="synthetic-student-b"; t="synthetic-lecturer-a"; u="synthetic-lecturer-b"; qa="synthetic-qa"; head="synthetic-head"
    cdept="synthetic-chemistry-department"; pdept="synthetic-physics-department"
    cohort_ids=[chem,chem2,phys]
    students=[f"synthetic-load-student-{i}" for i in range(120)]
    db.provision(departments=[cdept,pdept],courses=[("synthetic-chemistry",cdept,"quantitative-chemistry"),("synthetic-physics",pdept,"physics")],cohorts=[(chem,"synthetic-chemistry","2026-T3"),(chem2,"synthetic-chemistry","2027-T1"),(phys,"synthetic-physics","2026-T3")],subjects=[a,b,t,u,qa,head]+students,enrollments=[(chem,a),(chem2,b),(phys,b)]+[(cohort_ids[i%3],s) for i,s in enumerate(students)],grants=[(t,"lecturer",chem),(u,"lecturer",chem2),(u,"lecturer",phys),(head,"head",cdept),(qa,"qa","synthetic-vsl")])
    room=json.loads(json.loads((source/"vsl-synthetic-evidence.json").read_text())["payload"])["exam"]["sessions"][0]["room"]["code"]
    rejected(lambda:db.import_snapshot(source,os.urandom(32),{room:chem}))
    rejected(lambda:db.import_snapshot(source,source_key,{room:phys}))
    check(db.import_snapshot(source,source_key,{room:chem})==1)
    check(db.import_snapshot(source,source_key,{room:chem})==0)
    rejected(lambda:db.import_snapshot(source,source_key,{room:chem2}))
    approved=db.portfolio(a)
    check(len(approved)==1 and approved[0]["assessment"]==100 and approved[0]["rubric"]==100)
    check(db.portfolio(b)==[])
    check(db.lecturer(t,chem)==approved)
    rejected(lambda:db.lecturer(t,chem2)); rejected(lambda:db.lecturer(a,chem))
    rejected(lambda:db.lecturer(qa,chem)); rejected(lambda:db.portfolio("official-student"))
    check(len(db.quality(head,cdept))==2)
    rejected(lambda:db.quality(head,pdept)); rejected(lambda:db.quality(t))
    check(len(db.quality(qa))==3)
    check(db.cale_preview(t,chem)["records"][0]["id"]==approved[0]["id"])
    rejected(lambda:db.cale_preview(qa,chem)); rejected(lambda:db.cale_preview(t,chem2))
    # Authenticated source with returned review must not be imported (operator test).
    returned=p/"returned"; returned.mkdir(mode=0o700)
    blob=json.loads((source/"vsl-synthetic-evidence.json").read_text()); payload=json.loads(blob["payload"])
    payload["exam"]["engine"]["attempts"][0]["review"]["decision"]="returned"
    raw=canonical(payload); (returned/"vsl-synthetic-evidence.json").write_text(canonical({"payload":raw,"mac":mac(source_key,raw)})); (returned/"vsl-synthetic-evidence.json").chmod(0o600)
    rejected(lambda:db.import_snapshot(returned,source_key,{room:chem}))
    # Load test only: _insert is a trusted internal method; synthetic fixture rows
    # are deliberately excluded from CALE previews.
    def worker(index):
        client=Registry(primary,key)
        try:
            for i in range(index,1200,6):
                student=students[i%120]; cohort=cohort_ids[i%3]; reviewer=t if cohort==chem else u
                row=(f"synthetic-load-{i}",cohort,student,reviewer,80,85,1,digest([i,cohort]),"load-fixture")
                with client.transaction():
                    assert client._insert(row)
                    client.audit("load-fixture","synthetic-operator",cohort,{"index":i})
        finally: client.close()
    start=time.monotonic()
    with ThreadPoolExecutor(max_workers=6) as pool: list(pool.map(worker,range(6)))
    elapsed=time.monotonic()-start
    check(sum(x["approved"] for x in db.quality(qa))==1201)
    check(len(db.lecturer(t,chem))==401)
    check(len(db.lecturer(u,chem2))==400)
    check(len(db.cale_preview(t,chem)["records"])==1)
    check(db.cale_preview(u,chem2)["records"]==[])
    check(len(db.portfolio(students[0]))==10)
    with db.transaction():
        rejected(lambda:db._insert(("synthetic-load-0",chem,students[0],t,99,85,1,digest([0,chem]),"load-fixture")))
        rejected(lambda:db._insert(("synthetic-load-9999",phys,students[0],u,80,85,1,digest([9999,phys]),"load-fixture")))
    anchor=db.anchor(anchor_key); check(db.verify_anchor(anchor,anchor_key))
    backup=p/"backup"; backup.mkdir(mode=0o700)
    db.backup(backup); rejected(lambda:db.backup(backup))
    restored=p/"restored"; restored.mkdir(mode=0o700)
    shutil.copy2(backup/"institutional.sqlite",restored/"institutional.sqlite")
    restored_db=Registry(restored,key)
    check(restored_db.verify_anchor(anchor,anchor_key))
    check(restored_db.portfolio(a)==approved)
    check(sum(x["approved"] for x in restored_db.quality(qa))==1201)
    rejected(lambda:restored_db.verify_anchor(anchor,anchor_key))
    restored_db.close(); db.close()
    bad=p/"bad"; bad.mkdir(mode=0o700)
    shutil.copy2(backup/"institutional.sqlite",bad/"institutional.sqlite")
    tamper=sqlite3.connect(bad/"institutional.sqlite"); tamper.execute("UPDATE audit SET hash=? WHERE seq=1",("0"*64,)); tamper.commit(); tamper.close()
    rejected(lambda:Registry(bad,key))
    rejected(lambda:Registry(primary,os.urandom(32)))
    print(f"R3C6 PASS {checks} assertions; 3 cohorts, 2 departments, 122 synthetic learners, 1201 approved projections (1200 load fixtures), 6 concurrent writers, {elapsed:.3f}s load; verified backup and independent-key anchor.")
