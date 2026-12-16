"""R3C.6 server-side synthetic institutional registry.

Trusted operator/service API only, NOT an HTTP endpoint. No CALE network client.
SQLite is an isolated single-host reference implementation, not production storage.
"""
import hashlib, hmac, json, os, re, sqlite3, stat, time
from pathlib import Path
from contextlib import contextmanager

ZERO = "0" * 64
def canonical(x):
    return json.dumps(x, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
def digest(x):
    return hashlib.sha256(canonical(x).encode()).hexdigest()
def mac(key, x):
    return hmac.new(key, x.encode(), hashlib.sha256).hexdigest()
def keycheck(key):
    if not isinstance(key, bytes) or len(key) != 32:
        raise ValueError("Dedicated 32-byte key required")
def synthetic(x):
    if not isinstance(x, str) or not re.fullmatch(r"synthetic-[a-z0-9-]{1,100}", x):
        raise ValueError("Synthetic identifier required")
    return x
def private(directory):
    p = Path(directory)
    if not p.is_absolute() or p.resolve() != p or not p.is_dir() or p.stat().st_mode & 0o077:
        raise ValueError("Private absolute real directory required")
    return p
def private_file(file):
    if file.is_symlink() or not file.is_file() or file.stat().st_mode & 0o077:
        raise ValueError("Unsafe private file")
    return file
def score(x):
    if type(x) not in (int, float) or not 0 <= x <= 100:
        raise ValueError("Invalid score")
    return x

SCHEMA = """
CREATE TABLE departments(id TEXT PRIMARY KEY);
CREATE TABLE courses(id TEXT PRIMARY KEY, department TEXT NOT NULL REFERENCES departments(id), lab TEXT NOT NULL);
CREATE TABLE cohorts(id TEXT PRIMARY KEY, course TEXT NOT NULL REFERENCES courses(id), term TEXT NOT NULL);
CREATE TABLE subjects(id TEXT PRIMARY KEY);
CREATE TABLE enrollments(cohort TEXT REFERENCES cohorts(id), subject TEXT REFERENCES subjects(id), PRIMARY KEY(cohort,subject));
CREATE TABLE grants(subject TEXT REFERENCES subjects(id), role TEXT CHECK(role IN ('lecturer','head','qa','admin')), scope TEXT NOT NULL, PRIMARY KEY(subject,role,scope));
CREATE TABLE evidence(id TEXT PRIMARY KEY, cohort TEXT NOT NULL, student TEXT NOT NULL, reviewer TEXT NOT NULL REFERENCES subjects(id), assessment REAL CHECK(assessment BETWEEN 0 AND 100), rubric REAL CHECK(rubric BETWEEN 0 AND 100), approved_at INTEGER NOT NULL, source_hash TEXT NOT NULL, provenance TEXT NOT NULL CHECK(provenance IN ('r3c5','load-fixture')), FOREIGN KEY(cohort,student) REFERENCES enrollments(cohort,subject));
CREATE INDEX evidence_scope ON evidence(cohort,student);
CREATE TABLE audit(seq INTEGER PRIMARY KEY, previous TEXT NOT NULL, event TEXT NOT NULL, hash TEXT NOT NULL);
CREATE TABLE metadata(name TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO metadata VALUES('schema','1'),('tenant','synthetic-vsl'),('official_records','false');
"""
class Registry:
    def __init__(self, directory, key, initialize=False):
        keycheck(key)
        self.key = key
        self.file = private(directory) / "institutional.sqlite"
        if initialize:
            fd = os.open(self.file, os.O_CREAT|os.O_EXCL|os.O_WRONLY, 0o600)
            os.close(fd)
        else:
            private_file(self.file)
        self.db = sqlite3.connect(self.file, timeout=15, isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.execute("PRAGMA busy_timeout=15000")
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.execute("PRAGMA synchronous=FULL")
        if initialize:
            self.db.executescript(SCHEMA)
            with self.transaction():
                self.audit("initialize", "synthetic-operator", "synthetic-vsl", {})
        else:
            self.verify()
    def close(self):
        self.db.close()
    @contextmanager
    def transaction(self):
        self.db.execute("BEGIN IMMEDIATE")
        try:
            yield
            self.db.execute("COMMIT")
        except BaseException:
            self.db.execute("ROLLBACK")
            raise
    def audit(self, operation, actor, scope, details):
        if not self.db.in_transaction:
            raise ValueError("Audit must be transactional")
        last = self.db.execute("SELECT seq,hash FROM audit ORDER BY seq DESC LIMIT 1").fetchone()
        seq, prev = (last["seq"]+1,last["hash"]) if last else (1,ZERO)
        event=canonical({"operation":operation,"actor":actor,"scope":scope,"at":time.time_ns()//1_000_000,"details":details})
        self.db.execute("INSERT INTO audit VALUES(?,?,?,?)",(seq,prev,event,mac(self.key,canonical([seq,prev,event]))))
    def verify(self):
        if self.db.execute("PRAGMA quick_check").fetchone()[0] != "ok" or self.db.execute("PRAGMA foreign_key_check").fetchone():
            raise ValueError("Database integrity failed")
        if dict(self.db.execute("SELECT name,value FROM metadata")) != {"schema":"1","tenant":"synthetic-vsl","official_records":"false"}:
            raise ValueError("Not a synthetic registry")
        prev, seq = ZERO, 0
        for row in self.db.execute("SELECT * FROM audit ORDER BY seq"):
            seq += 1
            if row["seq"] != seq or row["previous"] != prev or not hmac.compare_digest(row["hash"],mac(self.key,canonical([seq,prev,row["event"]]))):
                raise ValueError("Audit authentication failed")
            prev=row["hash"]
        if not seq:
            raise ValueError("Missing audit")
        return {"seq":seq,"head":prev}
    def provision(self, *, departments, courses, cohorts, subjects, enrollments, grants):
        # Operator-only provisioning, not a user-callable route.
        with self.transaction():
            for d in departments:
                self.db.execute("INSERT INTO departments VALUES(?)",(synthetic(d),))
            for c,d,lab in courses:
                if not re.fullmatch(r"[a-z-]{1,60}",lab): raise ValueError("Invalid lab")
                self.db.execute("INSERT INTO courses VALUES(?,?,?)",(synthetic(c),synthetic(d),lab))
            for c,course,term in cohorts:
                if not re.fullmatch(r"20[0-9]{2}-T[123]",term): raise ValueError("Invalid term")
                self.db.execute("INSERT INTO cohorts VALUES(?,?,?)",(synthetic(c),synthetic(course),term))
            for s in subjects:
                self.db.execute("INSERT INTO subjects VALUES(?)",(synthetic(s),))
            for c,s in enrollments:
                self.db.execute("INSERT INTO enrollments VALUES(?,?)",(synthetic(c),synthetic(s)))
            for s,r,scope in grants:
                synthetic(s); synthetic(scope)
                if r in ("qa","admin"):
                    if scope != "synthetic-vsl": raise ValueError("Invalid institutional scope")
                elif r in ("lecturer","head"):
                    table="cohorts" if r=="lecturer" else "departments"
                    if not self.db.execute("SELECT 1 FROM "+table+" WHERE id=?",(scope,)).fetchone(): raise ValueError("Unknown scope")
                else: raise ValueError("Invalid grant")
                self.db.execute("INSERT INTO grants VALUES(?,?,?)",(s,r,scope))
            self.audit("provision","synthetic-operator","synthetic-vsl",{"cohorts":len(cohorts),"subjects":len(subjects)})
    def allowed(self, actor, role, scope):
        return bool(self.db.execute("SELECT 1 FROM grants WHERE subject=? AND role=? AND scope=?",(synthetic(actor),role,scope)).fetchone())
    def _insert(self, row):
        eid,cohort,student,reviewer,assessment,rubric,approved_at,source,provenance=row
        synthetic(cohort); synthetic(student); synthetic(reviewer)
        if not re.fullmatch(r"[a-f0-9-]{36}|synthetic-load-[0-9]+",eid) or not re.fullmatch(r"[a-f0-9]{64}",source):
            raise ValueError("Invalid evidence provenance")
        score(assessment)
        if rubric is not None: score(rubric)
        if not isinstance(approved_at,int) or approved_at<=0 or provenance not in ("r3c5","load-fixture"):
            raise ValueError("Invalid approval")
        if not self.allowed(reviewer,"lecturer",cohort):
            raise PermissionError("Reviewer outside cohort")
        existing=self.db.execute("SELECT * FROM evidence WHERE id=?",(eid,)).fetchone()
        if existing:
            if tuple(existing)!=tuple(row): raise ValueError("Evidence conflict")
            return False
        self.db.execute("INSERT INTO evidence VALUES(?,?,?,?,?,?,?,?,?)",row)
        return True
    def import_snapshot(self, directory, source_key, mapping):
        keycheck(source_key)
        source=private_file(private(directory)/"vsl-synthetic-evidence.json")
        if source.stat().st_size > 16*1024*1024: raise ValueError("Oversized source")
        wrapper=json.loads(source.read_text())
        payload=wrapper["payload"]
        if not hmac.compare_digest(wrapper["mac"], mac(source_key,payload)): raise ValueError("Source authentication failed")
        s=json.loads(payload)
        if s["schema"]!=1 or s["synthetic"] is not True or s["officialRecords"] is not False: raise ValueError("Not synthetic evidence")
        prev=ZERO
        for i,e in enumerate(s["audit"],1):
            entry={k:v for k,v in e.items() if k!="hash"}
            if e["seq"]!=i or e["prev"]!=prev or digest(entry)!=e["hash"]: raise ValueError("Source audit chain invalid")
            prev=e["hash"]
        if prev!=s["auditHead"]: raise ValueError("Source audit head invalid")
        ex=s["exam"]
        attempts={a["id"]:a for a in ex["engine"]["attempts"]}
        seen=set(); added=0
        with self.transaction():
            for session in ex["sessions"]:
                room=session["room"]["code"]
                if room not in mapping: raise ValueError("Unmapped synthetic room")
                cohort=synthetic(mapping[room])
                lab=self.db.execute("SELECT courses.lab FROM cohorts JOIN courses ON courses.id=cohorts.course WHERE cohorts.id=?",(cohort,)).fetchone()
                if not lab or lab[0]!=session["config"]["lab"]: raise ValueError("Laboratory mapping mismatch")
                learners={u["id"] for u in session["room"]["learners"]}
                for student, ids in session["attempts"]:
                    if student not in learners: raise ValueError("Unknown learner")
                    for eid in ids:
                        a=attempts[eid]
                        if eid in seen or a["examId"]!=room or a["lab"]!=lab[0]: raise ValueError("Attempt mapping mismatch")
                        seen.add(eid)
                        review=a.get("review") or {}
                        if review.get("decision")!="approved" or a["status"]!="reviewed":
                            if self.db.execute("SELECT 1 FROM evidence WHERE id=?",(eid,)).fetchone():
                                raise ValueError("Previously approved evidence changed; reconciliation required")
                            continue
                        added+=self._insert((eid,cohort,student,review["facultyId"],score(a["assessment"]["score"]),review["rubricScore"],review["at"],digest(a),"r3c5"))
            if seen!=set(attempts): raise ValueError("Unassigned attempt")
            self.audit("import","synthetic-operator","synthetic-vsl",{"added":added,"source_generation":s["generation"],"source_head":prev})
        return added
    def portfolio(self, subject):
        synthetic(subject)
        if not self.db.execute("SELECT 1 FROM enrollments WHERE subject=?",(subject,)).fetchone(): raise PermissionError("No enrollment")
        return self._read(subject,"portfolio",subject,"student=?",(subject,))
    def lecturer(self,subject,cohort):
        if not self.allowed(subject,"lecturer",synthetic(cohort)): raise PermissionError("Scope denied")
        return self._read(subject,"lecturer",cohort,"cohort=?",(cohort,))
    def quality(self,subject,department=None):
        if department is None:
            if not self.allowed(subject,"qa","synthetic-vsl"): raise PermissionError("Scope denied")
            where,args="1",()
        else:
            if not self.allowed(subject,"head",synthetic(department)): raise PermissionError("Scope denied")
            where,args="courses.department=?",(department,)
        with self.transaction():
            rows=[dict(r) for r in self.db.execute("SELECT cohorts.id AS cohort, COUNT(evidence.id) AS approved, (SELECT COUNT(*) FROM enrollments WHERE cohort=cohorts.id) AS enrolled FROM cohorts JOIN courses ON courses.id=cohorts.course LEFT JOIN evidence ON evidence.cohort=cohorts.id WHERE "+where+" GROUP BY cohorts.id ORDER BY cohorts.id",args)]
            self.audit("quality",subject,department or "synthetic-vsl",{"rows":len(rows)})
        return rows
    def _read(self,actor,op,scope,where,args):
        with self.transaction():
            rows=[dict(r) for r in self.db.execute("SELECT id,cohort,student,assessment,rubric,approved_at,provenance FROM evidence WHERE "+where+" ORDER BY id",args)]
            self.audit(op,actor,scope,{"rows":len(rows)})
        return rows
    def cale_preview(self,subject,cohort):
        # Trusted caller identity supplied by future verified gateway; no external I/O.
        if not self.allowed(subject,"lecturer",synthetic(cohort)): raise PermissionError("Scope denied")
        with self.transaction():
            rows=[dict(r) for r in self.db.execute("SELECT id,cohort,student,assessment,rubric,approved_at FROM evidence WHERE cohort=? AND provenance='r3c5' ORDER BY id",(cohort,))]
            self.audit("cale-preview",subject,cohort,{"rows":len(rows)})
        return {"schema":"cnte-vsl-cale-preview/v1","synthetic":True,"officialRecords":False,"readOnly":True,"records":rows}
    def anchor(self, anchor_key):
        keycheck(anchor_key)
        if anchor_key==self.key: raise ValueError("Separate anchor key required")
        with self.transaction():
            head=self.verify()
            tables=["departments","courses","cohorts","subjects","enrollments","grants","evidence","metadata"]
            hashes={}
            for table in tables:
                rows=self.db.execute("SELECT * FROM "+table+" ORDER BY "+",".join(str(i+1) for i in range(len(self.db.execute("SELECT * FROM "+table+" LIMIT 0").description)))).fetchall()
                hashes[table]=digest([list(r) for r in rows])
            payload={"schema":1,"tenant":"synthetic-vsl","audit":head,"tables":hashes}
        return {"payload":payload,"mac":mac(anchor_key,canonical(payload))}
    def verify_anchor(self,anchor,anchor_key):
        if not hmac.compare_digest(anchor["mac"],mac(anchor_key,canonical(anchor["payload"]))) or self.anchor(anchor_key)!=anchor:
            raise ValueError("Anchor mismatch")
        return True
    def backup(self,directory):
        out=private(directory)/"institutional.sqlite"
        if out.exists() or out.is_symlink(): raise ValueError("Backup exists")
        fd=os.open(out,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600)
        os.close(fd)
        target=sqlite3.connect(out)
        try:
            self.db.backup(target)
        finally:
            target.close()
        with open(out,"rb") as f: os.fsync(f.fileno())
        fd=os.open(out.parent,os.O_RDONLY); os.fsync(fd); os.close(fd)
        return out
