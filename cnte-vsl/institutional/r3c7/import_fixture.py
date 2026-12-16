import sys, os, json, tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
from registry import Registry
root=Path(sys.argv[1]).resolve()
source=next(root.glob("backup-*"))
key=next(root.glob("operator-key-*/evidence-hmac.key")).read_bytes()
with tempfile.TemporaryDirectory() as tmp:
    db=Registry(Path(tmp),os.urandom(32),True)
    c="synthetic-chem-a"; s="synthetic-student-a"; t="synthetic-lecturer-a"; d="synthetic-chemistry-department"; course="synthetic-chemistry"
    db.provision(departments=[d],courses=[(course,d,"quantitative-chemistry")],cohorts=[(c,course,"2026-T3")],subjects=[s,t],enrollments=[(c,s)],grants=[(t,"lecturer",c)])
    room=json.loads(json.loads((source/"vsl-synthetic-evidence.json").read_text())["payload"])["exam"]["sessions"][0]["room"]["code"]
    assert db.import_snapshot(source,key,{room:c})==1
    record=db.db.execute("SELECT * FROM evidence").fetchone()
    eid,cohort,student,reviewer,assessment,rubric,at,hash_,provenance=record
    def quote(x): return "'"+str(x).replace("'","''")+"'"
    print("INSERT INTO vsl7.evidence VALUES ("+",".join(map(quote,[eid,cohort,student,reviewer]))+f",{assessment},{rubric},to_timestamp({at}/1000.0),"+quote(hash_)+","+quote(provenance)+");")
    db.close()
